use super::*;
use axum::{
    body::{to_bytes, Body},
    http::{Request, StatusCode},
    Router,
};
use serde_json::{json, Value};
use tower::ServiceExt;

fn database() -> Connection {
    store::open(":memory:".as_ref()).unwrap()
}

fn record(kind: &str, data: Value) -> store::Item {
    store::Item {
        id: 0,
        version: 0,
        kind: kind.into(),
        title: "Private".into(),
        date: "2026-12-14".into(),
        data,
    }
}

#[test]
fn unique_journal_and_private_summary() -> Result<()> {
    let db = database();
    let journal = record("journal", json!({"mood":4,"body":"My writing"}));
    store::save(&db, None, journal.clone())?;
    assert!(store::save(&db, None, journal).is_err());
    for item in [
        store::Item::task("Review", "2026-12-14", "Work"),
        record("habit", json!({"days":["2026-12-14"]})),
        record("focus", json!({"time":"12:00","minutes":25})),
        record("note", json!({"body":"Secret"})),
    ] {
        store::save(&db, None, item)?;
    }
    store::done(&db, 2)?;
    assert_eq!(
        store::summary(&db, "2026-12-14")?,
        json!({"date":"2026-12-14","tasks":1,"done":1,"focusMinutes":25,"habits":1,"habitsDone":1,"journaled":true})
    );
    assert_eq!(store::summary(&db, "2026-12-15")?["habitsDone"], 0);
    Ok(())
}

#[test]
fn rejects_invalid_inputs() {
    let db = database();
    for item in [
        store::Item::task("Test", "2025-02-29", "Inbox"),
        record(
            "task",
            json!({"list":"Work","done":false,"reminder":"2026-12-14T24:00"}),
        ),
        record(
            "task",
            json!({"list":"Work","done":false,"due":"2026-02-29"}),
        ),
        record(
            "task",
            json!({"list":"Work","done":true,"completedOn":"2026-02-29"}),
        ),
        record("task", json!({"list":"Work","done":false,"priority":4})),
        record("task", json!({"list":"Work","done":false,"priority":-1})),
        record("focus", json!({"time":"25:00","minutes":90})),
        record("journal", json!({"mood":6,"body":"example"})),
        record("habit", json!({"days":["2026-01-01","2026-01-01"]})),
        record("note", json!({"body":"text","media":[8]})),
        record("settings", json!({"reminder":"24:00"})),
    ] {
        assert!(store::save(&db, None, item).is_err())
    }
}

#[test]
fn authentication_for_exposed_listener() {
    let remote = "0.0.0.0:3000".parse().unwrap();
    assert!(server::verify(remote, None).is_err());
    assert!(server::verify(remote, Some("abc")).is_err());
    assert!(server::verify(remote, Some(&"a".repeat(32))).is_ok());
    assert!(server::verify("127.0.0.1:3000".parse().unwrap(), None).is_ok());
}

async fn request(
    app: &Router,
    method: &str,
    path: &str,
    mime: &str,
    data: impl Into<Body>,
) -> (StatusCode, Vec<u8>) {
    let req = Request::builder()
        .method(method)
        .uri(path)
        .header("host", "localhost:3000")
        .header("x-tempo", "1")
        .header("content-type", mime)
        .body(data.into())
        .unwrap();
    let resp = app.clone().oneshot(req).await.unwrap();
    (
        resp.status(),
        to_bytes(resp.into_body(), 1024 * 1024)
            .await
            .unwrap()
            .to_vec(),
    )
}

#[tokio::test]
async fn api_requires_authorization_and_local_host() -> Result<()> {
    let remote = server::router(database(), false, Some("a".repeat(32)));
    assert_eq!(request(&remote, "GET", "/api/items", "", "").await.0, 401);
    let local = server::router(database(), false, None);
    let hostile = Request::builder()
        .uri("/api/items")
        .header("host", "untrusted.test")
        .header("x-tempo", "1")
        .body(Body::empty())?;
    assert_eq!(local.clone().oneshot(hostile).await?.status(), 403);
    let forged = Request::builder()
        .method("POST")
        .uri("/api/items")
        .header("host", "localhost:3000")
        .header("x-tempo", "1")
        .header("origin", "https://hostile.test")
        .body(Body::empty())?;
    assert_eq!(local.clone().oneshot(forged).await?.status(), 403);
    let internal = Request::builder()
        .uri("/api/items")
        .header("host", "localhost:5173")
        .header("x-tempo", "1")
        .header("origin", "http://localhost:5173")
        .body(Body::empty())?;
    assert_eq!(local.clone().oneshot(internal).await?.status(), 200);
    let no_header = Request::builder()
        .uri("/api/items")
        .header("host", "localhost")
        .body(Body::empty())?;
    assert_eq!(local.oneshot(no_header).await?.status(), 403);
    Ok(())
}

#[tokio::test]
async fn bearer_token_must_match_exactly() -> Result<()> {
    let token = "a".repeat(32);
    let app = server::router(database(), false, Some(token.clone()));
    let with = |credential: &str| {
        Request::builder()
            .uri("/api/items")
            .header("host", "tempo.example")
            .header("x-tempo", "1")
            .header("authorization", credential.to_string())
            .body(Body::empty())
            .unwrap()
    };
    assert_eq!(
        app.clone()
            .oneshot(with(&format!("Bearer {token}")))
            .await?
            .status(),
        200
    );
    for wrong in [
        format!("Bearer {}b", &token[1..]),
        format!("Bearer {token}a"),
        "Bearer ".into(),
        token.clone(),
    ] {
        assert_eq!(app.clone().oneshot(with(&wrong)).await?.status(), 401);
    }
    Ok(())
}

#[tokio::test]
async fn security_headers_cover_static_and_api_responses() -> Result<()> {
    let app = server::router(database(), false, Some("a".repeat(32)));
    for path in ["/", "/index.html", "/missing", "/api/items"] {
        let req = Request::builder()
            .uri(path)
            .header("host", "tempo.example")
            .body(Body::empty())?;
        let headers = app.clone().oneshot(req).await?.headers().clone();
        let policy = headers["content-security-policy"].to_str()?;
        assert!(policy.contains("default-src 'self'"), "{path}");
        assert!(policy.contains("frame-ancestors 'none'"), "{path}");
        assert_eq!(headers["x-content-type-options"], "nosniff", "{path}");
        assert_eq!(
            headers.get("cache-control").is_some(),
            !path.starts_with("/api/"),
            "{path}"
        );
    }
    let req = Request::builder()
        .uri("/assets/app.js")
        .header("host", "tempo.example")
        .body(Body::empty())?;
    let headers = app.oneshot(req).await?.headers().clone();
    assert!(headers.get("cache-control").is_none());
    Ok(())
}

#[tokio::test]
async fn writes_need_a_matching_origin_and_media_needs_the_token() -> Result<()> {
    let token = "a".repeat(32);
    let db = database();
    db.execute(
        "INSERT INTO media(mime,content) VALUES('audio/webm',x'0102')",
        [],
    )?;
    let app = server::router(db, false, Some(token.clone()));
    let call = |method: &str, path: &str, origin: Option<&str>, authorized: bool| {
        let mut req = Request::builder()
            .method(method)
            .uri(path)
            .header("host", "tempo.example")
            .header("x-tempo", "1")
            .header("content-type", "application/json");
        if let Some(origin) = origin {
            req = req.header("origin", origin);
        }
        if authorized {
            req = req.header("authorization", format!("Bearer {token}"));
        }
        req.body(Body::from(
            json!({"kind":"task","title":"Write","date":"2026-12-14","data":{"list":"Work","done":false}})
                .to_string(),
        ))
        .unwrap()
    };
    let status = |req: Request<Body>| async { app.clone().oneshot(req).await.unwrap().status() };
    assert_eq!(
        status(call(
            "POST",
            "/api/items",
            Some("https://evil.example"),
            true
        ))
        .await,
        403
    );
    assert_eq!(
        status(call(
            "POST",
            "/api/items",
            Some("https://tempo.example:8443"),
            true
        ))
        .await,
        403
    );
    assert_eq!(
        status(call(
            "POST",
            "/api/items",
            Some("https://tempo.example"),
            true
        ))
        .await,
        200
    );
    assert_eq!(status(call("GET", "/api/media/1", None, false)).await, 401);
    let media = app
        .clone()
        .oneshot(call("GET", "/api/media/1", None, true))
        .await?;
    assert_eq!(media.status(), 200);
    assert_eq!(
        to_bytes(media.into_body(), 1024).await?.to_vec(),
        vec![1, 2]
    );
    Ok(())
}

#[tokio::test]
async fn snapshots_include_media_and_cannot_overwrite() -> Result<()> {
    let db = database();
    db.execute(
        "INSERT INTO media(mime,content) VALUES('audio/webm',x'0102')",
        [],
    )?;
    let path = env::temp_dir().join(format!(
        "tempo-test-{}-{}.sqlite3",
        std::process::id(),
        std::time::UNIX_EPOCH.elapsed()?.as_micros()
    ));
    let dest = path.to_str().unwrap();
    backup(&db, dest)?;
    assert!(backup(&db, dest).is_err());
    let snapshot = Connection::open(&path)?;
    let bytes: Vec<u8> = snapshot.query_row("SELECT content FROM media", [], |r| r.get(0))?;
    assert_eq!(bytes, vec![1, 2]);
    drop(snapshot);
    std::fs::remove_file(path)?;
    Ok(())
}

#[tokio::test]
async fn api_attachments_pruned_only_after_last_reference() -> Result<()> {
    let app = server::router(database(), false, None);
    let media = "/api/media";

    let items = "/api/items";
    assert_eq!(
        request(&app, "POST", media, "text/html", "bad").await.0,
        415
    );
    let (status, body) = request(&app, "POST", media, "audio/webm;codecs=opus", "sound").await;
    assert_eq!(status, 200);
    let id = serde_json::from_slice::<Value>(&body)?["id"]
        .as_i64()
        .unwrap();
    let path = format!("/api/media/{id}");
    let path = path.as_str();
    assert_eq!(request(&app, "GET", path, "", "").await.0, 404);
    let note =
        json!({"kind":"note","date":"2026-12-14","title":"Voice","data":{"body":"","media":[id]}});
    for _ in 0..2 {
        assert_eq!(
            request(&app, "POST", items, "application/json", note.to_string())
                .await
                .0,
            200
        );
    }
    assert_eq!(
        request(&app, "DELETE", "/api/items/1?version=1", "", "")
            .await
            .0,
        200
    );
    assert_eq!(request(&app, "GET", path, "", "").await.1, b"sound");
    let mut newer = note.clone();
    newer["version"] = 1.into();
    newer["title"] = "New recording".into();
    assert_eq!(
        request(
            &app,
            "PUT",
            "/api/items/2",
            "application/json",
            newer.to_string()
        )
        .await
        .0,
        200
    );
    assert_eq!(
        request(&app, "DELETE", "/api/items/2?version=1", "", "")
            .await
            .0,
        409
    );
    assert_eq!(request(&app, "GET", path, "", "").await.1, b"sound");
    let (_, body) = request(&app, "GET", items, "", "").await;
    let listed: Vec<store::Item> = serde_json::from_slice(&body)?;
    assert!(listed.iter().any(|item| item.title == "New recording"));
    let mut changed = note;
    assert_eq!(
        request(
            &app,
            "PUT",
            "/api/items/2",
            "application/json",
            changed.to_string()
        )
        .await
        .0,
        409
    );
    changed["version"] = 2.into();
    changed["data"]["media"] = json!([]);
    assert_eq!(
        request(
            &app,
            "PUT",
            "/api/items/2",
            "application/json",
            changed.to_string()
        )
        .await
        .0,
        200
    );
    assert_eq!(request(&app, "GET", path, "", "").await.0, 404);
    Ok(())
}

