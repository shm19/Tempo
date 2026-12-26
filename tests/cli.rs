use serde_json::Value;
use std::{
    env,
    io::{BufRead, BufReader, Read, Write},
    net::TcpStream,
    process::{Child, ChildStderr, Command, Stdio},
};

#[test]
fn across_processes_tasks_are_stored_and_summaries_remain_private() {
    let path = env::temp_dir().join(format!(
        "tempo-cli-{}-{}.db",
        std::process::id(),
        chrono::Local::now().timestamp_micros()
    ));
    let run = |args: &[&str]| {
        let result = Command::new(env!("CARGO_BIN_EXE_tempo"))
            .args(args)
            .env("TEMPO_DB", &path)
            .output()
            .unwrap();
        assert!(
            result.status.success(),
            "{}",
            String::from_utf8_lossy(&result.stderr)
        );
        serde_json::from_slice::<Value>(&result.stdout).unwrap()
    };
    let task = run(&["add", "Private title", "2026-12-14", "Career"]);
    assert_eq!(task["data"]["list"], "Career");
    assert_eq!(run(&["list"])[0], task);
    run(&["done", "1"]);
    let summary = run(&["summary", "2026-12-14"]);
    assert_eq!(summary["done"], 1);
    assert!(!summary.to_string().contains("Private title"));
    assert_eq!(run(&["export"])[0]["data"]["done"], true);
    std::fs::remove_file(path).unwrap();
}

#[test]
fn version_is_available_without_opening_a_database() {
    let output = Command::new(env!("CARGO_BIN_EXE_tempo"))
        .arg("--version")
        .env("TEMPO_DB", env::temp_dir())
        .output()
        .unwrap();
    assert!(output.status.success());
    assert_eq!(
        String::from_utf8(output.stdout).unwrap().trim(),
        concat!("Tempo ", env!("CARGO_PKG_VERSION"))
    );
}

#[test]
fn blank_telegram_variables_count_as_unset() {
    let output = Command::new(env!("CARGO_BIN_EXE_tempo"))
        .arg("telegram")
        .env("TEMPO_DB", ":memory:")
        .env("TELEGRAM_BOT_TOKEN", "")
        .env("TELEGRAM_CHAT_ID", "")
        .output()
        .unwrap();
    assert!(!output.status.success());
    assert!(String::from_utf8_lossy(&output.stderr)
        .contains("Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID"));
}

#[cfg(unix)]
#[test]
fn sigterm_stops_the_server_with_a_clean_exit() {
    let path = env::temp_dir().join(format!(
        "tempo-term-{}-{}.db",
        std::process::id(),
        chrono::Local::now().timestamp_micros()
    ));
    let mut child = Command::new(env!("CARGO_BIN_EXE_tempo"))
        .arg("serve")
        .env("TEMPO_DB", &path)
        .env("TEMPO_BIND", "127.0.0.1:0")
        .env_remove("TEMPO_TOKEN")
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let mut line = String::new();
    BufReader::new(child.stderr.take().unwrap())
        .read_line(&mut line)
        .unwrap();
    assert!(line.contains("listening"));
    Command::new("kill")
        .args(["-TERM", &child.id().to_string()])
        .status()
        .unwrap();
    assert!(child.wait().unwrap().success());
    for suffix in ["", "-wal", "-shm"] {
        let _ = std::fs::remove_file(format!("{}{suffix}", path.display()));
    }
}

fn start_server(name: &str) -> (Child, BufReader<ChildStderr>, u16, std::path::PathBuf) {
    let path = env::temp_dir().join(format!(
        "tempo-{name}-{}-{}.db",
        std::process::id(),
        chrono::Local::now().timestamp_micros()
    ));
    let mut child = Command::new(env!("CARGO_BIN_EXE_tempo"))
        .arg("serve")
        .env("TEMPO_DB", &path)
        .env("TEMPO_BIND", "127.0.0.1:0")
        .env_remove("TEMPO_TOKEN")
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let mut stderr = BufReader::new(child.stderr.take().unwrap());
    let mut line = String::new();
    stderr.read_line(&mut line).unwrap();
    let port = line.trim().rsplit(':').next().unwrap().parse().unwrap();
    (child, stderr, port, path)
}

fn get(port: u16, target: &str) -> String {
    let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
    write!(stream, "GET {target} HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n").unwrap();
    let mut reply = String::new();
    stream.read_to_string(&mut reply).unwrap();
    reply
}

fn stop_server(mut child: Child, path: std::path::PathBuf) {
    child.kill().unwrap();
    child.wait().unwrap();
    for suffix in ["", "-wal", "-shm"] {
        let _ = std::fs::remove_file(format!("{}{suffix}", path.display()));
    }
}

#[test]
fn healthz_answers_without_credentials_and_the_health_command_checks_it() {
    let (child, _stderr, port, path) = start_server("health");
    let reply = get(port, "/healthz");
    assert!(reply.starts_with("HTTP/1.0 200"), "{reply}");
    assert!(reply.ends_with("\r\n\r\n"), "{reply}");
    let probe = || {
        Command::new(env!("CARGO_BIN_EXE_tempo"))
            .arg("health")
            .env("TEMPO_BIND", format!("0.0.0.0:{port}"))
            .status()
            .unwrap()
    };
    assert!(probe().success());
    stop_server(child, path);
    assert!(!probe().success());
}

