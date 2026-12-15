use anyhow::{ensure, Result};
use rusqlite::Connection;
use serde_json::{json, Value};

pub fn initialize(db: &Connection) -> Result<()> {
    db.execute_batch("CREATE TABLE IF NOT EXISTS attention(day TEXT NOT NULL, app TEXT NOT NULL, seconds INTEGER NOT NULL, PRIMARY KEY(day,app));
        CREATE TABLE IF NOT EXISTS sample_cursor(id INTEGER PRIMARY KEY CHECK(id=1), tick INTEGER NOT NULL);")?;
    Ok(())
}

pub fn report(db: &Connection, day: &str) -> Result<Value> {
    ensure!(crate::store::date_ok(day), "Use YYYY-MM-DD");
    let mut q =
        db.prepare("SELECT app,seconds FROM attention WHERE day=? ORDER BY seconds DESC,app")?;
    let rows = q
        .query_map([day], |r| {
            Ok(json!({"app":r.get::<_,String>(0)?,"seconds":r.get::<_,i64>(1)?}))
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(json!(rows))
}

#[cfg(any(target_os = "macos", test))]
fn record(db: &Connection, day: &str, tick: i64, app: &str, idle: u64) -> Result<()> {
    if idle >= 300 || app.is_empty() || app == "loginwindow" {
        return Ok(());
    }
    let tx = db.unchecked_transaction()?;
    if tx.execute("INSERT INTO sample_cursor VALUES(1,?) ON CONFLICT(id) DO UPDATE SET tick=excluded.tick WHERE tick<excluded.tick",[tick])?==1{
        tx.execute("INSERT INTO attention VALUES(?,?,15) ON CONFLICT(day,app) DO UPDATE SET seconds=seconds+15",rusqlite::params![day,app])?;
    }
    tx.commit()?;
    Ok(())
}

#[cfg(any(target_os = "macos", test))]
fn app_name(raw: &str) -> Option<&str> {
    let line = raw.lines().next()?.trim();
    let name = line.split_once(" ASN:")?.0;
    name.strip_prefix('"')?
        .strip_suffix('"')
        .filter(|x| !x.is_empty())
}

#[cfg(any(target_os = "macos", test))]
fn idle_seconds(raw: &str) -> Option<u64> {
    let value = raw
        .split_once("\"HIDIdleTime\"")?
        .1
        .split_once('=')?
        .1
        .split_whitespace()
        .next()?;
    Some(value.parse::<u64>().ok()? / 1_000_000_000)
}

#[cfg(target_os = "macos")]
pub fn observe(db: &Connection, probe: bool) -> Result<()> {
    use anyhow::Context;
    use std::{process::Command, thread::sleep, time::Duration};
    fn read(tool: &str, args: &[&str]) -> Result<String> {
        let result = Command::new(tool).args(args).output()?;
        ensure!(
            result.status.success(),
            "macOS activity service unavailable"
        );
        Ok(String::from_utf8(result.stdout)?)
    }
    let sample = || -> Result<(String, u64)> {
        let front = read("/usr/bin/lsappinfo", &["front"])?;
        ensure!(
            front.trim().starts_with("ASN:"),
            "Run from an active Mac desktop session"
        );
        let info = read(
            "/usr/bin/lsappinfo",
            &["info", "-only", "name", front.trim()],
        )?;
        let idle = read("/usr/sbin/ioreg", &["-r", "-c", "IOHIDSystem", "-d", "1"])?;
        Ok((
            app_name(&info).context("No foreground app")?.to_string(),
            idle_seconds(&idle).context("No idle indicator")?,
        ))
    };
    sample()?;
    if probe {
        println!("{}", json!({"available":true}));
        return Ok(());
    }
    eprintln!("Recording local app totals every 15 seconds. Press Control-C to stop.");
    loop {
        sleep(Duration::from_secs(15));
        if let Ok((app, idle)) = sample() {
            let now = chrono::Local::now();
            record(
                db,
                &now.format("%Y-%m-%d").to_string(),
                now.timestamp() / 15,
                &app,
                idle,
            )?;
        }
    }
}

#[cfg(not(target_os = "macos"))]
pub fn observe(_: &Connection, _: bool) -> Result<()> {
    anyhow::bail!("Attention collection requires a Mac desktop")
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn aggregates_only_foreground_time_once_per_tick() -> Result<()> {
        let db = Connection::open_in_memory()?;
        initialize(&db)?;
        let day = "2026-12-14";
        record(&db, day, 1, "Editor", 15)?;
        record(&db, day, 1, "Editor", 15)?;
        record(&db, day, 2, "Editor", 45)?;
        record(&db, day, 3, "Chat", 300)?;
        record(&db, day, 4, "loginwindow", 0)?;
        assert_eq!(report(&db, day)?, json!([{"app":"Editor","seconds":30}]));
        assert_eq!(report(&db, "2026-12-15")?, json!([]));
        assert!(report(&db, "invalid").is_err());
        Ok(())
    }
    #[test]
    fn parses_only_the_foreground_name_and_idle_seconds() {
        assert_eq!(
            app_name("\"Code Editor\" ASN:0x0-0xab: (in front)\n    path=/private"),
            Some("Code Editor")
        );
        assert!(app_name("[ NULL ]").is_none());
        assert_eq!(idle_seconds(" | \"HIDIdleTime\" = 12000000000"), Some(12));
    }
}
