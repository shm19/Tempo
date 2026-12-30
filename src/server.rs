use crate::store::{self, Item};
use anyhow::{ensure, Result};
use axum::{
    body::Bytes,
    extract::{ConnectInfo, DefaultBodyLimit, Path, Query, Request, State},
    http::{header, HeaderMap, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use rusqlite::{Connection, OptionalExtension};
use serde::Deserialize;
use serde_json::json;
use std::{
    net::SocketAddr,
    sync::{Arc, Mutex, PoisonError},
};
use subtle::ConstantTimeEq;
use tower_http::services::ServeDir;

#[derive(Clone)]
pub(crate) struct App {
    pub(crate) db: Arc<Mutex<Connection>>,
    pub(crate) telegram: bool,
    pub(crate) token: Option<String>,
}

fn error(code: StatusCode, message: &str) -> Response {
    (code, Json(json!({"error":message}))).into_response()
}

fn failure(err: anyhow::Error) -> Response {
    if let Some(db) = err.downcast_ref::<rusqlite::Error>() {
        if db.sqlite_error_code() == Some(rusqlite::ErrorCode::ConstraintViolation) {
            return error(
                StatusCode::CONFLICT,
                "This record already exists. Refresh and edit it instead.",
            );
        }
        eprintln!("Database error: {db}");
        return error(
            StatusCode::INTERNAL_SERVER_ERROR,
            "Database operation failed",
        );
    }
    let msg = err.to_string();
    let status = if msg.starts_with("Version conflict") {
        StatusCode::CONFLICT
    } else if msg.ends_with("not found") {
        StatusCode::NOT_FOUND
    } else {
        StatusCode::BAD_REQUEST
    };
    error(status, &msg)
}

impl App {
    pub(crate) async fn run<T: IntoResponse + Send + 'static>(
        &self,
        f: impl FnOnce(&mut Connection) -> Result<T> + Send + 'static,
    ) -> Response {
        let db = self.db.clone();
        match tokio::task::spawn_blocking(move || {
            f(&mut db.lock().unwrap_or_else(PoisonError::into_inner))
        })
        .await
        {
            Ok(Ok(v)) => v.into_response(),
            Ok(Err(e)) => failure(e),
            Err(_) => error(StatusCode::INTERNAL_SERVER_ERROR, "Server unavailable"),
        }
    }
}

fn field<'a>(h: &'a HeaderMap, name: &str) -> &'a str {
    h.get(name)
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default()
}

fn local_host(host: &str) -> bool {
    host.parse::<axum::http::uri::Authority>()
        .is_ok_and(|v| matches!(v.host(), "localhost" | "127.0.0.1" | "[::1]"))
}

async fn protect(State(app): State<App>, req: Request, next: Next) -> Response {
    let h = req.headers();
    let host = field(h, "host");
    if app.token.is_none() && !local_host(host) {
        return error(
            StatusCode::FORBIDDEN,
            "Use localhost or configure a server token",
        );
    }
    if h.contains_key(header::ORIGIN) {
        let origin = field(h, "origin");
        if !(origin
            .strip_prefix("https://")
            .or_else(|| origin.strip_prefix("http://"))
            .is_some_and(|v| !v.is_empty() && v.eq_ignore_ascii_case(host)))
        {
            return error(StatusCode::FORBIDDEN, "Cross-origin access denied");
        }
    }
    if field(h, "x-tempo") != "1" {
        return error(StatusCode::FORBIDDEN, "Missing X-Tempo: 1 header");
    }
    if let Some(token) = app.token {
        let supplied = field(h, "authorization")
            .strip_prefix("Bearer ")
            .unwrap_or_default();
        if !bool::from(supplied.as_bytes().ct_eq(token.as_bytes())) {
            let peer = req
                .extensions()
                .get::<ConnectInfo<SocketAddr>>()
                .map(|c| c.0.ip().to_string())
                .unwrap_or_default();
            eprintln!(
                "Authentication failed ip={peer} forwarded={:?} path={:?}",
                field(h, "x-forwarded-for"),
                req.uri().path()
            );
            return error(StatusCode::UNAUTHORIZED, "Authentication required");
        }
    }
    let mut response = next.run(req).await;
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, "no-store".parse().unwrap());
    response
}

const CONTENT_SECURITY_POLICY: &str = "default-src 'self'; img-src 'self' blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

async fn log_request(req: Request, next: Next) -> Response {
    let method = req.method().clone();
    let path = req.uri().path().to_string();
    let started = std::time::Instant::now();
    let response = next.run(req).await;
    if path != "/healthz" {
        eprintln!(
            "{method} {path:?} {} {}ms",
            response.status().as_u16(),
            started.elapsed().as_millis()
        );
    }
    response
}

async fn secure_headers(req: Request, next: Next) -> Response {
    let page = !req.uri().path().starts_with("/assets/") && !req.uri().path().starts_with("/api/");
    let mut response = next.run(req).await;
    let headers = response.headers_mut();
    if page {
        headers.insert(
            header::CACHE_CONTROL,
            header::HeaderValue::from_static("no-cache"),
        );
    }
    headers.insert(
        header::CONTENT_SECURITY_POLICY,
        header::HeaderValue::from_static(CONTENT_SECURITY_POLICY),
    );
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        header::HeaderValue::from_static("nosniff"),
    );
    response
}

async fn list(State(app): State<App>) -> Response {
    app.run(|db| Ok(Json(store::items(db, None)?))).await
}

async fn write(app: App, id: Option<i64>, bytes: Bytes) -> Response {
    app.run(move |db| {
        let item: Item = serde_json::from_slice(&bytes)?;
        Ok(Json(store::save(db, id, item)?))
    })
    .await
}

