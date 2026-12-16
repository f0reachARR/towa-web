//! Sessions: a person's towa token, kept here behind a random cookie (docs/design.md, ログインと
//! セッション). The browser never sees the token.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use axum::Json;
use axum::extract::{FromRequestParts, State};
use axum::http::header::{COOKIE, SET_COOKIE};
use axum::http::request::Parts;
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use serde::Deserialize;
use tokio::sync::watch;

use crate::app;
use crate::error::{WebError, WebResult};
use crate::upstream::Whoami;

pub const COOKIE_NAME: &str = "towa_web_session";
/// A session ends this long after it was last used.
pub const IDLE: Duration = Duration::from_secs(12 * 3600);

/// What a session holds.
#[derive(Clone)]
pub struct Session {
    pub id: String,
    pub token: String,
    /// Flips to true when the session ends (sign out, expiry, a refused token), so that the
    /// connections opened with it close.
    pub ended: watch::Receiver<bool>,
}

struct Entry {
    token: String,
    last_used: Instant,
    end: watch::Sender<bool>,
}

#[derive(Clone, Default)]
pub struct Sessions {
    inner: Arc<Mutex<HashMap<String, Entry>>>,
}

impl Sessions {
    pub fn create(&self, token: String) -> String {
        let mut b = [0u8; 32];
        getrandom::fill(&mut b).expect("randomness");
        let id: String = b.iter().map(|x| format!("{x:02x}")).collect();
        let (end, _) = watch::channel(false);
        let entry = Entry {
            token,
            last_used: Instant::now(),
            end,
        };
        self.inner.lock().unwrap().insert(id.clone(), entry);
        id
    }

    /// The live session with this id, marked as used now.
    pub fn get(&self, id: &str) -> Option<Session> {
        let mut map = self.inner.lock().unwrap();
        let e = map.get_mut(id)?;
        if e.last_used.elapsed() > IDLE {
            if let Some(e) = map.remove(id) {
                let _ = e.end.send(true);
            }
            return None;
        }
        e.last_used = Instant::now();
        Some(Session {
            id: id.to_owned(),
            token: e.token.clone(),
            ended: e.end.subscribe(),
        })
    }

    pub fn end(&self, id: &str) {
        if let Some(e) = self.inner.lock().unwrap().remove(id) {
            let _ = e.end.send(true);
        }
    }

    fn sweep(&self) {
        self.inner.lock().unwrap().retain(|_, e| {
            let keep = e.last_used.elapsed() <= IDLE;
            if !keep {
                let _ = e.end.send(true);
            }
            keep
        });
    }
}

/// Ends idle sessions, so that their terminals close and their tokens leave memory.
pub async fn expire_loop(sessions: Sessions) {
    let mut tick = tokio::time::interval(Duration::from_secs(60));
    loop {
        tick.tick().await;
        sessions.sweep();
    }
}

fn cookie_value(headers: &HeaderMap) -> Option<String> {
    headers
        .get_all(COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(';'))
        .filter_map(|kv| kv.trim().split_once('='))
        .find(|(k, _)| *k == COOKIE_NAME)
        .map(|(_, v)| v.to_owned())
}

impl FromRequestParts<app::State> for Session {
    type Rejection = WebError;

    async fn from_request_parts(parts: &mut Parts, s: &app::State) -> WebResult<Session> {
        cookie_value(&parts.headers)
            .and_then(|id| s.sessions.get(&id))
            .ok_or_else(WebError::unauthenticated)
    }
}

fn set_cookie(s: &app::State, id: &str, max_age: u64) -> HeaderValue {
    let secure = if s.config.secure() { "; Secure" } else { "" };
    format!("{COOKIE_NAME}={id}; HttpOnly; SameSite=Strict; Path=/; Max-Age={max_age}{secure}")
        .parse()
        .expect("ASCII")
}

#[derive(Deserialize)]
pub struct SignIn {
    token: String,
}

/// `POST /api/session`: checks the token with towa-api and starts a session (ending the one
/// this browser had, so its token leaves memory now).
pub async fn sign_in(
    State(s): State<app::State>,
    headers: HeaderMap,
    Json(body): Json<SignIn>,
) -> WebResult<Response> {
    let token = body.token.trim().to_owned();
    if token.is_empty() || !token.is_ascii() || token.contains(char::is_whitespace) {
        return Err(WebError::invalid("a towa token (towa_<ID>_<secret>)"));
    }
    let who = match s.upstream.whoami(&token).await? {
        Whoami::Valid(v) => v,
        Whoami::Refused => {
            return Err(WebError::new(
                StatusCode::UNAUTHORIZED,
                "UNAUTHENTICATED",
                "towa-api refused this token",
            ));
        }
    };
    if let Some(old) = cookie_value(&headers) {
        s.sessions.end(&old);
    }
    let id = s.sessions.create(token);
    let cookie = set_cookie(&s, &id, IDLE.as_secs());
    Ok(([(SET_COOKIE, cookie)], Json(who)).into_response())
}

/// `GET /api/session`: who the session's token is, asked of towa-api now. The page asks this
/// when it loads, so the cookie's lifetime is renewed here (12 hours after last use).
pub async fn show(State(s): State<app::State>, session: Session) -> WebResult<Response> {
    match s.upstream.whoami(&session.token).await? {
        Whoami::Valid(v) => {
            let cookie = set_cookie(&s, &session.id, IDLE.as_secs());
            Ok(([(SET_COOKIE, cookie)], Json(v)).into_response())
        }
        Whoami::Refused => {
            s.sessions.end(&session.id);
            Err(WebError::unauthenticated())
        }
    }
}

/// `DELETE /api/session`: ends the session (and its terminals) and clears the cookie.
pub async fn sign_out(State(s): State<app::State>, headers: HeaderMap) -> Response {
    if let Some(id) = cookie_value(&headers) {
        s.sessions.end(&id);
    }
    let cookie = set_cookie(&s, "", 0);
    (StatusCode::NO_CONTENT, [(SET_COOKIE, cookie)]).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_cookie_among_others() {
        let mut h = HeaderMap::new();
        h.append(COOKIE, "a=1; towa_web_session=abc; b=2".parse().unwrap());
        assert_eq!(cookie_value(&h).as_deref(), Some("abc"));
        h.clear();
        h.append(COOKIE, "towa_web_sessionx=no".parse().unwrap());
        assert_eq!(cookie_value(&h), None);
    }

    #[test]
    fn ending_a_session_tells_its_connections() {
        let s = Sessions::default();
        let id = s.create("t".into());
        let got = s.get(&id).unwrap();
        assert_eq!(got.token, "t");
        assert!(!*got.ended.borrow());
        s.end(&id);
        assert!(*got.ended.borrow());
        assert!(s.get(&id).is_none());
    }
}
