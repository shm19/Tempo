mod bot;
mod jalali;
mod recurring;
mod server;
mod store;

use anyhow::{anyhow, bail, ensure, Result};
use bot::Bot;
use chrono::Local;
use rusqlite::{Connection, MAIN_DB};
use std::{env, fs::OpenOptions, net::SocketAddr, path::PathBuf, thread};

fn today() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

const USAGE:&str="tempo --version | serve | list [kind] | add TITLE [YYYY-MM-DD] [LIST] | done ID | summary [YYYY-MM-DD] | export | backup DEST | telegram | health";

fn backup(db: &Connection, dest: &str) -> Result<()> {
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    options.open(dest)?;
    db.backup(MAIN_DB, dest, None)?;
    Ok(())
}

fn health() -> Result<()> {
    use std::{
        io::{Read, Write},
        net::TcpStream,
        time::Duration,
    };
    let port = env::var("TEMPO_BIND")
        .ok()
        .and_then(|bind| bind.parse::<SocketAddr>().ok())
        .map_or(3000, |addr| addr.port());
    let mut stream = TcpStream::connect_timeout(
        &SocketAddr::from(([127, 0, 0, 1], port)),
        Duration::from_secs(2),
    )?;
    stream.set_read_timeout(Some(Duration::from_secs(2)))?;
    stream.write_all(b"GET /healthz HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n")?;
    let mut reply = String::new();
    stream.read_to_string(&mut reply)?;
    ensure!(
        reply
            .lines()
            .next()
            .is_some_and(|line| line.split(' ').nth(1) == Some("200")),
        "Health check failed"
    );
    Ok(())
}

async fn shutdown() {
    let interrupt = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            Ok(mut signal) => {
                signal.recv().await;
            }
            Err(_) => std::future::pending().await,
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();
    tokio::select! {
        _ = interrupt => {},
        _ = terminate => {},
    }
}

#[tokio::main]
async fn main() -> Result<()> {
    #[cfg(unix)]
    unsafe {
        libc::umask(0o077);
    }
    let args: Vec<_> = env::args().skip(1).collect();
    let command = args.first().map(String::as_str).unwrap_or("serve");
    if matches!(command, "-V" | "--version") {
        println!("Tempo {}", env!("CARGO_PKG_VERSION"));
        return Ok(());
    }
    if matches!(command, "-h" | "--help" | "help") {
        println!("{USAGE}");
        return Ok(());
    }
    if command == "health" {
        return health();
    }
    let path = env::var_os("TEMPO_DB")
        .map(PathBuf::from)
        .unwrap_or_else(|| "data/tempo.sqlite3".into());
    if command == "backup" {
        ensure!(
            std::fs::metadata(&path).is_ok_and(|file| file.is_file() && file.len() > 0),
            "No Tempo database at {}",
            path.display()
        );
    }
    let db = store::open(&path)?;
    if command == "serve" {
        if let Err(error) = store::seed_automatic_habits(&db, &today()) {
            eprintln!("Automatic habits were not seeded: {error:#}");
        }
    }
    let arg = |i| {
        args.get(i)
            .map(String::as_str)
            .ok_or_else(|| anyhow!(USAGE))
    };
    match command {
        "serve" => {
            let addr: SocketAddr = env::var("TEMPO_BIND")
                .unwrap_or_else(|_| "127.0.0.1:3000".into())
                .parse()?;
            let token = env::var("TEMPO_TOKEN").ok().filter(|t| !t.is_empty());
            server::verify(addr, token.as_deref())?;
            let listener = tokio::net::TcpListener::bind(addr).await?;
            let bot = Bot::config()?;
            let app = server::router(db, bot.is_some(), token);
            if let Some(bot) = bot {
                let db = store::open(&path)?;
                thread::spawn(move || bot.run(db));
            }
            eprintln!("Tempo listening on http://{}", listener.local_addr()?);
            axum::serve(
                listener,
                app.into_make_service_with_connect_info::<SocketAddr>(),
            )
            .with_graceful_shutdown(shutdown())
            .await?;
        }
        "telegram" => Bot::config()?
            .ok_or_else(|| anyhow!("Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID"))?
            .run(db),
        "list" => {
            let kind = arg(1).unwrap_or("task");
            ensure!(
                matches!(
                    kind,
                    "task"
                        | "activity"
                        | "focus"
                        | "habit"
                        | "journal"
                        | "note"
                        | "settings"
                        | "purchase"
                        | "expense"
                ),
                "Unknown item kind"
            );
            println!(
                "{}",
                serde_json::to_string(&store::items(&db, Some(kind))?)?
            );
        }
        "export" => println!("{}", serde_json::to_string(&store::items(&db, None)?)?),
        "backup" => backup(&db, arg(1)?)?,
        "add" => {
            let item = store::new_task(&db, arg(1)?, &today(), arg(2).ok(), arg(3).ok())?;
            println!("{}", serde_json::to_string(&store::save(&db, None, item)?)?);
        }
        "done" => println!("{}", store::done(&db, arg(1)?.parse()?)?),
        "summary" => println!("{}", store::summary(&db, arg(1).unwrap_or(&today()))?),
        _ => bail!(USAGE),
    }
    Ok(())
}

#[cfg(test)]
mod tests;