#[test]
fn stale_put_does_not_overwrite_completion_or_attachment() -> Result<()> {
    let db = database();
    let mut task = store::save(&db, None, store::Item::task("Title", "2026-12-14", "Work"))?;
    store::done(&db, task.id)?;
    let attachment = store::stage(&db, "audio/webm", b"sample")?;
    task.data["media"] = json!([attachment]);
    assert!(store::save(&db, Some(task.id), task.clone()).is_err());
    assert!(!db.prepare("SELECT 1 FROM media")?.exists([])?);
    let mut current = store::items(&db, None)?.remove(0);
    assert_eq!(current.data["done"], true);
    assert_eq!(current.version, 2);
    current.data["media"] = task.data["media"].clone();
    assert_eq!(store::save(&db, Some(current.id), current)?.version, 3);
    assert!(db
        .prepare("SELECT 1 FROM media WHERE id=?")?
        .exists([attachment])?);
    assert!(!db.prepare("SELECT 1 FROM staging")?.exists([])?);
    Ok(())
}

#[test]
fn historical_habits_exclude_future_starts_but_include_backfills() -> Result<()> {
    let db = database();
    store::save(&db, None, record("habit", json!({"days":["2026-12-13"]})))?;
    assert_eq!(store::summary(&db, "2026-12-12")?["habits"], 0);
    assert_eq!(store::summary(&db, "2026-12-13")?["habitsDone"], 1);
    assert_eq!(store::summary(&db, "2026-12-14")?["habits"], 1);
    Ok(())
}

#[test]
fn weekly_completion_creates_one_successor() {
    let db = database();
    let mut task = record(
        "task",
        json!({"list":"Work","done":false,"repeat":"weekly","weekdays":[1,4],"steps":[{"title":"Test","done":true}],"reminder":"2026-12-13T23:55","due":"2026-12-15"}),
    );
    task = store::save(&db, None, task).unwrap();
    task.data["done"] = true.into();
    let mut task = store::save(&db, Some(task.id), task).unwrap();
    task.data["done"] = false.into();
    store::save(&db, Some(task.id), task.clone()).unwrap();
    store::done(&db, task.id).unwrap();
    let all = store::items(&db, None).unwrap();
    assert_eq!(all.len(), 2);
    assert!(all[0].data.get("completedOn").is_none());
    assert_eq!(all[0].date, "2026-12-17");
    assert_eq!(all[0].data["reminder"], "2026-12-16T23:55");
    assert_eq!(all[0].data["due"], "2026-12-18");
    assert_eq!(all[0].data["steps"][0]["done"], false);
}
#[test]
fn month_end_and_weekday_validation() {
    let db = database();
    let mut task = record(
        "task",
        json!({"list":"Work","done":false,"repeat":"weekly","weekdays":[]}),
    );
    assert!(store::save(&db, None, task.clone()).is_err());
    task.date = "2028-01-31".into();
    task.data["repeat"] = "monthly".into();
    let saved = store::save(&db, None, task).unwrap();
    store::done(&db, saved.id).unwrap();
    let feb = store::items(&db, None).unwrap().remove(0);
    assert_eq!(feb.date, "2028-02-29");
    store::done(&db, feb.id).unwrap();
    assert_eq!(store::items(&db, None).unwrap()[0].date, "2028-03-31");
}

#[test]
fn completing_a_reopened_repeat_replaces_a_deleted_copy_only() -> Result<()> {
    let db = database();
    let toggle = |done: bool| -> Result<()> {
        let mut task = store::items(&db, None)?
            .into_iter()
            .find(|x| x.id == 1)
            .unwrap();
        task.data["done"] = done.into();
        store::save(&db, Some(1), task)?;
        Ok(())
    };
    let mut task = store::Item::task("Water plants", "2026-12-14", "Home");
    task.data["repeat"] = "daily".into();
    store::save(&db, None, task)?;
    toggle(true)?;
    db.execute(
        "UPDATE items SET title='Renamed', date='2026-12-01', version=version+1 WHERE id<>1",
        [],
    )?;
    toggle(false)?;
    toggle(true)?;
    let all = store::items(&db, None)?;
    assert_eq!(all.len(), 2);
    assert!(all.iter().any(|x| x.title == "Renamed"));
    toggle(false)?;
    db.execute("DELETE FROM items WHERE id<>1", [])?;
    toggle(true)?;
    let copy = store::items(&db, None)?
        .into_iter()
        .find(|x| x.id != 1)
        .unwrap();
    assert_eq!(copy.date, "2026-12-15");
    assert_eq!(copy.data["done"], false);
    toggle(false)?;
    db.execute("DELETE FROM items WHERE id<>1", [])?;
    db.execute("DELETE FROM successors", [])?;
    toggle(true)?;
    assert_eq!(store::items(&db, None)?.len(), 1);
    Ok(())
}

#[test]
fn unticking_a_repeat_removes_only_an_untouched_copy() -> Result<()> {
    let ids = |db: &rusqlite::Connection| -> Result<Vec<i64>> {
        Ok(store::items(db, None)?
            .into_iter()
            .filter(|x| x.kind == "task")
            .map(|x| x.id)
            .collect())
    };
    let find = |db: &rusqlite::Connection, id: i64| -> Result<store::Item> {
        Ok(store::items(db, None)?
            .into_iter()
            .find(|x| x.id == id)
            .unwrap())
    };
    for case in ["untouched", "edited", "completed", "focused", "repeat off"] {
        let db = database();
        let mut task = store::Item::task("Water plants", "2026-12-14", "Home");
        task.data["repeat"] = "daily".into();
        let parent = store::save(&db, None, task)?.id;
        store::done(&db, parent)?;
        let copy = *ids(&db)?.iter().find(|id| **id != parent).unwrap();
        let mut reopened = find(&db, parent)?;
        reopened.data["done"] = false.into();
        match case {
            "edited" => {
                let mut edited = find(&db, copy)?;
                edited.title = "Water the balcony".into();
                store::save(&db, Some(copy), edited)?;
            }
            "completed" => {
                store::done(&db, copy)?;
            }
            "focused" => {
                store::save(
                    &db,
                    None,
                    record("focus", json!({"minutes":25,"time":"15:00","taskId":copy})),
                )?;
            }
            "repeat off" => {
                reopened.data.as_object_mut().unwrap().remove("repeat");
            }
            _ => {}
        }
        store::save(&db, Some(parent), reopened)?;
        assert_eq!(ids(&db)?.contains(&copy), case != "untouched", "{case}");
        if case == "untouched" {
            assert_eq!(ids(&db)?, [parent]);
            store::done(&db, parent)?;
            assert_eq!(ids(&db)?.len(), 2);
        }
    }
    Ok(())
}

#[test]
fn undo_never_doubles_the_next_repeat() -> Result<()> {
    for repeat in ["daily", "weekly", "monthly"] {
        let mut db = database();
        let find = |db: &rusqlite::Connection, id: i64| {
            store::items(db, None)
                .unwrap()
                .into_iter()
                .find(|x| x.id == id)
                .unwrap()
        };
        let next = |db: &rusqlite::Connection, parent: i64| {
            store::items(db, None)
                .unwrap()
                .into_iter()
                .find(|x| x.id != parent)
                .unwrap()
        };
        let again = |db: &rusqlite::Connection, id: i64| -> Result<()> {
            let mut task = find(db, id);
            task.data["done"] = false.into();
            store::save(db, Some(id), task)?;
            store::done(db, id)?;
            Ok(())
        };
        let mut task = store::Item::task("Water plants", "2026-12-14", "Home");
        task.data["repeat"] = repeat.into();
        if repeat == "weekly" {
            task.data["weekdays"] = json!([1]);
        }
        let parent = store::save(&db, None, task)?.id;
        store::done(&db, parent)?;
        let first = next(&db, parent);
        store::remove(&mut db, first.id, first.version)?;
        again(&db, parent)?;
        let second = next(&db, parent);
        assert_ne!(second.id, first.id);
        let error = store::restore(&mut db, first.id, first.version).unwrap_err();
        assert!(
            error.to_string().contains("already created again"),
            "{error}"
        );
        assert_eq!(store::items(&db, None)?.len(), 2);

        store::remove(&mut db, second.id, second.version)?;
        store::restore(&mut db, first.id, first.version)?;
        assert!(store::restore(&mut db, second.id, second.version).is_err());
        again(&db, parent)?;
        assert_eq!(next(&db, parent).date, first.date);
        assert_eq!(store::items(&db, None)?.len(), 2);
    }
    Ok(())
}

#[test]
fn only_unscheduled_tasks_allow_an_empty_date() {
    let db = database();
    let mut t = store::Item::task("Unscheduled", "", "Work");
    t.data["minutes"] = 35.into();
    let saved = store::save(&db, None, t.clone()).unwrap();
    assert_eq!(saved.date, "");
    assert_eq!(saved.data["minutes"], 35);
    t.data["repeat"] = "daily".into();
    assert!(store::save(&db, None, t.clone()).is_err());
    t.kind = "note".into();
    t.data = json!({"body":"Draft"});
    assert!(store::save(&db, None, t).is_err());
}

#[test]
fn scheduled_habit_totals_and_validation() -> Result<()> {
    let db = database();
    for data in [
        json!({"frequency":"weekly","weekdays":[]}),
        json!({"frequency":"interval","interval":0}),
        json!({"goal":2,"progress":{"2026-12-14":2}}),
        json!({"habitReminder":"25:00"}),
    ] {
        let mut habit = record("habit", data);
        habit.data["days"] = json!([]);
        assert!(store::save(&db, None, habit).is_err());
    }
    store::save(
        &db,
        None,
        record(
            "habit",
            json!({"days":[],"goal":2,"progress":{"2026-12-14":1},"frequency":"weekly","weekdays":[1,4],"habitReminder":"12:30"}),
        ),
    )?;
    store::save(
        &db,
        None,
        record(
            "habit",
            json!({"days":["2026-12-14"],"frequency":"interval","interval":2}),
        ),
    )?;
    for (date, n) in [
        ("2026-12-14", 2),
        ("2026-12-15", 0),
        ("2026-12-16", 1),
        ("2026-12-17", 1),
    ] {
        assert_eq!(store::summary(&db, date)?["habits"], n);
    }
    assert_eq!(store::summary(&db, "2026-12-14")?["habitsDone"], 1);
    Ok(())
}