#[test]
fn request_log_has_method_path_status_and_no_query() {
    let (child, mut stderr, port, path) = start_server("log");
    get(port, "/api/items?secret=hunter2");
    let mut line = String::new();
    stderr.read_line(&mut line).unwrap();
    assert!(line.starts_with("GET \"/api/items\" 403 "), "{line}");
    assert!(line.trim_end().ends_with("ms"), "{line}");
    assert!(!line.contains("hunter2"));
    stop_server(child, path);
}

#[test]
fn backup_snapshot_can_be_read_through_the_binary() {
    let stamp = format!(
        "{}-{}",
        std::process::id(),
        chrono::Local::now().timestamp_micros()
    );
    let source = env::temp_dir().join(format!("tempo-src-{stamp}.db"));
    let snapshot = env::temp_dir().join(format!("tempo-snap-{stamp}.db"));
    let run = |db: &std::path::Path, args: &[&str]| {
        let result = Command::new(env!("CARGO_BIN_EXE_tempo"))
            .args(args)
            .env("TEMPO_DB", db)
            .output()
            .unwrap();
        (
            result.status.success(),
            String::from_utf8(result.stdout).unwrap(),
        )
    };
    assert!(!run(&source, &["backup", snapshot.to_str().unwrap()]).0);
    assert!(!source.exists() && !snapshot.exists());
    assert!(run(&source, &["add", "Survives backup", "2026-12-14"]).0);
    assert!(run(&source, &["backup", snapshot.to_str().unwrap()]).0);
    assert!(!run(&source, &["backup", snapshot.to_str().unwrap()]).0);
    let (ok, listing) = run(&snapshot, &["list"]);
    assert!(ok);
    assert!(listing.contains("Survives backup"));
    for db in [&source, &snapshot] {
        for suffix in ["", "-wal", "-shm"] {
            let _ = std::fs::remove_file(format!("{}{suffix}", db.display()));
        }
    }
}

#[cfg(target_os = "macos")]
#[test]
fn mac_backup_keeps_the_newest_snapshots_and_refuses_a_missing_database() {
    let root = env::temp_dir().join(format!(
        "tempo mac backup {}-{}",
        std::process::id(),
        chrono::Local::now().timestamp_micros()
    ));
    let dest = root.join("Tempo Backups");
    std::fs::create_dir_all(&dest).unwrap();
    let db = root.join("tempo.sqlite3");
    let run = |keep: &str| {
        Command::new(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/scripts/backup-mac.sh"
        ))
        .env("TEMPO_BIN", env!("CARGO_BIN_EXE_tempo"))
        .env("TEMPO_DB", &db)
        .env("TEMPO_BACKUP_DIR", &dest)
        .env("TEMPO_BACKUP_KEEP", keep)
        .output()
        .unwrap()
    };
    assert!(!run("2").status.success());
    assert!(!db.exists());
    let added = Command::new(env!("CARGO_BIN_EXE_tempo"))
        .args(["add", "Kept", "2026-12-14", "Work"])
        .env("TEMPO_DB", &db)
        .output()
        .unwrap();
    assert!(added.status.success());
    for day in ["2026-01-01", "2026-01-02"] {
        std::fs::write(dest.join(format!("tempo-{day}.sqlite3")), "old").unwrap();
    }
    std::fs::write(dest.join("mine.sqlite3"), "untouched").unwrap();
    for _ in 0..2 {
        let result = run("2");
        assert!(
            result.status.success(),
            "{}",
            String::from_utf8_lossy(&result.stderr)
        );
    }
    for keep in ["0", "-1", "abc"] {
        assert!(!run(keep).status.success());
    }
    let hidden = std::fs::read_dir(&dest)
        .unwrap()
        .filter(|entry| {
            let name = entry.as_ref().unwrap().file_name();
            name.to_string_lossy().starts_with('.')
        })
        .count();
    assert_eq!(hidden, 0);
    let today = dest.join(format!(
        "tempo-{}.sqlite3",
        chrono::Local::now().format("%Y-%m-%d")
    ));
    let listed = Command::new(env!("CARGO_BIN_EXE_tempo"))
        .arg("list")
        .env("TEMPO_DB", &today)
        .output()
        .unwrap();
    assert!(String::from_utf8_lossy(&listed.stdout).contains("Kept"));
    assert!(!dest.join("tempo-2026-01-01.sqlite3").exists());
    assert!(dest.join("tempo-2026-01-02.sqlite3").exists());
    assert!(dest.join("mine.sqlite3").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(target_os = "macos")]
#[test]
fn mac_app_trusts_only_its_own_address() {
    let mac = concat!(env!("CARGO_MANIFEST_DIR"), "/mac");
    let binary = env::temp_dir().join(format!("tempo-origin-{}", std::process::id()));
    let built = Command::new("swiftc")
        .args(["Origin.swift", "OriginTests.swift", "-o"])
        .arg(&binary)
        .current_dir(mac)
        .status()
        .unwrap();
    assert!(built.success());
    let checked = Command::new(&binary).status().unwrap();
    let _ = std::fs::remove_file(&binary);
    assert!(checked.success());
}
