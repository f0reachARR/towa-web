//! `/api/v1/*` to towa-api's `/v1/*`, with the session's token (docs/design.md, 中継).
//! Answers stream through unbuffered, so the events' SSE reaches the browser as it comes.

use axum::body::Body;
use axum::extract::{Request, State};
use axum::http::{HeaderName, Method, StatusCode, header};
use axum::response::Response;
use futures_util::StreamExt;

use crate::app;
use crate::error::{WebError, WebResult};
use crate::session::Session;

/// The most a relayed request's body may hold.
const MAX_BODY: usize = 16 * 1024 * 1024;

/// Request headers passed on to towa-api. Cookies and the browser's own headers stay here.
const PASSED_UP: [HeaderName; 5] = [
    header::CONTENT_TYPE,
    header::ACCEPT,
    // A machine's change and deletion only at the generation the page read.
    header::IF_MATCH,
    HeaderName::from_static("idempotency-key"),
    HeaderName::from_static("last-event-id"),
];

/// Answer headers passed back to the browser.
const PASSED_DOWN: [HeaderName; 3] = [
    header::CONTENT_TYPE,
    header::CACHE_CONTROL,
    header::RETRY_AFTER,
];

/// Whether a cookie session may make this request (docs/design.md, 中継). Reads all pass; of the
/// changes, only those the UI makes: a machine's creation, change, deletion and sharing. An XSS
/// in the UI then cannot turn a session into lasting access (a token, a principal, a Credential,
/// a project member, a webhook, an egress grant) or change egress; those stay with the CLI.
fn allowed(method: &Method, path: &str) -> bool {
    if matches!(*method, Method::GET | Method::HEAD) {
        return true;
    }
    let segments: Vec<&str> = path.trim_start_matches('/').split('/').collect();
    if segments.iter().any(|s| s.is_empty()) {
        return false;
    }
    matches!(
        (method, segments.as_slice()),
        (&Method::POST, ["v1", "projects", _, "machines"])
            | (&Method::PATCH | &Method::DELETE, ["v1", "machines", _])
            | (&Method::PUT, ["v1", "machines", _, "shared-with"])
    )
}

pub async fn relay(
    State(s): State<app::State>,
    session: Session,
    req: Request,
) -> WebResult<Response> {
    let (parts, body) = req.into_parts();
    // `/api/v1/...` here; towa-api's path drops the `/api`.
    let path = parts
        .uri
        .path()
        .strip_prefix("/api")
        .ok_or_else(WebError::not_found)?;
    let mut url = format!("{}{path}", s.upstream.base);
    if let Some(q) = parts.uri.query() {
        url.push('?');
        url.push_str(q);
    }
    // Judged on the path as it will be sent: parsing resolves `.` and `..` segments, so
    // `/v1/x/../tokens` is `/v1/tokens` here as it is at towa-api.
    let url = reqwest::Url::parse(&url).map_err(|_| WebError::invalid("not a valid path"))?;
    let base_path = reqwest::Url::parse(&s.upstream.base)
        .map(|b| b.path().trim_end_matches('/').to_owned())
        .unwrap_or_default();
    let sent = url.path().strip_prefix(&base_path).unwrap_or(url.path());
    if !sent.starts_with("/v1/") {
        return Err(WebError::not_found());
    }
    if !allowed(&parts.method, sent) {
        return Err(WebError::denied(
            "the web UI does not make this change; use the CLI",
        ));
    }
    let body = axum::body::to_bytes(body, MAX_BODY)
        .await
        .map_err(|_| WebError::invalid("the request body is too large"))?;
    let mut up = s
        .upstream
        .streaming
        .request(parts.method.clone(), url)
        .bearer_auth(&session.token);
    for h in &PASSED_UP {
        if let Some(v) = parts.headers.get(h) {
            up = up.header(h, v);
        }
    }
    if !body.is_empty() {
        up = up.body(body);
    }
    let resp = up.send().await.map_err(WebError::upstream)?;
    let status = resp.status();
    // towa-api no longer takes the token (revoked, expired): the session is over too.
    if status == StatusCode::UNAUTHORIZED {
        s.sessions.end(&session.id);
    }
    let mut out = Response::builder().status(status);
    for h in &PASSED_DOWN {
        if let Some(v) = resp.headers().get(h) {
            out = out.header(h, v);
        }
    }
    // SSE through a reverse proxy in front of towa-web: tell it not to buffer.
    out = out.header("x-accel-buffering", "no");
    // The answer stops when the session ends (sign-out, expiry): a signed-out tab keeps no
    // event stream open with the token.
    let mut ended = session.ended.clone();
    let until_ended = async move {
        while !*ended.borrow_and_update() {
            if ended.changed().await.is_err() {
                return;
            }
        }
    };
    let body = resp.bytes_stream().take_until(Box::pin(until_ended));
    out.body(Body::from_stream(body))
        .map_err(WebError::upstream)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn allows_only_the_changes_the_ui_makes() {
        assert!(allowed(&Method::GET, "/v1/tokens"));
        assert!(allowed(&Method::POST, "/v1/projects/p/machines"));
        assert!(allowed(&Method::PATCH, "/v1/machines/m"));
        assert!(allowed(&Method::DELETE, "/v1/machines/m"));
        assert!(allowed(&Method::PUT, "/v1/machines/m/shared-with"));
        assert!(!allowed(&Method::POST, "/v1/tokens"));
        assert!(!allowed(&Method::POST, "/v1/principals"));
        assert!(!allowed(&Method::POST, "/v1/credentials"));
        assert!(!allowed(&Method::PUT, "/v1/projects/p/members/x"));
        assert!(!allowed(&Method::POST, "/v1/projects/p/webhooks"));
        assert!(!allowed(&Method::POST, "/v1/machines/m/egress/grants"));
        assert!(!allowed(&Method::PUT, "/v1/egress/profiles/x"));
        assert!(!allowed(&Method::POST, "/v1/projects//machines"));
        assert!(!allowed(&Method::DELETE, "/v1/tokens/tok_1"));
    }
}