#[test]
fn task_defaults_follow_capture_day_and_allow_explicit_values() {
    let db = database();
    let mut prefs=store::save(&db,None,record("settings",json!({"reminder":"","lists":["Music"],"defaultPriority":3,"defaultDate":"tomorrow","defaultList":"Music"}))).unwrap();
    let capture = |date, list| store::new_task(&db, "Read", "2026-12-31", date, list).unwrap();
    let task = capture(None, None);
    assert_eq!(task.date, "2027-01-01");
    assert_eq!(task.data["list"], "Music");
    assert_eq!(task.data["priority"], 3);
    let other = capture(Some("2026-12-31"), Some("Work"));
    assert_eq!(other.date, "2026-12-31");
    assert_eq!(other.data["list"], "Work");
    prefs.data["lists"] = json!([]);
    prefs.data["defaultDate"] = json!("none");
    store::save(&db, Some(prefs.id), prefs).unwrap();
    let unscheduled = capture(None, None);
    assert!(unscheduled.date.is_empty());
    assert_eq!(unscheduled.data["list"], "Inbox");
}

#[test]
fn calendar_setting_accepts_only_known_systems() {
    let db = database();
    let mut prefs = store::save(
        &db,
        None,
        record("settings", json!({"reminder":"","calendar":"shamsi"})),
    )
    .unwrap();
    assert_eq!(prefs.data["calendar"], "shamsi");
    prefs.data["calendar"] = json!("julian");
    assert!(store::save(&db, Some(prefs.id), prefs.clone()).is_err());
    prefs.data["calendar"] = json!("gregorian");
    assert!(store::save(&db, Some(prefs.id), prefs).is_ok());
}

#[test]
fn completion_follows_the_server_day_and_clears_when_reopened() -> Result<()> {
    let db = database();
    let mut task = store::save(&db, None, store::Item::task("Read", "", "Work"))?;
    task.data["done"] = true.into();
    task.data["completedOn"] = "2001-01-01".into();
    let before = today(&db)?;
    let mut saved = store::save(&db, Some(task.id), task)?;
    assert!([json!(before), json!(today(&db)?)].contains(&saved.data["completedOn"]));
    saved.data["done"] = false.into();
    let open = store::save(&db, Some(saved.id), saved)?;
    assert!(open.data.get("completedOn").is_none());
    let before = today(&db)?;
    store::done(&db, open.id)?;
    let task = store::items(&db, Some("task"))?.remove(0);
    assert!([json!(before), json!(today(&db)?)].contains(&task.data["completedOn"]));
    Ok(())
}

#[test]
fn putting_a_change_back_keeps_its_completion_date() -> Result<()> {
    let db = database();
    let mut task = record(
        "task",
        json!({"done":true,"list":"Work","completedOn":"2024-02-29"}),
    );
    task = store::save(&db, None, task)?;
    task.data["done"] = false.into();
    let mut open = store::save(&db, Some(task.id), task)?;
    open.data["done"] = true.into();
    open.data["completedOn"] = "yesterday".into();
    assert!(store::put_back(&db, open.id, open.clone()).is_err());
    open.data["completedOn"] = "2024-02-29".into();
    let back = store::put_back(&db, open.id, open)?;
    assert_eq!(back.data["completedOn"], "2024-02-29");
    let saved = store::items(&db, Some("task"))?.remove(0);
    assert_eq!((saved.version, saved.data), (back.version, back.data));
    Ok(())
}

#[test]
fn putting_back_a_task_with_an_unknown_completion_date_invents_none() -> Result<()> {
    let db = database();
    let task = store::save(
        &db,
        None,
        record("task", json!({"done":true,"list":"Work"})),
    )?;
    let mut open = task.clone();
    open.data["done"] = false.into();
    open = store::save(&db, Some(task.id), open)?;
    open.data = task.data;
    let back = store::put_back(&db, open.id, open)?;
    assert!(back.data.get("completedOn").is_none());
    assert_eq!(store::items(&db, Some("task"))?[0].data, back.data);
    Ok(())
}

#[test]
fn an_attachment_survives_undo_and_redo() -> Result<()> {
    let db = database();
    let plain = store::save(&db, None, record("note", json!({"body":"text"})))?;
    let media = store::stage(&db, "audio/webm", b"sample")?;
    let mut with = plain.clone();
    with.data["media"] = json!([media]);
    let with = store::save(&db, Some(plain.id), with)?;
    let mut undone = with.clone();
    undone.data = plain.data;
    let undone = store::put_back(&db, plain.id, undone)?;
    assert!(!db.prepare("SELECT 1 FROM media")?.exists([])?);
    let mut redone = undone;
    redone.data = with.data;
    store::put_back(&db, plain.id, redone)?;
    let content: Vec<u8> = db.query_row("SELECT content FROM media WHERE id=?", [media], |r| {
        r.get(0)
    })?;
    assert_eq!(content, b"sample");
    Ok(())
}

#[test]
fn unticking_removes_a_copy_that_was_moved_and_put_back() -> Result<()> {
    let db = database();
    let mut task = store::Item::task("Water", "2026-12-14", "Work");
    task.data["repeat"] = "daily".into();
    let task = store::save(&db, None, task)?;
    store::done(&db, task.id)?;
    let find = |id: i64| -> Result<store::Item> {
        Ok(store::items(&db, None)?
            .into_iter()
            .find(|x| x.id == id)
            .unwrap())
    };
    let made = store::items(&db, None)?
        .into_iter()
        .find(|x| x.id != task.id)
        .unwrap();
    let mut moved = made.clone();
    moved.date = "2027-01-01".into();
    let mut moved = store::save(&db, Some(made.id), moved)?;
    moved.date = made.date;
    store::put_back(&db, made.id, moved)?;
    let mut open = find(task.id)?;
    open.data["done"] = false.into();
    open.data.as_object_mut().unwrap().remove("completedOn");
    store::put_back(&db, task.id, open)?;
    assert_eq!(store::items(&db, None)?.len(), 1);
    Ok(())
}

#[test]
fn editing_completed_tasks_preserves_known_and_unknown_completion_dates() -> Result<()> {
    let db = database();
    for date in [None, Some("2024-02-29")] {
        let mut task = record("task", json!({"done":true,"list":"Work"}));
        if let Some(day) = date {
            task.data["completedOn"] = day.into();
        }
        let mut saved = store::save(&db, None, task)?;
        saved.title = "Retitled".into();
        saved.data["completedOn"] = "2001-01-01".into();
        let edited = store::save(&db, Some(saved.id), saved)?;
        assert_eq!(
            edited.data.get("completedOn"),
            date.map(|day| json!(day)).as_ref()
        );
    }
    Ok(())
}

#[test]
fn journals_support_writing_first_and_validate_templates() {
    let db = database();
    let entry = record("journal", json!({"body":"My answer"}));
    assert!(store::save(&db, None, entry).is_ok());
    assert!(store::save(
        &db,
        None,
        record("settings", json!({"reminder":"","journalTemplate":false}))
    )
    .is_err());
    assert!(store::save(
        &db,
        None,
        record(
            "settings",
            json!({"reminder":"","journalTemplate":"My question?"})
        )
    )
    .is_ok());
}

#[test]
fn undo_preserves_identity_media_order_and_versions() -> Result<()> {
    let mut db = database();
    db.execute(
        "INSERT INTO media(mime,content) VALUES('audio/webm',x'0102')",
        [],
    )?;
    let original = store::save(
        &db,
        None,
        record("note", json!({"body":"text","media":[1]})),
    )?;
    let id = original.id;
    store::remove(&mut db, id, 1)?;
    assert!(!db.prepare("SELECT 1 FROM media")?.exists([])?);
    assert!(store::restore(&mut db, id, 2).is_err());
    store::restore(&mut db, id, 1)?;
    let restored = store::items(&db, None)?.remove(0);
    assert_eq!(
        (restored.id, restored.version, restored.data),
        (id, 2, original.data)
    );
    assert!(db
        .prepare("SELECT 1 FROM media WHERE content=x'0102'")?
        .exists([])?);
    assert!(store::remove(&mut db, id, 1).is_err());
    store::remove(&mut db, id, 2)?;
    store::forget(&db, id, 1)?;
    assert!(db.prepare("SELECT 1 FROM deleted_media")?.exists([])?);
    db.execute("UPDATE deleted SET expires=0", [])?;
    assert!(store::restore(&mut db, id, 2).is_err());
    store::forget(&db, id, 2)?;
    assert!(!db.prepare("SELECT 1 FROM deleted_media")?.exists([])?);
    Ok(())
}

#[tokio::test]
async fn calendar_namespace_is_stable_and_distinct() -> Result<()> {
    let app = server::router(database(), false, None);
    let other = server::router(database(), false, None);
    async fn calendar(app: &Router) -> Result<Value> {
        let (_, bytes) = request(app, "GET", "/api/status", "", "").await;
        Ok(serde_json::from_slice::<Value>(&bytes)?["calendar"].clone())
    }
    let id = calendar(&app).await?;
    assert_eq!(id.as_str().unwrap().len(), 32);
    assert_eq!(id, calendar(&app).await?);
    assert_ne!(id, calendar(&other).await?);
    Ok(())
}

fn temp_database_path(name: &str) -> std::path::PathBuf {
    std::env::temp_dir().join(format!(
        "tempo-{name}-{}-{}.db",
        std::process::id(),
        std::time::UNIX_EPOCH.elapsed().unwrap().as_micros()
    ))
}

fn remove_database(path: &std::path::Path) {
    for suffix in ["", "-wal", "-shm", ".before-v3.sqlite3"] {
        let _ = std::fs::remove_file(format!("{}{suffix}", path.display()));
    }
}

#[test]
fn writer_waits_for_another_connection_instead_of_failing_busy() -> Result<()> {
    let path = temp_database_path("busy");
    let first = store::open(&path)?;
    let second = store::open(&path)?;
    let task = store::save(
        &first,
        None,
        store::Item::task("Wait", "2026-12-14", "Work"),
    )?;
    let tx = store::immediate(&first)?;
    store::save_in(&tx, None, store::Item::task("Other", "2026-12-14", "Work"))?;
    let writer = std::thread::spawn(move || {
        let mut edited = task;
        edited.title = "Edited".into();
        store::save(&second, Some(edited.id), edited)
    });
    std::thread::sleep(std::time::Duration::from_millis(300));
    tx.commit()?;
    assert_eq!(writer.join().unwrap()?.title, "Edited");
    drop(first);
    remove_database(&path);
    Ok(())
}

fn user_version(db: &Connection) -> i64 {
    db.query_row("PRAGMA user_version", [], |r| r.get(0))
        .unwrap()
}

