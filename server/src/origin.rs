//! The Origin check (docs/design.md, 守ること): under `/api`, a request that changes something
//! and every WebSocket upgrade must come from one of towa-web's own origins. SameSite=Strict
//! alone is not relied on (a sibling subdomain is the same site).

use axum::extract::{Request, State};
use axum::http::{Method, header};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};

use crate::app;
use crate::error::WebError;

fn needs_origin(req: &Request) -> bool {
    let safe = matches!(*req.method(), Method::GET | Method::HEAD | Method::OPTIONS);
    let upgrade = req
        .headers()
        .get(header::UPGRADE)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|v| v.eq_ignore_ascii_case("websocket"));
    !safe || upgrade
}

pub fn allowed(origins: &[String], origin: Option<&str>) -> bool {
    origin.is_some_and(|o| origins.iter().any(|a| a.eq_ignore_ascii_case(o)))
}

pub async fn check(State(s): State<app::State>, req: Request, next: Next) -> Response {
    if req.uri().path().starts_with("/api/") && needs_origin(&req) {
        let origin = req
            .headers()
            .get(header::ORIGIN)
            .and_then(|v| v.to_str().ok());
        if !allowed(&s.config.origins, origin) {
            return WebError::denied("this request must come from towa-web's own page (Origin)")
                .into_response();
        }
    }
    next.run(req).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_listed_origins() {
        let o = vec!["http://127.0.0.1:7900".to_owned()];
        assert!(allowed(&o, Some("http://127.0.0.1:7900")));
        assert!(!allowed(&o, Some("http://127.0.0.1:7901")));
        assert!(!allowed(&o, Some("null")));
        assert!(!allowed(&o, None));
    }
}
