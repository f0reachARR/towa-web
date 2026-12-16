//! A machine's terminal over a WebSocket, relayed to the node's data plane (docs/design.md, 端末).
//! The relay follows the CLI's (towa's crates/towa-cli/src/data.rs): a data plane token from
//! towa-api for each connection, then `Data.Exec` with a PTY.

use axum::Json;
use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::{Path, Query, State};
use axum::response::Response;
use futures_util::{SinkExt, StreamExt};
use serde::Deserialize;
use serde_json::{Value, json};
use std::time::Duration;

use tokio::sync::mpsc;
use tokio_stream::wrappers::ReceiverStream;
use tonic::transport::Channel;
use towa_node_proto::v1::data_client::DataClient;
use towa_node_proto::v1::{
    ErrorDetail, ExecAttach, ExecInfo, ExecRequest, ExecStart, ListExecsRequest, OutputStream,
    Resize, Tty, exec_exit, exec_request, exec_response,
};

use crate::app;
use crate::error::{WebError, WebResult};
use crate::session::Session;
use crate::upstream::Access;

/// A machine's ID as towa makes them; anything else never reaches a URL.
fn check_machine(id: &str) -> WebResult<()> {
    let ok = !id.is_empty()
        && id.len() <= 128
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-');
    if ok {
        Ok(())
    } else {
        Err(WebError::invalid("not a machine ID"))
    }
}

fn status_message(s: &tonic::Status) -> String {
    match ErrorDetail::from_status(s) {
        Some(d) => format!("{:?}: {}", d.kind(), d.message),
        None if s.message().is_empty() => format!("the node's data plane: {:?}", s.code()),
        None => s.message().to_owned(),
    }
}

async fn data_client(a: &Access) -> Result<DataClient<Channel>, String> {
    DataClient::connect(a.endpoint.clone())
        .await
        .map_err(|e| format!("the node's data plane ({}): {e}", a.endpoint))
}

fn authorized<T>(a: &Access, msg: T) -> tonic::Request<T> {
    let mut req = tonic::Request::new(msg);
    if let Ok(v) = format!("Bearer {}", a.token).parse() {
        req.metadata_mut().insert("authorization", v);
    }
    req
}

fn exec_json(i: ExecInfo) -> Value {
    let mut v = json!({
        "exec_id": i.exec_id,
        "argv": i.argv,
        "argv_truncated": i.argv_truncated,
        "tty": i.tty,
        "user": i.user,
        "cwd": i.cwd,
        "state": i.state().as_str_name(),
        "started_ms": i.started_ms,
        "stdout_end": i.stdout_end,
        "stderr_end": i.stderr_end,
    });
    match i.exit.and_then(|e| e.status) {
        Some(exec_exit::Status::Code(c)) => v["exit_code"] = c.into(),
        Some(exec_exit::Status::Signal(s)) => v["signal"] = s.into(),
        None => {}
    }
    v
}

/// `GET /api/machines/{id}/execs`: the machine's execs (`Data.ListExecs`), newest first.
pub async fn execs(
    State(s): State<app::State>,
    session: Session,
    Path(machine): Path<String>,
) -> WebResult<Json<Value>> {
    check_machine(&machine)?;
    let fail = |m: String| WebError::new(axum::http::StatusCode::BAD_GATEWAY, "UPSTREAM_FAILED", m);
    let a = s
        .upstream
        .connect(&session.token, &machine)
        .await
        .map_err(fail)?;
    let mut c = data_client(&a).await.map_err(fail)?;
    let req = ListExecsRequest {
        machine_id: machine,
    };
    let list = c
        .list_execs(authorized(&a, req))
        .await
        .map_err(|e| match e.code() {
            tonic::Code::Unimplemented => fail(
                "the machine's node cannot list execs (a towa-node older than ListExecs)".into(),
            ),
            _ => fail(status_message(&e)),
        })?;
    let execs: Vec<Value> = list.into_inner().execs.into_iter().map(exec_json).collect();
    Ok(Json(json!({ "execs": execs })))
}