#[test]
fn fresh_database_starts_at_the_current_schema_version() {
    let path = temp_database_path("fresh");
    let db = store::open(&path).unwrap();
    assert_eq!(user_version(&db), 3);
    store::save(&db, None, store::Item::task("New", "2026-12-14", "Work")).unwrap();
    drop(db);
    assert_eq!(user_version(&store::open(&path).unwrap()), 3);
    remove_database(&path);
}

#[test]
fn old_database_without_version_column_migrates_with_data_intact() {
    let path = temp_database_path("old");
    let old = Connection::open(&path).unwrap();
    old.execute_batch(
        "CREATE TABLE items(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, date TEXT NOT NULL, title TEXT NOT NULL, data TEXT NOT NULL);
         INSERT INTO items(kind,date,title,data) VALUES('task','2026-12-14','Kept','{\"list\":\"Work\",\"done\":false}');",
    )
    .unwrap();
    assert_eq!(user_version(&old), 0);
    drop(old);
    let db = store::open(&path).unwrap();
    assert_eq!(user_version(&db), 3);
    let items = store::items(&db, None).unwrap();
    assert_eq!(
        (items.len(), items[0].title.as_str(), items[0].version),
        (1, "Kept", 1)
    );
    drop(db);
    remove_database(&path);
}

fn legacy_database(name: &str, settings: Option<Value>, groups: &[&str]) -> std::path::PathBuf {
    let path = temp_database_path(name);
    let db = store::open(&path).unwrap();
    db.pragma_update(None, "user_version", 1).unwrap();
    if let Some(data) = settings {
        db.execute(
            "INSERT INTO items(kind,date,title,data) VALUES('settings','2026-12-17','',?1)",
            [data.to_string()],
        )
        .unwrap();
    }
    for (i, group) in groups.iter().enumerate() {
        let data = json!({"productId":"4caefacd-74e1-4b46-8efa-b761019fe2bf","group":group,"quantity":1,"priority":0,"payments":[{"date":"2026-12-17","qty":1,"unit":100}]});
        db.execute(
            "INSERT INTO items(kind,date,title,data) VALUES('purchase','2026-12-17',?1,?2)",
            rusqlite::params![format!("Item {i}"), data.to_string()],
        )
        .unwrap();
    }
    path
}

fn order_categories(path: &std::path::Path) -> Vec<Value> {
    let db = store::open(path).unwrap();
    let mut bought = store::items(&db, Some("expense")).unwrap();
    bought.sort_by(|a, b| a.title.cmp(&b.title));
    bought
        .into_iter()
        .map(|o| o.data["category"].clone())
        .collect()
}

#[test]
fn order_groups_migrate_to_categories_by_mapping_name_alias_then_other() {
    let path = legacy_database(
        "groups",
        Some(json!({
            "reminder":"",
            "expenseCategories":[{"name":"Food"},{"name":"Pets"},{"name":"Groceries"},{"name":"Other"}],
            "groupCategories":{"Everyday":"Food","Zoo":"Gone"},
            "buyingGroups":["Zoo"]
        })),
        &["Everyday", "pets", "Zoo", "Toys"],
    );
    assert_eq!(
        order_categories(&path),
        [json!("Food"), json!("Pets"), json!("Other"), json!("Other")]
    );
    let db = store::open(&path).unwrap();
    let settings = store::items(&db, Some("settings")).unwrap().pop().unwrap();
    assert!(settings.data.get("buyingGroups").is_none());
    assert!(settings.data.get("groupCategories").is_none());
    assert_eq!(settings.data["expenseCategories"][0]["name"], "Food");
    assert_eq!(user_version(&db), 3);
    drop(db);
    remove_database(&path);
}

#[test]
fn order_groups_use_the_default_categories_without_saved_ones() {
    let path = legacy_database(
        "defaults",
        None,
        &["Everyday", "health", "Electronics", "Toys"],
    );
    assert_eq!(
        order_categories(&path),
        [
            json!("Groceries"),
            json!("Health"),
            json!("Big purchases"),
            json!("Other")
        ]
    );
    remove_database(&path);
}

#[test]
fn everyday_becomes_other_when_groceries_was_removed() {
    let path = legacy_database(
        "nogroceries",
        Some(json!({"reminder":"","expenseCategories":[{"name":"Fun"}]})),
        &["Everyday"],
    );
    assert_eq!(order_categories(&path), [json!("Other")]);
    remove_database(&path);
}

#[test]
fn bad_groups_become_other_and_malformed_settings_do_not_fail_open() {
    let path = legacy_database("bad", None, &["x", "x", "x", "x"]);
    let db = Connection::open(&path).unwrap();
    for (i, data) in [
        json!({"productId":"4caefacd-74e1-4b46-8efa-b761019fe2bf","quantity":1,"priority":0,"payments":[{"date":"2026-12-17","qty":1,"unit":100}]}),
        json!({"productId":"4caefacd-74e1-4b46-8efa-b761019fe2bf","group":"  ","quantity":1,"priority":0,"payments":[{"date":"2026-12-17","qty":1,"unit":100}]}),
        json!({"productId":"4caefacd-74e1-4b46-8efa-b761019fe2bf","group":5,"quantity":1,"priority":0,"payments":[{"date":"2026-12-17","qty":1,"unit":100}]}),
    ]
    .iter()
    .enumerate()
    {
        db.execute(
            "UPDATE items SET data=?1 WHERE title=?2",
            rusqlite::params![data.to_string(), format!("Item {i}")],
        )
        .unwrap();
    }
    db.execute(
        "INSERT INTO items(kind,date,title,data) VALUES('settings','2026-12-17','','{broken')",
        [],
    )
    .unwrap();
    drop(db);
    assert_eq!(
        order_categories(&path),
        [
            json!("Other"),
            json!("Other"),
            json!("Other"),
            json!("Other")
        ]
    );
    remove_database(&path);
}

#[test]
fn migration_keeps_a_file_backup_that_still_has_groups() {
    let path = legacy_database("backup", None, &["Everyday"]);
    let copy = format!("{}.before-v3.sqlite3", path.display());
    assert!(!std::path::Path::new(&copy).exists());
    drop(store::open(&path).unwrap());
    let backup = Connection::open(&copy).unwrap();
    let data: String = backup
        .query_row("SELECT data FROM items WHERE kind='purchase'", [], |r| {
            r.get(0)
        })
        .unwrap();
    assert!(data.contains("\"group\":\"Everyday\""));
    assert_eq!(user_version(&backup), 1);
    drop(backup);
    let _ = std::fs::remove_file(&copy);
    remove_database(&path);
}

#[test]
fn removed_group_settings_are_rejected() {
    let db = database();
    for key in ["buyingGroups", "groupCategories"] {
        let error = store::save(
            &db,
            None,
            record("settings", json!({"reminder":"", key:[]})),
        )
        .unwrap_err();
        assert!(error.to_string().contains("removed"), "{key}");
    }
}

#[test]
fn purchases_become_expenses_and_buying_list_tasks_once() -> Result<()> {
    let path = temp_database_path("purchases");
    let db = store::open(&path)?;
    db.pragma_update(None, "user_version", 2)?;
    let order = |title: &str, data: Value| {
        db.execute(
            "INSERT INTO items(kind,date,title,data) VALUES('purchase','2026-12-10',?1,?2)",
            [title.to_string(), data.to_string()],
        )
        .unwrap();
    };
    order(
        "Tea",
        json!({"category":"Groceries","quantity":6,"estimate":14950,"icon":"🍵","priority":3,"due":"2026-12-21","body":"Green","payments":[
            {"date":"2026-12-14","qty":2,"unit":15000},{"date":"2026-12-15","qty":1,"unit":0}]}),
    );
    order(
        "Lamp",
        json!({"category":"Home","quantity":1,"priority":0,"payments":[{"date":"2026-12-16","qty":1,"unit":4000}]}),
    );
    order(
        &"Nail".repeat(40),
        json!({"category":"Home","quantity":2000,"priority":0,"payments":[{"date":"2026-12-16","qty":2000,"unit":90_000_000_000u64}]}),
    );
    store::save(
        &db,
        None,
        record(
            "settings",
            json!({"reminder":"","listOrder":[{"name":"Inbox","slot":0},{"name":"Garden","slot":5}]}),
        ),
    )?;
    drop(db);
    let db = store::open(&path)?;
    let rows = store::items(&db, None)?;
    assert!(rows.iter().all(|row| row.kind != "purchase"));
    for row in &rows {
        store::save(&db, Some(row.id), row.clone())?;
    }
    let tasks: Vec<_> = rows.iter().filter(|row| row.kind == "task").collect();
    assert_eq!(tasks.len(), 1);
    assert_eq!(
        (tasks[0].title.as_str(), tasks[0].date.as_str()),
        ("Tea × 3", "2026-12-21")
    );
    assert_eq!(
        tasks[0].data,
        json!({"list":"Buying list","done":false,"priority":3,"icon":"🍵","body":"Green\nEstimated price: 149.5"})
    );
    let bought: Vec<_> = rows.iter().rev().filter(|r| r.kind == "expense").collect();
    assert_eq!(bought.len(), 3);
    assert_eq!(bought[0].date, "2026-12-14");
    assert_eq!(
        bought[0].data,
        json!({"amount":30000,"category":"Groceries","qty":2,"note":"Green"})
    );
    assert_eq!(
        bought[1].data,
        json!({"amount":4000,"category":"Home","qty":1})
    );
    let settings = rows.iter().find(|row| row.kind == "settings").unwrap();
    assert_eq!(
        settings.data["listOrder"],
        json!([{"name":"Inbox","slot":0},{"name":"Garden","slot":6},{"name":"Buying list","slot":5}])
    );
    drop(db);
    assert_eq!(store::items(&store::open(&path)?, None)?.len(), rows.len());
    remove_database(&path);
    Ok(())
}

