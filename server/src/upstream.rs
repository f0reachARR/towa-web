//! Calls towa-web makes to towa-api on its own account (not relayed): checking a token, and a
//! machine's data plane token.

use std::time::Duration;

use axum::http::StatusCode;
use serde_json::{Value, json};

use crate::error::{WebError, WebResult};

#[derive(Clone)]
pub struct Upstream {
    pub base: String,
    /// For calls that answer at once.
    pub http: reqwest::Client,
    /// For relayed calls, whose answers may stream for long (the events' SSE): no overall
    /// timeout, only one on connecting.
    pub streaming: reqwest::Client,
}

pub enum Whoami {
    Valid(Value),
    Refused,
}

/// What `POST /v1/machines/{id}/connect` answered.
pub struct Access {
    pub endpoint: String,
    pub token: String,
}

impl Upstream {
    pub fn new(base: String) -> Self {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(30))
            .build()
            .expect("a client");
        let streaming = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(10))
            .build()
            .expect("a client");
        Upstream {
            base,
            http,
            streaming,
        }
    }

    pub async fn whoami(&self, token: &str) -> WebResult<Whoami> {
        let resp = self
            .http
            .get(format!("{}/v1/whoami", self.base))
            .bearer_auth(token)
            .send()
            .await
            .map_err(WebError::upstream)?;
        match resp.status() {
            s if s.is_success() => Ok(Whoami::Valid(
                resp.json().await.map_err(WebError::upstream)?,
            )),
            StatusCode::UNAUTHORIZED => Ok(Whoami::Refused),
            s => Err(WebError::upstream(s)),
        }
    }

    /// A data plane token for exec on the machine, or towa-api's refusal as a message.
    pub async fn connect(&self, token: &str, machine: &str) -> Result<Access, String> {
        let resp = self
            .http
            .post(format!("{}/v1/machines/{machine}/connect", self.base))
            .bearer_auth(token)
            .json(&json!({"ops": ["exec"]}))
            .send()
            .await
            .map_err(|e| format!("towa-api: {e}"))?;
        let status = resp.status();
        let v: Value = resp.json().await.unwrap_or(Value::Null);
        if !status.is_success() {
            let msg = v["error"]["message"].as_str().unwrap_or("refused");
            return Err(format!("a data plane token: {status}: {msg}"));
        }
        match (v["endpoint"].as_str(), v["token"].as_str()) {
            (Some(e), Some(t)) => Ok(Access {
                endpoint: e.to_owned(),
                token: t.to_owned(),
            }),
            _ => Err("towa-api answered connect without an endpoint and a token".into()),
        }
    }
}
