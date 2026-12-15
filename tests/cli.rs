use serde_json::Value;
use std::{env, process::Command};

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
