//! The router: the SPA's files, the session, the relay, and terminals.

use std::path::PathBuf;

use axum::Router;
use axum::http::{HeaderValue, header};
use axum::routing::{any, get};
use tower_http::services::{ServeDir, ServeFile};
use tower_http::set_header::SetResponseHeaderLayer;

use crate::error::WebError;
use crate::session::Sessions;
use crate::upstream::Upstream;
use crate::{origin, proxy, session, terminal};

pub struct Config {
    /// towa-api's base URL, without a trailing `/`.
    pub api: String,
    pub web_root: PathBuf,
    /// The origins the browser reaches towa-web at.
    pub origins: Vec<String>,
}

impl Config {
    /// Cookies are `Secure` when the page is served over HTTPS.
    pub fn secure(&self) -> bool {
        self.origins.iter().all(|o| o.starts_with("https://"))
    }
}

#[derive(Clone)]
pub struct State {
    pub config: std::sync::Arc<Config>,
    pub sessions: Sessions,
    pub upstream: Upstream,
}

impl State {
    pub fn new(config: Config) -> Self {
        State {
            upstream: Upstream::new(config.api.clone()),
            config: std::sync::Arc::new(config),
            sessions: Sessions::default(),
        }
    }
}

/// Scripts, styles and images come only from towa-web; inline styles are allowed because
/// Mantine writes CSS variables into the page.
const CSP: &str = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; \
                   img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; \
                   base-uri 'none'; form-action 'self'";

fn api(state: State) -> Router {
    Router::new()
        .route(
            "/api/session",
            get(session::show)
                .post(session::sign_in)
                .delete(session::sign_out),
        )
        .route("/api/machines/{id}/execs", get(terminal::execs))
        .route("/api/machines/{id}/terminal", get(terminal::open))
        .route("/api/v1/{*rest}", any(proxy::relay))
        .route("/api/{*rest}", any(|| async { WebError::not_found() }))
        .with_state(state)
}

fn files(root: &std::path::Path) -> Router {
    // Files under /assets/ carry a content hash in their names: cached for long, and a missing
    // one is a 404 (not the page). Every other path is the SPA's, answered with index.html.
    let assets = Router::new()
        .nest_service("/assets", ServeDir::new(root.join("assets")))
        .layer(SetResponseHeaderLayer::overriding(
            header::CACHE_CONTROL,
            HeaderValue::from_static("public, max-age=31536000, immutable"),
        ));
    let page = ServeDir::new(root).fallback(ServeFile::new(root.join("index.html")));
    assets
        .fallback_service(page)
        .layer(SetResponseHeaderLayer::if_not_present(
            header::CACHE_CONTROL,
            HeaderValue::from_static("no-cache"),
        ))
}

pub fn router(state: State) -> Router {
    let root = state.config.web_root.clone();
    api(state.clone())
        .merge(files(&root))
        .layer(axum::middleware::from_fn_with_state(state, origin::check))
        .layer(SetResponseHeaderLayer::overriding(
            header::CONTENT_SECURITY_POLICY,
            HeaderValue::from_static(CSP),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            header::REFERRER_POLICY,
            HeaderValue::from_static("same-origin"),
        ))
}
