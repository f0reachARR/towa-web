//! towa-web: serves the SPA, keeps people's towa tokens behind a session cookie, relays the API
//! and machines' terminals (docs/design.md).

mod app;
mod error;
mod origin;
mod proxy;
mod session;
mod terminal;
mod upstream;

use std::net::SocketAddr;
use std::path::PathBuf;

use clap::Parser;

#[derive(Parser)]
#[command(about = "towa's web UI")]
struct Args {
    /// Where to listen.
    #[arg(long, env = "TOWA_WEB_LISTEN", default_value = "127.0.0.1:7900")]
    listen: SocketAddr,
    /// towa-api's base URL.
    #[arg(long, env = "TOWA_WEB_API", default_value = "http://127.0.0.1:7400")]
    api: String,
    /// The built SPA (web/dist).
    #[arg(long, env = "TOWA_WEB_ROOT", default_value = "web/dist")]
    web_root: PathBuf,
    /// The origins the browser uses to reach towa-web (scheme://host[:port]); requests that
    /// change something must come from one of them. Defaults to http://<listen>.
    #[arg(long = "origin", env = "TOWA_WEB_ORIGINS", value_delimiter = ',')]
    origins: Vec<String>,
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "towa_web=info".into()),
        )
        .init();
    let args = Args::parse();
    let origins = if args.origins.is_empty() {
        vec![format!("http://{}", args.listen)]
    } else {
        args.origins
    };
    let config = app::Config {
        api: args.api.trim_end_matches('/').to_owned(),
        web_root: args.web_root,
        origins,
    };
    let listener = tokio::net::TcpListener::bind(args.listen)
        .await
        .unwrap_or_else(|e| {
            eprintln!("towa-web: {}: {e}", args.listen);
            std::process::exit(1);
        });
    tracing::info!(listen = %args.listen, api = %config.api, origins = ?config.origins, "towa-web started");
    let state = app::State::new(config);
    tokio::spawn(session::expire_loop(state.sessions.clone()));
    axum::serve(listener, app::router(state))
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await
        .unwrap_or_else(|e| {
            eprintln!("towa-web: {e}");
            std::process::exit(1);
        });
}