#[derive(Deserialize)]
pub struct OpenQuery {
    cols: Option<u32>,
    rows: Option<u32>,
    /// A new shell: its path (default /bin/sh).
    shell: Option<String>,
    /// Back to an exec: its ID, and the stdout position to read from.
    exec: Option<String>,
    offset: Option<u64>,
}

/// `GET /api/machines/{id}/terminal`: the WebSocket. Failures after the upgrade arrive as an
/// `error` frame, since a browser cannot read a refused upgrade's body.
pub async fn open(
    State(s): State<app::State>,
    session: Session,
    Path(machine): Path<String>,
    Query(q): Query<OpenQuery>,
    ws: WebSocketUpgrade,
) -> WebResult<Response> {
    check_machine(&machine)?;
    Ok(ws.on_upgrade(move |socket| run(s, session, machine, q, socket)))
}

async fn run(s: app::State, session: Session, machine: String, q: OpenQuery, socket: WebSocket) {
    let (mut sink, stream) = socket.split();
    if let Err(message) = relay(&s, session, &machine, q, &mut sink, stream).await {
        let frame = json!({"type": "error", "message": message}).to_string();
        let _ = sink.send(Message::Text(frame.into())).await;
    }
    let _ = sink.close().await;
}

type Sink = futures_util::stream::SplitSink<WebSocket, Message>;
type Stream = futures_util::stream::SplitStream<WebSocket>;

async fn send_json(sink: &mut Sink, v: Value) -> Result<(), String> {
    sink.send(Message::Text(v.to_string().into()))
        .await
        .map_err(|e| format!("the browser: {e}"))
}

fn first_message(machine: &str, q: &OpenQuery) -> exec_request::Msg {
    let tty = Tty {
        rows: q.rows.filter(|r| *r > 0).unwrap_or(24),
        cols: q.cols.filter(|c| *c > 0).unwrap_or(80),
        term: "xterm-256color".into(),
    };
    match &q.exec {
        Some(exec_id) => exec_request::Msg::Attach(ExecAttach {
            machine_id: machine.into(),
            exec_id: exec_id.clone(),
            stdout_offset: q.offset.unwrap_or(0),
            stderr_offset: 0,
            tty: Some(tty),
        }),
        None => exec_request::Msg::Start(ExecStart {
            machine_id: machine.into(),
            argv: vec![q.shell.clone().unwrap_or_else(|| "/bin/sh".into())],
            tty: Some(tty),
            ..Default::default()
        }),
    }
}

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum ClientFrame {
    Resize { cols: u32, rows: u32 },
    Ping,
}

/// What the browser's reader hands the relay loop.
enum FromBrowser {
    Ping,
    /// The page left (closed, or the socket failed).
    Left,
}

/// Reads the browser's frames on its own task, so that input waiting on a full exec stream
/// (a large paste into a program that stopped reading) never stops the output, the pings or
/// the session's end from being handled (the CLI feeds stdin the same way).
async fn read_browser(
    mut from_browser: Stream,
    tx: mpsc::Sender<ExecRequest>,
    control: mpsc::UnboundedSender<FromBrowser>,
) {
    while let Some(w) = from_browser.next().await {
        let msg = match w {
            Ok(Message::Binary(b)) => exec_request::Msg::Stdin(b.to_vec()),
            Ok(Message::Text(t)) => match serde_json::from_str::<ClientFrame>(&t) {
                Ok(ClientFrame::Resize { cols, rows }) if cols > 0 && rows > 0 => {
                    exec_request::Msg::Resize(Resize { rows, cols })
                }
                Ok(ClientFrame::Ping) => {
                    let _ = control.send(FromBrowser::Ping);
                    continue;
                }
                _ => continue,
            },
            Ok(Message::Close(_)) | Err(_) => break,
            Ok(_) => continue,
        };
        if tx.send(ExecRequest { msg: Some(msg) }).await.is_err() {
            break;
        }
    }
    // Dropping `tx` ends our side of the stream; the exec runs on in the machine (the page
    // can come back to it).
    let _ = control.send(FromBrowser::Left);
}