#[derive(Deserialize)]
struct Replacement {
    from: String,
    to: String,
    settings: Item,
}
async fn replace_list(State(app): State<App>, bytes: Bytes) -> Response {
    app.run(move |db| {
        let change: Replacement = serde_json::from_slice(&bytes)?;
        let settings = store::replace_list(db, &change.from, &change.to, change.settings)?;
        Ok(Json(settings))
    })
    .await
}

async fn create(State(app): State<App>, bytes: Bytes) -> Response {
    write(app, None, bytes).await
}
async fn update(State(app): State<App>, Path(id): Path<i64>, bytes: Bytes) -> Response {
    write(app, Some(id), bytes).await
}
async fn put_back(State(app): State<App>, Path(id): Path<i64>, bytes: Bytes) -> Response {
    app.run(move |db| {
        let item: Item = serde_json::from_slice(&bytes)?;
        Ok(Json(store::put_back(db, id, item)?))
    })
    .await
}

#[derive(Deserialize)]
struct Expected {
    version: i64,
}
async fn remove(
    State(app): State<App>,
    Path(id): Path<i64>,
    Query(expected): Query<Expected>,
) -> Response {
    let version = expected.version;
    let response = app
        .run(move |db| Ok(Json(store::remove(db, id, version)?)))
        .await;
    if response.status().is_success() {
        tokio::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_secs(
                store::UNDO_SECONDS as u64 + 1,
            ))
            .await;
            app.run(move |db| store::forget(db, id, version)).await;
        });
    }
    response
}

async fn restore(
    State(app): State<App>,
    Path(id): Path<i64>,
    Query(expected): Query<Expected>,
) -> Response {
    app.run(move |db| Ok(Json(store::restore(db, id, expected.version)?)))
        .await
}

#[derive(Deserialize)]
struct Summary {
    date: Option<String>,
}

async fn summary(State(app): State<App>, Query(q): Query<Summary>) -> Response {
    app.run(move |db| {
        let date = q.date.map_or_else(|| crate::today(db), Ok)?;
        Ok(Json(store::summary(db, &date)?))
    })
    .await
}

async fn status(State(app): State<App>) -> Response {
    let telegram = app.telegram;
    app.run(move |db| {
        let calendar: String =
            db.query_row("SELECT value FROM metadata WHERE key='calendar'", [], |r| {
                r.get(0)
            })?;
        Ok(Json(json!({"telegram":telegram,"calendar":calendar})))
    })
    .await
}

async fn upload(State(app): State<App>, h: HeaderMap, body: Bytes) -> Response {
    let mime = field(&h, "content-type")
        .split(';')
        .next()
        .unwrap_or_default()
        .trim()
        .to_ascii_lowercase();
    if !matches!(
        mime.as_str(),
        "image/png"
            | "image/jpeg"
            | "image/webp"
            | "image/gif"
            | "image/avif"
            | "image/heic"
            | "audio/webm"
            | "audio/mp4"
            | "audio/mpeg"
            | "audio/wav"
            | "audio/x-wav"
            | "audio/ogg"
            | "audio/aac"
            | "audio/x-m4a"
    ) || body.is_empty()
    {
        return error(
            StatusCode::UNSUPPORTED_MEDIA_TYPE,
            "Use a supported image or audio file",
        );
    }
    app.run(move |db| {
        let id = store::stage(db, &mime, &body)?;
        Ok(Json(json!({"id":id})))
    })
    .await
}

async fn download(State(app): State<App>, Path(id): Path<i64>) -> Response {
    app.run(move |db| {
        let (mime, body): (String, Vec<u8>) = db
            .query_row("SELECT mime,content FROM media WHERE id=?", [id], |row| {
                Ok((row.get(0)?, row.get(1)?))
            })
            .optional()?
            .ok_or_else(|| anyhow::anyhow!("Attachment not found"))?;
        Ok(([(header::CONTENT_TYPE, mime)], body))
    })
    .await
}

pub fn router(db: Connection, telegram: bool, token: Option<String>) -> Router {
    let state = App {
        db: Arc::new(Mutex::new(db)),
        telegram,
        token,
    };
    let api = Router::new()
        .route("/items", get(list).post(create))
        .route("/items/{id}/restore", post(restore))
        .route("/items/{id}/put-back", axum::routing::put(put_back))
        .route("/lists/replace", post(replace_list))
        .route("/items/{id}", axum::routing::put(update).delete(remove))
        .route(
            "/media",
            post(upload).layer(DefaultBodyLimit::max(20 * 1024 * 1024)),
        )
        .route("/media/{id}", get(download))
        .route("/summary", get(summary))
        .route("/status", get(status))
        .layer(middleware::from_fn_with_state(state.clone(), protect))
        .with_state(state);
    Router::new()
        .route("/healthz", get(|| async { StatusCode::OK }))
        .nest("/api", api)
        .fallback_service(ServeDir::new(
            std::env::var("TEMPO_WEB").unwrap_or_else(|_| "web/dist".into()),
        ))
        .layer(middleware::from_fn(secure_headers))
        .layer(middleware::from_fn(log_request))
}

pub fn verify(address: SocketAddr, token: Option<&str>) -> Result<()> {
    ensure!(
        token.is_some_and(|s| s.len() >= 32 && s.bytes().all(|c| c.is_ascii_graphic()))
            || (token.is_none() && address.ip().is_loopback()),
        "Set TEMPO_TOKEN to at least 32 printable ASCII characters without spaces for remote use"
    );
    Ok(())
}
