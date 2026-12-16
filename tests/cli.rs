use serde_json::Value;
use std::{
    env,
    io::{BufRead, BufReader},
    process::{Command, Stdio},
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
fn database_side_files_are_private() {
    use std::os::unix::fs::PermissionsExt;
    let path = env::temp_dir().join(format!("tempo-umask-{}.db", std::process::id()));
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
    for suffix in ["", "-wal", "-shm"] {
        let side = format!("{}{suffix}", path.display());
        let mode = std::fs::metadata(&side).unwrap().permissions().mode();
        assert_eq!(mode & 0o077, 0, "{side} mode {mode:o}");
    }
    child.kill().unwrap();
    child.wait().unwrap();
    for suffix in ["", "-wal", "-shm"] {
        let _ = std::fs::remove_file(format!("{}{suffix}", path.display()));
    }
}

#[test]
fn sigterm_stops_the_server_with_a_clean_exit() {
    let path = env::temp_dir().join(format!("tempo-term-{}.db", std::process::id()));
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