/// One message from the node, relayed. `Ok(true)` once the exec has exited.
async fn relay_output(
    sink: &mut Sink,
    r: towa_node_proto::v1::ExecResponse,
    expected: &mut u64,
) -> Result<bool, String> {
    match r.msg {
        Some(exec_response::Msg::Started(st)) => {
            send_json(
                sink,
                json!({"type": "started", "exec_id": st.exec_id, "offset": 0}),
            )
            .await?;
        }
        Some(exec_response::Msg::Output(o)) => {
            if o.stream() != OutputStream::Stderr {
                // Output the node no longer had, or a different start: the page moves its count
                // to where this data begins.
                if o.offset != *expected {
                    send_json(sink, json!({"type": "offset", "offset": o.offset})).await?;
                }
                *expected = o.offset + o.data.len() as u64;
            }
            sink.send(Message::Binary(o.data.into()))
                .await
                .map_err(|e| format!("the browser: {e}"))?;
        }
        Some(exec_response::Msg::Exit(e)) => {
            let frame = match e.status {
                Some(exec_exit::Status::Signal(n)) => json!({"type": "exit", "signal": n}),
                Some(exec_exit::Status::Code(c)) => json!({"type": "exit", "code": c}),
                None => json!({"type": "exit"}),
            };
            send_json(sink, frame).await?;
            return Ok(true);
        }
        None => {}
    }
    Ok(false)
}

async fn relay(
    s: &app::State,
    session: Session,
    machine: &str,
    q: OpenQuery,
    sink: &mut Sink,
    from_browser: Stream,
) -> Result<(), String> {
    let mut ended = session.ended.clone();
    let a = s.upstream.connect(&session.token, machine).await?;
    let mut c = data_client(&a).await?;
    let (tx, rx) = mpsc::channel(16);
    let first = first_message(machine, &q);
    tx.send(ExecRequest { msg: Some(first) }).await.ok();
    let mut out = c
        .exec(authorized(&a, ReceiverStream::new(rx)))
        .await
        .map_err(|e| status_message(&e))?
        .into_inner();
    let (control_tx, mut control) = mpsc::unbounded_channel();
    let reader = tokio::spawn(read_browser(from_browser, tx, control_tx));
    let _stop_reader = AbortOnDrop(reader);
    // An attach is not answered with a start: say which exec this is ourselves.
    let mut expected = 0;
    if let Some(exec_id) = &q.exec {
        expected = q.offset.unwrap_or(0);
        send_json(
            sink,
            json!({"type": "started", "exec_id": exec_id, "offset": expected}),
        )
        .await?;
    }
    // A terminal in use keeps its session alive, as requests do.
    let mut touch = tokio::time::interval(Duration::from_secs(60));
    loop {
        tokio::select! {
            m = out.message() => match m.map_err(|e| status_message(&e))? {
                Some(r) => {
                    if relay_output(sink, r, &mut expected).await? {
                        return Ok(());
                    }
                }
                None => return Err("the exec's stream ended without an exit".into()),
            },
            c = control.recv() => match c {
                Some(FromBrowser::Ping) => send_json(sink, json!({"type": "pong"})).await?,
                Some(FromBrowser::Left) | None => return Ok(()),
            },
            _ = touch.tick() => {
                s.sessions.get(&session.id);
            }
            _ = ended.changed() => return Err("the session ended".into()),
        }
    }
}

/// Stops the browser's reader when the relay ends for any reason.
struct AbortOnDrop(tokio::task::JoinHandle<()>);

impl Drop for AbortOnDrop {
    fn drop(&mut self) {
        self.0.abort();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn machine_ids_stay_in_their_segment() {
        assert!(check_machine("mch_01abc").is_ok());
        assert!(check_machine("../tokens").is_err());
        assert!(check_machine("a/b").is_err());
        assert!(check_machine("").is_err());
    }

    #[test]
    fn frames_from_the_page() {
        let f: ClientFrame =
            serde_json::from_str(r#"{"type":"resize","cols":100,"rows":30}"#).unwrap();
        assert!(matches!(
            f,
            ClientFrame::Resize {
                cols: 100,
                rows: 30
            }
        ));
        let f: ClientFrame = serde_json::from_str(r#"{"type":"ping"}"#).unwrap();
        assert!(matches!(f, ClientFrame::Ping));
    }
}