#[test]
fn purchase_migration_survives_odd_settings_and_a_partial_backup() -> Result<()> {
    for settings in [
        "[]",
        r#"{"reminder":""}"#,
        r#"{"listOrder":[{"name":"Buying list","slot":9}]}"#,
    ] {
        let path = temp_database_path("odd");
        let db = store::open(&path)?;
        db.pragma_update(None, "user_version", 2)?;
        db.execute(
            "INSERT INTO items(kind,date,title,data) VALUES('settings','2026-12-10','',?1)",
            [settings],
        )?;
        db.execute(
            "INSERT INTO items(kind,date,title,data) VALUES('purchase','2026-12-10','Pan',?1)",
            [r#"{"category":"Home","quantity":1,"priority":0,"payments":[]}"#],
        )?;
        drop(db);
        let copy = format!("{}.before-v3.sqlite3", path.display());
        std::fs::write(format!("{copy}.tmp"), "half written")?;
        let db = store::open(&path)?;
        let task = store::items(&db, Some("task"))?.remove(0);
        assert_eq!((task.title.as_str(), task.date.as_str()), ("Pan", ""));
        store::save(&db, Some(task.id), task.clone())?;
        let kept: String =
            db.query_row("SELECT data FROM items WHERE kind='settings'", [], |r| {
                r.get(0)
            })?;
        assert_eq!(kept, settings);
        assert!(!std::path::Path::new(&format!("{copy}.tmp")).exists());
        let backup = Connection::open(&copy)?;
        assert_eq!(store::items(&backup, Some("purchase"))?.len(), 1);
        drop((db, backup));
        remove_database(&path);
    }
    Ok(())
}

#[test]
fn current_schema_without_user_version_is_stamped_not_altered() {
    let path = temp_database_path("stamp");
    let db = store::open(&path).unwrap();
    db.pragma_update(None, "user_version", 0).unwrap();
    drop(db);
    assert_eq!(user_version(&store::open(&path).unwrap()), 3);
    remove_database(&path);
}

#[test]
fn database_from_a_newer_tempo_is_refused_without_any_change() {
    let path = temp_database_path("newer");
    let db = Connection::open(&path).unwrap();
    db.execute_batch("CREATE TABLE marker(x); PRAGMA user_version=99;")
        .unwrap();
    drop(db);
    let before = std::fs::read(&path).unwrap();
    let error = store::open(&path).unwrap_err();
    assert!(error.to_string().contains("newer Tempo"), "{error}");
    assert_eq!(std::fs::read(&path).unwrap(), before);
    assert!(!std::path::Path::new(&format!("{}-wal", path.display())).exists());
    remove_database(&path);
}

#[tokio::test]
async fn poisoned_database_lock_does_not_break_later_requests() -> Result<()> {
    let app = server::App {
        db: std::sync::Arc::new(std::sync::Mutex::new(database())),
        telegram: false,
        token: None,
    };
    let db = app.db.clone();
    let _ = std::thread::spawn(move || {
        let _guard = db.lock().unwrap();
        panic!("poison the lock");
    })
    .join();
    assert!(app.db.is_poisoned());
    let response = app.run(|db| Ok(axum::Json(store::items(db, None)?))).await;
    assert_eq!(response.status(), 200);
    Ok(())
}

fn expense() -> store::Item {
    let mut item = record(
        "expense",
        json!({"amount":4460,"category":"Groceries","note":"Weekly shop"}),
    );
    item.title = "Supermarket".into();
    item.date = "2026-12-16".into();
    item
}

#[test]
fn expenses_validate_and_stay_out_of_the_daily_summary() -> Result<()> {
    let db = database();
    let before = store::summary(&db, "2026-12-16")?;
    let mut ok = expense();
    ok.data["media"] = json!([]);
    ok.data["qty"] = json!(3);
    let saved = store::save(&db, None, ok)?;
    assert_eq!(saved.version, 1);
    assert_eq!(saved.data["qty"], 3);
    assert_eq!(before, store::summary(&db, "2026-12-16")?);
    assert!(store::done(&db, saved.id).is_err());
    for (key, value) in [
        ("amount", json!(0)),
        ("amount", json!(-5)),
        ("amount", json!(4.5)),
        ("amount", json!("44.60")),
        ("amount", json!(90000000001u64)),
        ("amount", json!(null)),
        ("qty", json!(0)),
        ("qty", json!(1000)),
        ("qty", json!(1.5)),
        ("qty", json!("3")),
        ("qty", json!(null)),
        ("category", json!("")),
        ("category", json!(" ")),
        ("category", json!("c".repeat(81))),
        ("category", json!(5)),
        ("note", json!(5)),
        ("media", json!([0])),
        ("media", json!("1")),
        ("icon", json!("🛒")),
        ("payments", json!([])),
    ] {
        let mut invalid = expense();
        invalid.data[key] = value;
        assert!(store::save(&db, None, invalid).is_err(), "{key}");
    }
    for (title, date) in [("", "2026-12-16"), (" ", "2026-12-16")] {
        let mut invalid = expense();
        invalid.title = title.into();
        invalid.date = date.into();
        assert!(store::save(&db, None, invalid).is_err());
    }
    let mut long = expense();
    long.title = "d".repeat(121);
    assert!(store::save(&db, None, long).is_err());
    for date in ["", "2026-02-30", "16-12-2026"] {
        let mut invalid = expense();
        invalid.date = date.into();
        assert!(store::save(&db, None, invalid).is_err(), "{date}");
    }
    let mut missing = expense();
    missing.data.as_object_mut().unwrap().remove("amount");
    assert!(store::save(&db, None, missing).is_err());
    let mut edge = expense();
    edge.title = "é".repeat(120);
    edge.data["amount"] = json!(90000000000u64);
    store::save(&db, None, edge)?;
    assert_eq!(store::items(&db, Some("expense"))?.len(), 2);
    Ok(())
}

#[tokio::test]
async fn expenses_reject_stale_versions_and_survive_undo() -> Result<()> {
    let mut db = database();
    let saved = store::save(&db, None, expense())?;
    let app = server::router(db, true, None);
    let path = format!("/api/items/{}", saved.id);
    let mut edited = saved.clone();
    edited.data["amount"] = json!(5000);
    let body = serde_json::to_string(&edited)?;
    let (status, response) = request(&app, "PUT", &path, "application/json", body.clone()).await;
    assert_eq!(status, StatusCode::OK);
    let updated: store::Item = serde_json::from_slice(&response)?;
    assert_eq!(updated.version, saved.version + 1);
    assert_eq!(
        request(&app, "PUT", &path, "application/json", body)
            .await
            .0,
        StatusCode::CONFLICT
    );
    drop(app);
    db = database();
    let kept = store::save(&db, None, expense())?;
    store::remove(&mut db, kept.id, kept.version)?;
    assert!(store::items(&db, Some("expense"))?.is_empty());
    store::restore(&mut db, kept.id, kept.version)?;
    let back = store::items(&db, Some("expense"))?.remove(0);
    assert_eq!(
        (back.id, back.title, back.data),
        (kept.id, kept.title, kept.data)
    );
    Ok(())
}

#[test]
fn expense_categories_in_settings_are_validated() -> Result<()> {
    let db = database();
    for categories in [
        json!("Groceries"),
        json!(["Groceries"]),
        json!([{"name":""}]),
        json!([{"name":"x".repeat(81)}]),
        json!([{"name":"Food","icon":"i".repeat(17)}]),
        json!([{"name":"Food","icon":5}]),
        json!([{"name":"Food","limit":0}]),
        json!([{"name":"Food","limit":90_000_000_001u64}]),
        json!([{"name":"Food","limit":"5"}]),
        json!([{"name":"Food","warnAt":0}]),
        json!([{"name":"Food","warnAt":101}]),
        json!([{"name":"Food","warnAt":50.5}]),
        json!([{"name":"Food","keywords":"milk"}]),
        json!([{"name":"Food","keywords":[""]}]),
        json!([{"name":"Food","keywords":["k".repeat(41)]}]),
        json!([{"name":"Food","keywords":vec!["k"; 101]}]),
        json!([{"name":"Food","other":1}]),
        json!([{"icon":"🍽️"}]),
    ] {
        assert!(store::save(
            &db,
            None,
            record(
                "settings",
                json!({"reminder":"","expenseCategories":categories})
            )
        )
        .is_err());
    }
    store::save(
        &db,
        None,
        record(
            "settings",
            json!({"reminder":"","expenseCategories":[{"name":"Food","icon":"🍽️","limit":90_000_000_000u64,"warnAt":100,"keywords":["milk","شیر"]},{"name":"Other","warnAt":1}]}),
        ),
    )?;
    Ok(())
}

#[test]
fn daily_check_in_settings_are_validated() -> Result<()> {
    let db = database();
    let many: Vec<String> = (0..4001)
        .map(|i| {
            (chrono::NaiveDate::from_ymd_opt(2000, 1, 1).unwrap() + chrono::Days::new(i))
                .to_string()
        })
        .collect();
    for data in [
        json!({"reminder":"","noSpendDays":"2026-12-17"}),
        json!({"reminder":"","noSpendDays":["2026-12-17","2026-12-17"]}),
        json!({"reminder":"","noSpendDays":["2026-13-01"]}),
        json!({"reminder":"","noSpendDays":[5]}),
        json!({"reminder":"","noSpendDays":many}),
        json!({"reminder":"","spendingReminder":"25:00"}),
        json!({"reminder":"","spendingReminder":5}),
        json!({"reminder":"","spendingReminder":"9:00"}),
    ] {
        assert!(store::save(&db, None, record("settings", data)).is_err());
    }
    for data in [
        json!({"reminder":"","noSpendDays":["2026-12-16","2026-12-17"],"spendingReminder":"21:30"}),
        json!({"reminder":"","noSpendDays":[],"spendingReminder":""}),
    ] {
        store::save(&database(), None, record("settings", data))?;
    }
    Ok(())
}

fn media_exists(db: &Connection, id: i64) -> bool {
    db.prepare("SELECT 1 FROM media WHERE id=?")
        .unwrap()
        .exists([id])
        .unwrap()
}

#[test]
fn expense_attachments_are_pruned_on_edit_and_return_on_restore() -> Result<()> {
    let mut db = database();
    let kept = store::stage(&db, "audio/webm", b"kept")?;
    let dropped = store::stage(&db, "audio/webm", b"dropped")?;
    let mut item = expense();
    item.data["media"] = json!([kept, dropped]);
    let saved = store::save(&db, None, item)?;
    assert!(media_exists(&db, kept) && media_exists(&db, dropped));
    let mut edited = saved.clone();
    edited.data["media"] = json!([kept]);
    let edited = store::save(&db, Some(saved.id), edited)?;
    assert!(media_exists(&db, kept) && !media_exists(&db, dropped));
    store::remove(&mut db, edited.id, edited.version)?;
    assert!(!media_exists(&db, kept));
    store::restore(&mut db, edited.id, edited.version)?;
    assert!(media_exists(&db, kept) && !media_exists(&db, dropped));
    assert_eq!(
        store::items(&db, Some("expense"))?[0].data["media"],
        json!([kept])
    );
    Ok(())
}

fn jalali_day(y: i64, m: i64, d: i64) -> String {
    crate::jalali::to_gregorian(y, m, d).unwrap().to_string()
}

#[test]
fn jalali_conversion_matches_known_dates_and_round_trips() {
    use crate::jalali::{month_length, to_gregorian, to_jalali};
    assert_eq!(jalali_day(1405, 1, 1), "2026-03-21");
    assert_eq!(jalali_day(1403, 12, 30), "2025-03-20");
    assert_eq!(jalali_day(1404, 12, 29), "2026-03-20");
    assert_eq!(month_length(1403, 12), 30);
    assert_eq!(month_length(1404, 12), 29);
    assert_eq!(month_length(1405, 6), 31);
    assert_eq!(month_length(1405, 7), 30);
    let mut day = chrono::NaiveDate::from_ymd_opt(2020, 1, 1).unwrap();
    while day.to_string().as_str() < "2032-01-01" {
        let (y, m, d) = to_jalali(day);
        assert_eq!(to_gregorian(y, m, d), Some(day));
        assert!(d <= month_length(y, m));
        day = day.succ_opt().unwrap();
    }
}

fn shamsi_chain(db: &Connection, start: &str, steps: usize) -> Vec<String> {
    let mut task = record(
        "task",
        json!({"list":"Work","done":false,"repeat":"monthly"}),
    );
    task.date = start.into();
    let mut task = store::save(db, None, task).unwrap();
    let mut days = vec![];
    for _ in 0..steps {
        store::done(db, task.id).unwrap();
        task = store::items(db, None).unwrap().remove(0);
        days.push(task.date.clone());
    }
    days
}

#[test]
fn shamsi_monthly_repeats_keep_the_shamsi_day_and_clamp() {
    let db = database();
    store::save(
        &db,
        None,
        record("settings", json!({"reminder":"","calendar":"shamsi"})),
    )
    .unwrap();
    assert_eq!(
        shamsi_chain(&db, &jalali_day(1405, 5, 31), 3),
        vec![
            jalali_day(1405, 6, 31),
            jalali_day(1405, 7, 30),
            jalali_day(1405, 8, 30)
        ]
    );
}

#[test]
fn shamsi_monthly_repeat_respects_leap_esfand() {
    let db = database();
    store::save(
        &db,
        None,
        record("settings", json!({"reminder":"","calendar":"shamsi"})),
    )
    .unwrap();
    assert_eq!(
        shamsi_chain(&db, &jalali_day(1403, 11, 30), 2),
        vec![jalali_day(1403, 12, 30), jalali_day(1404, 1, 30)]
    );
    assert_eq!(
        shamsi_chain(&db, &jalali_day(1404, 11, 30), 2),
        vec![jalali_day(1404, 12, 29), jalali_day(1405, 1, 30)]
    );
}

#[test]
fn shamsi_monthly_repeat_uses_the_shamsi_day_of_a_plain_date() {
    let db = database();
    store::save(
        &db,
        None,
        record("settings", json!({"reminder":"","calendar":"shamsi"})),
    )
    .unwrap();
    assert_eq!(
        shamsi_chain(&db, &jalali_day(1405, 9, 26), 2),
        vec![jalali_day(1405, 10, 26), jalali_day(1405, 11, 26)]
    );
}

#[test]
fn gregorian_setting_keeps_gregorian_monthly_repeats() {
    let db = database();
    store::save(
        &db,
        None,
        record("settings", json!({"reminder":"","calendar":"gregorian"})),
    )
    .unwrap();
    assert_eq!(
        shamsi_chain(&db, "2028-01-31", 2),
        vec!["2028-02-29", "2028-03-31"]
    );
}

#[test]
fn shamsi_day_31_returns_in_farvardin_after_the_clamped_months() {
    let db = database();
    store::save(
        &db,
        None,
        record("settings", json!({"reminder":"","calendar":"shamsi"})),
    )
    .unwrap();
    assert_eq!(
        shamsi_chain(&db, &jalali_day(1405, 6, 31), 7),
        vec![
            jalali_day(1405, 7, 30),
            jalali_day(1405, 8, 30),
            jalali_day(1405, 9, 30),
            jalali_day(1405, 10, 30),
            jalali_day(1405, 11, 30),
            jalali_day(1405, 12, 29),
            jalali_day(1406, 1, 31)
        ]
    );
}

#[test]
fn switching_the_calendar_mid_series_recomputes_the_monthly_anchor() {
    let db = database();
    let mut prefs = store::save(
        &db,
        None,
        record("settings", json!({"reminder":"","calendar":"gregorian"})),
    )
    .unwrap();
    let mut task = record(
        "task",
        json!({"list":"Work","done":false,"repeat":"monthly"}),
    );
    task.date = "2026-12-31".into();
    let task = store::save(&db, None, task).unwrap();
    store::done(&db, task.id).unwrap();
    let child = store::items(&db, None).unwrap().remove(0);
    assert_eq!(child.date, "2027-01-31");
    assert_eq!(child.data["monthDay"], 31);
    assert_eq!(child.data["monthCal"], "gregorian");
    prefs.data["calendar"] = "shamsi".into();
    store::save(&db, Some(prefs.id), prefs.clone()).unwrap();
    store::done(&db, child.id).unwrap();
    let next = store::items(&db, None).unwrap().remove(0);
    assert_eq!(next.date, jalali_day(1405, 12, 11));
    assert_eq!(next.data["monthDay"], 11);
    assert_eq!(next.data["monthCal"], "shamsi");
    prefs.version += 1;
    prefs.data["calendar"] = "gregorian".into();
    store::save(&db, Some(prefs.id), prefs).unwrap();
    store::done(&db, next.id).unwrap();
    let back = store::items(&db, None).unwrap().remove(0);
    assert_eq!(back.data["monthCal"], "gregorian");
    assert_eq!(
        back.data["monthDay"],
        next.date[8..].parse::<u64>().unwrap()
    );
}

fn smart(id: &str, name: &str) -> Value {
    json!({"id":id,"name":name,"icon":"flame","filter":{"lists":["Work"],"prio":"3","due":"week","sort":"manual"}})
}

#[test]
fn list_order_in_settings_is_validated() -> Result<()> {
    let db = database();
    for order in [
        json!("Work"),
        json!([{"name":"","slot":1}]),
        json!([{"name":"Work"}]),
        json!([{"name":"Work","slot":-1}]),
        json!([{"name":"Work","slot":1},{"name":"Work","slot":2}]),
    ] {
        let bad = record("settings", json!({"reminder":"","listOrder":order}));
        assert!(store::save(&db, None, bad).is_err());
    }
    let good = json!({"reminder":"","listOrder":[{"name":"Inbox","slot":0}]});
    store::save(&db, None, record("settings", good))?;
    Ok(())
}

#[test]
fn a_renamed_list_stays_the_default_and_survives_undo() -> Result<()> {
    let mut db = database();
    let task = store::save(&db, None, store::Item::task("Ship", "2026-12-14", "Work"))?;
    let settings = store::save(&db, None, record("settings", json!({"reminder":""})))?;
    store::remove(&mut db, task.id, task.version)?;
    let mut next = settings;
    next.data["listOrder"] = json!([{"name":"Inbox","slot":0},{"name":"Panto","slot":4}]);
    next.data["defaultList"] = "Panto".into();
    let mut next = store::replace_list(&db, "Work", "Panto", next)?;
    let list = |db: &Connection| store::new_task(db, "New", "2026-12-14", None, None);
    assert_eq!(list(&db)?.data["list"], "Panto");
    store::restore(&mut db, task.id, task.version)?;
    let back = store::items(&db, Some("task"))?;
    assert_eq!(back[0].data["list"], "Panto");
    next.data["defaultList"] = "Work".into();
    store::save(&db, Some(next.id), next)?;
    assert_eq!(list(&db)?.data["list"], "Inbox");
    Ok(())
}

#[tokio::test]
async fn replacing_a_list_moves_every_task_or_changes_nothing() -> Result<()> {
    let db = database();
    let settings = store::save(&db, None, record("settings", json!({"reminder":""})))?;
    let mut done = store::Item::task("Old", "2026-12-14", "Work");
    done.data["done"] = true.into();
    let open = store::save(&db, None, store::Item::task("New", "2026-12-14", "Work"))?;
    let done = store::save(&db, None, done)?;
    let other = store::save(
        &db,
        None,
        store::Item::task("Song", "2026-12-14", "Hobbies"),
    )?;
    let app = server::router(db, false, None);
    let body = |from: &str, to: &str, version: i64| {
        json!({"from":from,"to":to,"settings":{
            "id":settings.id,"version":version,"kind":"settings","date":"2026-12-14","title":"Preferences",
            "data":{"reminder":"","listOrder":[{"name":"Panto","slot":4}]}}})
        .to_string()
    };
    let path = "/api/lists/replace";
    let json = "application/json";
    for (from, to, version, expected) in [
        ("Inbox", "Panto", settings.version, StatusCode::BAD_REQUEST),
        ("Work", " ", settings.version, StatusCode::BAD_REQUEST),
        ("Work", "Panto", settings.version + 5, StatusCode::CONFLICT),
    ] {
        let (status, _) = request(&app, "POST", path, json, body(from, to, version)).await;
        assert_eq!(status, expected);
    }
    let all = || async {
        let (_, bytes) = request(&app, "GET", "/api/items", json, "").await;
        serde_json::from_slice::<Vec<store::Item>>(&bytes).unwrap()
    };
    let list_of = |items: &[store::Item], id: i64| {
        let item = items.iter().find(|x| x.id == id).unwrap();
        (item.data["list"].as_str().unwrap().to_owned(), item.version)
    };
    let before = all().await;
    assert_eq!(list_of(&before, open.id), ("Work".into(), open.version));
    let (status, _) = request(
        &app,
        "POST",
        path,
        json,
        body("Work", "Panto", settings.version),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let after = all().await;
    assert_eq!(list_of(&after, open.id), ("Panto".into(), open.version + 1));
    assert_eq!(list_of(&after, done.id).0, "Panto");
    assert_eq!(list_of(&after, other.id), ("Hobbies".into(), other.version));
    Ok(())
}

#[test]
fn smart_lists_in_settings_are_validated() -> Result<()> {
    let db = database();
    let mut bad_filter = smart("c", "C");
    bad_filter["filter"]["due"] = "later".into();
    let mut bad_sort = smart("d", "D");
    bad_sort["filter"]["sort"] = "random".into();
    let mut no_filter = smart("e", "E");
    no_filter["filter"] = Value::Null;
    let mut long_icon = smart("f", "F");
    long_icon["icon"] = "x".repeat(17).into();
    for lists in [
        json!("nope"),
        json!([smart("a", "")]),
        json!([smart("a", "   ")]),
        json!([smart("a", &"n".repeat(61))]),
        json!([smart("a", "Same"), smart("b", "same")]),
        json!([smart("a", "One"), smart("a", "Two")]),
        json!([smart("", "One")]),
        json!([bad_filter]),
        json!([bad_sort]),
        json!([no_filter]),
        json!([long_icon]),
    ] {
        assert!(store::save(
            &db,
            None,
            record("settings", json!({"reminder":"","smartLists":lists}))
        )
        .is_err());
    }
    let mut extra_row = smart("g", "G");
    extra_row["colour"] = "red".into();
    let mut extra_filter = smart("h", "H");
    extra_filter["filter"]["status"] = "done".into();
    let mut long_list = smart("i", "I");
    long_list["filter"]["lists"] = json!(["l".repeat(61)]);
    for lists in [
        json!([extra_row]),
        json!([extra_filter]),
        json!([long_list]),
    ] {
        assert!(store::save(
            &db,
            None,
            record("settings", json!({"reminder":"","smartLists":lists}))
        )
        .is_err());
    }
    let mut unknown_list = smart("j", "J");
    unknown_list["filter"]["lists"] = json!(["Not in settings"]);
    store::save(
        &database(),
        None,
        record(
            "settings",
            json!({"reminder":"","lists":["Work"],"smartLists":[unknown_list]}),
        ),
    )?;
    for lists in [
        json!([]),
        json!([smart("a", "Tomorrow"), smart("b", "Next 7 days")]),
        json!([smart("a", &"n".repeat(60))]),
    ] {
        store::save(
            &database(),
            None,
            record("settings", json!({"reminder":"","smartLists":lists})),
        )?;
    }
    store::save(
        &db,
        None,
        record(
            "settings",
            json!({"reminder":"","spendingReminder":"21:30"}),
        ),
    )?;
    Ok(())
}

#[test]
fn food_can_log_past_meals_and_protein_on_independent_dates() -> Result<()> {
    let db = database();
    let recipe = store::save(
        &db,
        None,
        record(
            "foodRecipe",
            json!({
                "servings": 4,
                "protein": 35.5,
                "ingredients": [{"name":"Chicken","amount":"600 g"}],
                "recipeSteps": ["Season the chicken.", "Roast it."]
            }),
        ),
    )?;
    let day = store::Item {
        title: "Food".into(),
        ..record(
            "foodDay",
            json!({
                "lunch": {"recipeId":recipe.id,"name":"Chicken","portions":1.5,"protein":53.25,"eaten":true},
                "dinner": {"name":"Eating out","portions":1,"eaten":false},
                "sources": [{"name":"Whey shake","protein":25}]
            }),
        )
    };
    let saved = store::save(&db, None, day.clone())?;
    assert!(store::save(&db, None, day.clone())
        .unwrap_err()
        .to_string()
        .starts_with("Version conflict"));
    let next_day = store::Item {
        date: "2026-12-15".into(),
        ..day
    };
    store::save(&db, None, next_day)?;
    let mut updated = saved.clone();
    updated.data["lunch"]["eaten"] = json!(false);
    store::save(&db, Some(saved.id), updated)?;
    assert!(store::save(&db, Some(saved.id), saved.clone()).is_err());
    let days = store::items(&db, Some("foodDay"))?;
    assert_eq!(days.len(), 2);
    assert_eq!(days[1].data["lunch"]["eaten"], false);
    assert_eq!(days[0].data["lunch"]["eaten"], true);
    assert_eq!(days[1].data["sources"][0]["protein"], 25);
    assert!(store::items(&db, Some("task"))?.is_empty());
    Ok(())
}

#[test]
fn food_rejects_invalid_values_and_fields() {
    let db = database();
    for data in [
        json!({"servings":0,"ingredients":[],"recipeSteps":[]}),
        json!({"servings":100,"ingredients":[],"recipeSteps":[]}),
        json!({"servings":1,"protein":-1,"ingredients":[],"recipeSteps":[]}),
        json!({"servings":1,"protein":null,"ingredients":[],"recipeSteps":[]}),
        json!({"servings":1,"ingredients":[{"name":"Rice"}],"recipeSteps":[]}),
        json!({"servings":1,"ingredients":[],"recipeSteps":[" "]}),
        json!({"servings":1,"ingredients":[],"recipeSteps":[],"list":"Work"}),
    ] {
        assert!(store::save(&db, None, record("foodRecipe", data)).is_err());
    }
    for data in [
        json!({"sources":[],"breakfast":{"name":"Tea","portions":1,"eaten":true}}),
        json!({"lunch":{"name":"Salmon","portions":0,"eaten":false},"sources":[]}),
        json!({"lunch":{"name":"Salmon","portions":1,"eaten":"yes"},"sources":[]}),
        json!({"lunch":{"name":"Salmon","portions":1,"recipeId":-7,"eaten":false},"sources":[]}),
        json!({"sources":[{"name":"Shake","protein":1000}]}),
        json!({"sources":[{"name":" ","protein":20}]}),
    ] {
        let day = store::Item {
            title: "Food".into(),
            ..record("foodDay", data)
        };
        assert!(store::save(&db, None, day).is_err());
    }
}

#[test]
fn workout_days_snapshot_moves_and_protect_versioned_records() -> Result<()> {
    let db = database();
    let movement = store::save(
        &db,
        None,
        store::Item {
            title: "Floor press".into(),
            ..record("workoutMove", json!({"equipment":"dumbbell"}))
        },
    )?;
    let group = store::save(
        &db,
        None,
        store::Item {
            title: "Upper body".into(),
            ..record(
                "workoutGroup",
                json!({"moveIds":[movement.id],"weekdays":[1,4],"repeatFrom":"2026-12-14"}),
            )
        },
    )?;
    let finished = record(
        "workoutDay",
        json!({
            "groupId":group.id,
            "completed":true,
            "duration":48,
            "exercises":[
                {"moveId":movement.id,"name":movement.title,"equipment":"dumbbell",
                 "sets":[{"reps":11,"load":12.5},{"reps":10,"load":12.5}]}
            ]
        }),
    );
    let saved = store::save(&db, None, finished.clone())?;
    let renamed_move = store::Item {
        title: "Dumbbell floor press".into(),
        ..movement
    };
    store::save(&db, Some(renamed_move.id), renamed_move)?;

    assert!(store::save(&db, None, finished)
        .unwrap_err()
        .to_string()
        .starts_with("Version conflict"));
    let edited = store::Item {
        data: json!({
            "groupId":group.id,
            "completed":true,
            "duration":53,
            "exercises":saved.data["exercises"]
        }),
        ..saved.clone()
    };
    let second = store::save(&db, Some(saved.id), edited)?;
    assert!(store::save(&db, Some(saved.id), saved).is_err());
    assert_eq!(second.data["duration"], 53);
    assert_eq!(second.data["exercises"][0]["name"], "Floor press");

    let rest = store::Item {
        date: "2026-12-15".into(),
        title: "Rest".into(),
        ..record(
            "workoutDay",
            json!({"rest":true,"completed":false,"exercises":[]}),
        )
    };
    let rest = store::save(&db, None, rest)?;
    assert_eq!(rest.data["rest"], true);
    assert_eq!(store::items(&db, Some("workoutDay"))?.len(), 2);
    Ok(())
}

#[test]
fn workout_rejects_invalid_equipment_schedules_and_sets() {
    let db = database();
    for data in [
        json!({"equipment":"barbell"}),
        json!({"equipment":"bodyweight","minutes":30}),
    ] {
        assert!(store::save(&db, None, record("workoutMove", data)).is_err());
    }
    for data in [
        json!({"moveIds":[],"weekdays":[1,4],"repeatFrom":"2026-12-14"}),
        json!({"moveIds":[1,1],"weekdays":[1,4],"repeatFrom":"2026-12-14"}),
        json!({"moveIds":[1],"weekdays":[1,1],"repeatFrom":"2026-12-14"}),
        json!({"moveIds":[1],"weekdays":[7],"repeatFrom":"2026-12-14"}),
        json!({"moveIds":[1],"weekdays":[],"repeatFrom":"2026-02-30"}),
    ] {
        assert!(store::save(&db, None, record("workoutGroup", data)).is_err());
    }
    let day = |equipment: &str, sets: Value| {
        json!({
            "completed": true,
            "exercises": [{"moveId":1,"name":"Curl","equipment":equipment,"sets":sets}]
        })
    };
    for data in [
        day("dumbbell", json!([{"reps":12,"load":-1}])),
        day("dumbbell", json!([{"reps":12}])),
        day("bodyweight", json!([{"reps":12,"load":0}])),
        day("band", json!([{"reps":12,"band":"Unknown"}])),
        day("band", json!([{"reps":0,"band":"Light"}])),
        day("band", json!([{"reps":12,"band":"Light","extra":"x"}])),
        day("bodyweight", json!([])),
        json!({"rest":true,"completed":false,"exercises":[],"duration":20}),
        json!({"completed":false,"exercises":[]}),
    ] {
        assert!(store::save(&db, None, record("workoutDay", data)).is_err());
    }
    for (i, data) in [
        day("band", json!([{"reps":12,"band":"Medium"}])),
        day("bodyweight", json!([{"reps":12}])),
    ]
    .into_iter()
    .enumerate()
    {
        assert!(store::save(
            &db,
            None,
            store::Item {
                date: format!("2026-12-1{i}"),
                ..record("workoutDay", data)
            },
        )
        .is_ok());
    }
}

#[test]
fn workout_groups_reject_overlapping_weekdays_on_create_and_update() -> Result<()> {
    let db = store::open(std::path::Path::new(":memory:"))?;
    let group = |day| {
        record(
            "workoutGroup",
            json!({"moveIds":[1],"weekdays":[day],"repeatFrom":"2026-12-14"}),
        )
    };
    let monday = store::save(&db, None, group(1))?;
    assert!(store::save(&db, None, group(1)).is_err());
    let wednesday = store::save(&db, None, group(3))?;
    assert!(store::save(
        &db,
        Some(wednesday.id),
        store::Item {
            version: wednesday.version,
            ..group(1)
        }
    )
    .is_err());
    assert!(store::save(&db, Some(monday.id), monday).is_ok());
    Ok(())
}

#[test]
fn undo_refuses_a_workout_weekday_that_was_given_away() -> Result<()> {
    let mut db = database();
    let group = || {
        record(
            "workoutGroup",
            json!({"moveIds":[1],"weekdays":[1],"repeatFrom":"2026-12-14"}),
        )
    };
    let first = store::save(&db, None, group())?;
    store::remove(&mut db, first.id, first.version)?;
    let second = store::save(&db, None, group())?;
    let error = store::restore(&mut db, first.id, first.version).unwrap_err();
    assert!(error.to_string().contains("already assigned"), "{error}");
    assert_eq!(store::items(&db, None)?.len(), 1);
    store::remove(&mut db, second.id, second.version)?;
    store::restore(&mut db, first.id, first.version)?;
    assert_eq!(store::items(&db, None)?[0].id, first.id);
    Ok(())
}

#[test]
fn undo_explains_a_day_record_that_was_created_again() -> Result<()> {
    let mut db = database();
    let day = || {
        record(
            "workoutDay",
            json!({"rest":true,"completed":false,"exercises":[]}),
        )
    };
    let first = store::save(&db, None, day())?;
    store::remove(&mut db, first.id, first.version)?;
    store::save(&db, None, day())?;
    let error = store::restore(&mut db, first.id, first.version).unwrap_err();
    assert!(error.to_string().starts_with("Version conflict"), "{error}");
    Ok(())
}

#[test]
fn summary_counts_automatic_habits_from_the_day_activity() -> Result<()> {
    let db = database();
    store::seed_automatic_habits(&db, "2026-12-14")?;
    let done = |date: &str| store::summary(&db, date).unwrap()["habitsDone"].clone();
    assert_eq!(done("2026-12-14"), 0);
    store::save(&db, None, record("journal", json!({"body":"Entry"})))?;
    assert_eq!(done("2026-12-14"), 1);
    store::save(
        &db,
        None,
        record("expense", json!({"amount":1200,"category":"Other"})),
    )?;
    assert_eq!(done("2026-12-14"), 2);
    let lunch = |name: &str| json!({"lunch":{"name":name,"portions":1,"eaten":true},"sources":[]});
    let mut food = record("foodDay", lunch("Eating out"));
    food.title = "Food".into();
    let mut food = store::save(&db, None, food)?;
    assert_eq!(done("2026-12-14"), 2);
    food.data = lunch("Soup");
    store::save(&db, Some(food.id), food)?;
    assert_eq!(done("2026-12-14"), 3);
    let mut journal = store::items(&db, Some("habit"))?
        .into_iter()
        .find(|x| x.data["automation"] == "journal")
        .unwrap();
    journal.data["automaticExcluded"] = json!(["2026-12-14"]);
    store::save(&db, Some(journal.id), journal)?;
    assert_eq!(done("2026-12-14"), 2);
    assert_eq!(done("2026-12-15"), 0);
    assert_eq!(store::summary(&db, "2026-12-14")?["habits"], 4);
    Ok(())
}

#[tokio::test]
async fn automatic_habits_are_seeded_once_and_support_delete_and_undo() -> Result<()> {
    let db = database();
    let day = |date: &str, name: &str, at_home: Option<bool>| {
        let mut meal = json!({"name":name,"portions":1,"eaten":true});
        if let Some(value) = at_home {
            meal["atHome"] = value.into();
        }
        store::Item {
            date: date.into(),
            title: "Food".into(),
            ..record("foodDay", json!({"lunch":meal,"sources":[]}))
        }
    };
    for item in [
        store::Item {
            date: "2026-01-01".into(),
            ..record("journal", json!({"body":"First entry"}))
        },
        day("2026-01-02", "Eating out", None),
        day("2026-01-03", "Restaurant lunch", Some(false)),
        day("2026-01-04", "Soup", Some(true)),
    ] {
        store::save(&db, None, item)?;
    }
    store::seed_automatic_habits(&db, "2026-12-19")?;
    let mut db = db;
    let first = store::items(&db, Some("habit"))?.remove(0);
    store::remove(&mut db, first.id, first.version)?;
    store::seed_automatic_habits(&db, "2026-12-19")?;
    assert_eq!(store::items(&db, Some("habit"))?.len(), 3);
    store::restore(&mut db, first.id, first.version)?;
    let app = server::router(db, false, None);
    let list = |app: &Router| {
        let app = app.clone();
        async move {
            let (status, body) = request(&app, "GET", "/api/items", "", "").await;
            assert_eq!(status, StatusCode::OK);
            serde_json::from_slice::<Vec<store::Item>>(&body)
                .unwrap()
                .into_iter()
                .filter(|item| item.kind == "habit")
                .collect::<Vec<_>>()
        }
    };
    let seeded = list(&app).await;
    assert_eq!(seeded.len(), 4);
    let journal = seeded
        .iter()
        .find(|x| x.data["automation"] == "journal")
        .unwrap();
    let food = seeded
        .iter()
        .find(|x| x.data["automation"] == "homeFood")
        .unwrap();
    assert_eq!(journal.date, "2026-01-01");
    assert_eq!(food.date, "2026-01-04");
    assert_eq!(food.data["days"], json!([]));
    assert_eq!(list(&app).await[0].id, seeded[0].id);
    assert_eq!(list(&app).await.len(), 4);

    let remove = format!("/api/items/{}?version={}", food.id, food.version);
    assert_eq!(
        request(&app, "DELETE", &remove, "", "").await.0,
        StatusCode::OK
    );
    assert_eq!(list(&app).await.len(), 3);
    let restore = format!("/api/items/{}/restore?version={}", food.id, food.version);
    assert_eq!(
        request(&app, "POST", &restore, "", "").await.0,
        StatusCode::OK
    );
    let restored = list(&app)
        .await
        .into_iter()
        .find(|row| row.id == food.id)
        .unwrap();
    assert_eq!(restored.version, food.version + 1);
    assert_eq!(restored.data["automation"], "homeFood");
    Ok(())
}

#[test]
fn automatic_habit_metadata_validates_exclusions_and_protects_identity() -> Result<()> {
    let db = database();
    let habit = store::save(
        &db,
        None,
        record("habit", json!({"days":[],"automation":"journal"})),
    )?;
    let edit = |data| store::Item {
        data,
        ..habit.clone()
    };
    let long: Vec<String> = (0..3661)
        .map(|n| {
            let (y, m) = (2000 + n / 372, n % 372 / 31 + 1);
            format!("{y}-{m:02}-{:02}", n % 31 + 1)
        })
        .collect();
    for (data, message) in [
        (json!({"days":[]}), "cannot change"),
        (json!({"days":[],"automation":"workout"}), "cannot change"),
        (
            json!({"days":[],"automation":"journal","automaticDates":["2026-01-02"]}),
            "derived from workspace activity",
        ),
        (
            json!({"days":[],"automation":"journal","automaticExcluded":["2026-02-30"]}),
            "exclusion dates",
        ),
        (
            json!({"days":[],"automation":"journal","automaticExcluded":["2026-01-02","2026-01-02"]}),
            "exclusion dates",
        ),
        (
            json!({"days":[],"automation":"journal","automaticExcluded":long}),
            "exclusion dates",
        ),
    ] {
        let error = store::save(&db, Some(habit.id), edit(data)).unwrap_err();
        assert!(error.to_string().contains(message), "{error}");
    }
    let error = store::save(
        &db,
        None,
        record("habit", json!({"days":[],"automation":"journal"})),
    )
    .unwrap_err();
    assert!(error.to_string().contains("UNIQUE"), "{error}");
    let error = store::save(
        &db,
        None,
        record(
            "habit",
            json!({"days":[],"automaticExcluded":["2026-01-02"]}),
        ),
    )
    .unwrap_err();
    assert!(error.to_string().contains("exclusion dates"), "{error}");
    let saved = store::save(
        &db,
        Some(habit.id),
        edit(json!({"days":[],"automation":"journal","automaticExcluded":["2026-01-02"]})),
    )?;
    assert_eq!(saved.data["automaticExcluded"], json!(["2026-01-02"]));
    Ok(())
}

#[test]
fn journal_tags_preserve_names_and_support_older_entries() -> Result<()> {
    let db = database();
    let tags = json!(["Weekend trip", "Café", "感謝"]);
    let saved = store::save(
        &db,
        None,
        record("journal", json!({"body":"A good day","tags":tags})),
    )?;
    assert_eq!(saved.data["tags"], tags);
    let updated = store::save(
        &db,
        Some(saved.id),
        store::Item {
            data: json!({"body":"Keep this","tags":["Travel"]}),
            ..saved
        },
    )?;
    assert_eq!(updated.data["tags"], json!(["Travel"]));

    let older = store::save(
        &db,
        None,
        store::Item {
            date: "2026-12-12".into(),
            ..record("journal", json!({"body":"Older entry"}))
        },
    )?;
    let older = store::save(&db, Some(older.id), older)?;
    assert!(older.data.get("tags").is_none());
    Ok(())
}

#[test]
fn journal_tags_reject_invalid_values_and_other_item_kinds() {
    let db = database();
    for tags in [
        json!(null),
        json!("Good"),
        json!([4]),
        json!([""]),
        json!([" Weekend"]),
        json!(["Weekend "]),
        json!(["Break\nline"]),
        json!(["Café", "CAFÉ"]),
        json!(["感".repeat(33)]),
        json!((1..=13).map(|n| format!("Tag {n}")).collect::<Vec<_>>()),
    ] {
        assert!(store::save(&db, None, record("journal", json!({"body":"","tags":tags}))).is_err());
    }
    let allowed = format!("{}{}", "感".repeat(31), "🙂");
    assert!(store::save(
        &db,
        None,
        record("journal", json!({"body":"","tags":[allowed]}))
    )
    .is_ok());
    assert!(store::save(
        &db,
        None,
        record("note", json!({"body":"","tags":["Weekend"]}))
    )
    .is_err());
}

#[test]
fn food_day_index_is_created_on_a_database_already_at_the_current_version() {
    let path = temp_database_path("foodindex");
    let db = store::open(&path).unwrap();
    db.execute("DROP INDEX food_day_date", []).unwrap();
    assert_eq!(user_version(&db), 3);
    drop(db);
    let db = store::open(&path).unwrap();
    let day = || store::Item {
        title: "Food".into(),
        ..record("foodDay", json!({"sources":[]}))
    };
    store::save(&db, None, day()).unwrap();
    let error = store::save(&db, None, day()).unwrap_err();
    assert!(error.to_string().contains("already exists"), "{error}");
    drop(db);
    remove_database(&path);
}

#[test]
fn legacy_habits_survive_seeding_and_resave() -> Result<()> {
    let db = database();
    let legacy = store::save(
        &db,
        None,
        record(
            "habit",
            json!({"days":["2026-12-14"],"frequency":"weekly","weekdays":[1,3],"goal":2,"progress":{"2026-12-15":1}}),
        ),
    )?;
    store::seed_automatic_habits(&db, "2026-12-19")?;
    let intervals = store::save(
        &db,
        None,
        record(
            "habit",
            json!({"days":[],"frequency":"interval","interval":3}),
        ),
    )?;
    let again = store::save(&db, Some(legacy.id), legacy.clone())?;
    assert_eq!(again.version, legacy.version + 1);
    store::save(&db, Some(intervals.id), intervals)?;
    let habits = store::items(&db, Some("habit"))?;
    assert_eq!(habits.len(), 6);
    assert_eq!(
        habits
            .iter()
            .filter(|h| h.data.get("automation").is_some())
            .count(),
        4
    );
    Ok(())
}

#[test]
fn deleting_a_seeded_habit_allows_the_same_source_again() -> Result<()> {
    let mut db = database();
    store::seed_automatic_habits(&db, "2026-12-19")?;
    let journal = store::items(&db, Some("habit"))?
        .into_iter()
        .find(|h| h.data["automation"] == "journal")
        .unwrap();
    store::remove(&mut db, journal.id, journal.version)?;
    let fresh = store::save(
        &db,
        None,
        record("habit", json!({"days":[],"automation":"journal"})),
    )?;
    assert_ne!(fresh.id, journal.id);
    assert!(store::restore(&mut db, journal.id, journal.version).is_err());
    Ok(())
}

#[test]
fn the_chosen_time_zone_sets_the_server_day_and_time() -> Result<()> {
    let db = database();
    let mut settings = store::save(
        &db,
        None,
        record(
            "settings",
            json!({"reminder":"","timeZone":"Pacific/Kiritimati"}),
        ),
    )?;
    let ahead = store::now(&db)?;
    let task = store::save(&db, None, store::Item::task("Read", "", "Work"))?;
    store::done(&db, task.id)?;
    let done = store::items(&db, Some("task"))?.remove(0);
    assert_eq!(done.data["completedOn"], json!(ahead[..10]));
    settings.data["timeZone"] = "Pacific/Pago_Pago".into();
    let mut settings = store::save(&db, Some(settings.id), settings)?;
    assert!(store::now(&db)?[..10] < ahead[..10]);
    settings.data["timeZone"] = "Mars/Base".into();
    assert!(store::save(&db, Some(settings.id), settings.clone()).is_err());
    settings.data["timeZone"] = "".into();
    store::save(&db, Some(settings.id), settings)?;
    Ok(())
}
