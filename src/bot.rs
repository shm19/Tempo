use crate::{store, today};
use anyhow::{anyhow, ensure, Result};
use chrono::Local;
use rusqlite::{Connection, OptionalExtension};
use serde_json::{json, Value};
use std::{env, thread, time::Duration};

pub struct Bot {
    token: String,
    chat: i64,
}

fn get(db: &Connection, key: &str) -> Result<Option<String>> {
    Ok(db
        .query_row("SELECT value FROM bot WHERE key=?", [key], |r| r.get(0))
        .optional()?)
}

fn set(db: &Connection, key: &str, value: &str) -> Result<()> {
    db.execute("INSERT OR REPLACE INTO bot VALUES (?,?)", [key, value])?;
    Ok(())
}

fn handle(db: &Connection, text: &str) -> Result<String> {
    let (command, arg) = text
        .trim()
        .split_once(char::is_whitespace)
        .unwrap_or((text.trim(), ""));
    let arg = arg.trim();
    match command {
        "/add" if !arg.is_empty() => {
            let item = store::save_in(db, None, store::new_task(db, arg, &today(), None, None)?)?;
            Ok(format!(
                "Added #{} to {}",
                item.id,
                item.data["list"].as_str().unwrap_or("Inbox")
            ))
        }
        "/list" => {
            let mut tasks = String::new();
            for item in store::items(db, Some("task"))? {
                if item.data["done"] == true || (!arg.is_empty() && item.data["list"] != arg) {
                    continue;
                }
                let line = format!(
                    "#{} · {} · {} · {}\n",
                    item.id,
                    if item.date.is_empty() {
                        "No date"
                    } else {
                        &item.date
                    },
                    item.data["list"].as_str().unwrap_or_default(),
                    item.title
                );
                if tasks.len() + line.len() > 3800 {
                    tasks.extend(line.chars().take(90));
                    tasks.push_str("… Open Tempo for more.");
                    break;
                }
                tasks.push_str(&line);
            }
            Ok(if tasks.is_empty() {
                "No open tasks.".into()
            } else {
                tasks
            })
        }
        "/done" => {
            if let Ok(id) = arg.trim_start_matches('#').parse::<i64>() {
                if db
                    .prepare("SELECT 1 FROM items WHERE id=? AND kind='task'")?
                    .exists([id])?
                {
                    store::done(db, id)?;
                    return Ok(format!("Completed #{id}"));
                }
            }
            Ok("Use /done followed by an existing task ID.".into())
        }
        _ => Ok("Tempo\n/add task title\n/list [list name]\n/done task_id".into()),
    }
}

fn due_tasks(db: &Connection, now: &str) -> Result<Vec<(String, String, String)>> {
    let mut reminders = Vec::new();
    for item in store::items(db, Some("task"))? {
        if item.data["done"] == true {
            continue;
        }
        let Some(when) = item.data["reminder"].as_str() else {
            continue;
        };
        if when.is_empty() || when > now {
            continue;
        }
        let key = format!("task-{}", item.id);
        if get(db, &key)?.as_deref() != Some(when) {
            let title: String = item.title.chars().take(900).collect();
            reminders.push((key, when.into(), format!("Reminder #{} · {title}", item.id)))
        }
    }
    Ok(reminders)
}

impl Bot {
    pub fn config() -> Result<Option<Self>> {
        let set = |name| env::var(name).ok().filter(|v| !v.is_empty());
        match (set("TELEGRAM_BOT_TOKEN"), set("TELEGRAM_CHAT_ID")) {
            (None, None) => Ok(None),
            (Some(token), Some(chat)) => {
                let chat = chat.parse()?;
                ensure!(
                    chat > 0
                        && token.contains(':')
                        && token
                            .bytes()
                            .all(|b| b.is_ascii_alphanumeric() || b"_-:".contains(&b)),
                    "Use a valid bot token and a private chat ID"
                );
                Ok(Some(Self { token, chat }))
            }
            _ => Err(anyhow!(
                "Provide both TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID"
            )),
        }
    }

    fn request(&self, method: &str, body: Value) -> Result<Value> {
        let result: Value = ureq::post(format!(
            "https://api.telegram.org/bot{}/{method}",
            self.token
        ))
        .config()
        .timeout_global(Some(Duration::from_secs(40)))
        .max_redirects(0)
        .build()
        .send_json(&body)
        .map_err(|_| anyhow!("Telegram unavailable"))?
        .body_mut()
        .read_json()?;
        ensure!(result["ok"] == true, "Telegram request failed");
        Ok(result["result"].clone())
    }

    fn consume(&self, db: &mut Connection, update: &Value) -> Result<Option<String>> {
        let id = update["update_id"]
            .as_i64()
            .ok_or_else(|| anyhow!("Missing update ID"))?;
        let tx = store::immediate(db)?;
        if id < get(&tx, "offset")?.unwrap_or_default().parse().unwrap_or(0) {
            return Ok(None);
        }
        let msg = &update["message"];
        let mut reply = None;
        if msg["chat"]["id"] == self.chat
            && msg["from"]["id"] == self.chat
            && msg["chat"]["type"] == "private"
        {
            if let Some(text) = msg["text"].as_str() {
                reply = Some(if text.len() > 8192 {
                    "Message too long".into()
                } else {
                    handle(&tx, text)?
                });
            }
        }
        set(&tx, "offset", &(id + 1).to_string())?;
        tx.commit()?;
        Ok(reply)
    }

    fn send(&self, text: &str) -> Result<()> {
        self.request("sendMessage", json!({"chat_id":self.chat,"text":text}))?;
        Ok(())
    }

    fn poll(&self, db: &mut Connection) -> Result<()> {
        let offset = get(db, "offset")?
            .unwrap_or_default()
            .parse::<i64>()
            .unwrap_or(0);
        let updates = self.request(
            "getUpdates",
            json!({"offset":offset,"timeout":20,"allowed_updates":["message"]}),
        )?;
        for update in updates
            .as_array()
            .ok_or_else(|| anyhow!("Missing updates"))?
        {
            if let Some(text) = self.consume(db, update)? {
                self.send(&text)?;
            }
        }
        let now = Local::now().format("%Y-%m-%dT%H:%M").to_string();
        for (key, when, msg) in due_tasks(db, &now)? {
            self.send(&msg)?;
            set(db, &key, &when)?;
        }
        let day = today();
        if get(db, "reminded")?.as_deref() != Some(&day) {
            let settings = store::items(db, Some("settings"))?;
            let time = settings
                .first()
                .and_then(|i| i.data["reminder"].as_str())
                .unwrap_or("22:00");
            if !time.is_empty()
                && Local::now().format("%H:%M").to_string().as_str() >= time
                && !db
                    .prepare("SELECT 1 FROM items WHERE kind='journal' AND date=?")?
                    .exists([&day])?
            {
                self.send("How did today feel? Open Tempo to record your mood and journal.")?;
                set(db, "reminded", &day)?;
            }
        }
        Ok(())
    }

    pub fn run(&self, mut db: Connection) {
        loop {
            if self.poll(&mut db).is_err() {
                eprintln!(
                    "Telegram polling failed. Check credentials, connectivity and other pollers."
                );
                thread::sleep(Duration::from_secs(20))
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn private_conversation_with_timed_reminder() -> Result<()> {
        let mut db = store::open(":memory:".as_ref())?;
        let bot = Bot {
            token: String::new(),
            chat: 1,
        };
        let message = |id, text: &str| json!({"update_id":id,"message":{"chat":{"id":1,"type":"private"},"from":{"id":1},"text":text}});
        assert_eq!(
            bot.consume(&mut db, &message(1, "/add Stretch"))?
                .as_deref(),
            Some("Added #1 to Inbox")
        );
        let mut task = store::items(&db, Some("task"))?.remove(0);
        task.data["reminder"] = "2026-12-16T12:30".into();
        store::save(&db, Some(task.id), task)?;
        assert!(bot
            .consume(&mut db, &message(2, "/list Inbox"))?
            .unwrap()
            .contains("Stretch"));
        assert!(due_tasks(&db, "2026-12-16T12:29")?.is_empty());
        let batch = due_tasks(&db, "2026-12-16T12:30")?;
        assert_eq!(batch.len(), 1);
        assert_eq!(batch[0].2, "Reminder #1 · Stretch");
        set(&db, &batch[0].0, &batch[0].1)?;
        assert!(due_tasks(&db, "2026-12-16T12:31")?.is_empty());
        assert_eq!(
            bot.consume(&mut db, &message(3, "/done #1"))?.as_deref(),
            Some("Completed #1")
        );
        assert_eq!(
            bot.consume(&mut db, &message(4, "/list"))?.as_deref(),
            Some("No open tasks.")
        );
        Ok(())
    }
    #[test]
    fn due_once_until_rescheduled() -> Result<()> {
        let db = store::open(":memory:".as_ref())?;
        let mut task = store::Item::task("Focus", "2026-03-05", "Work");
        task.data["reminder"] = "2026-03-05T10:30".into();
        let mut saved = store::save(&db, None, task)?;
        assert!(due_tasks(&db, "2026-03-05T10:29")?.is_empty());
        let batch = due_tasks(&db, "2026-03-05T10:30")?;
        assert_eq!(batch.len(), 1);
        set(&db, &batch[0].0, &batch[0].1)?;
        assert!(due_tasks(&db, "2026-03-05T10:31")?.is_empty());
        saved.data["reminder"] = "2026-03-05T10:32".into();
        store::save(&db, Some(saved.id), saved)?;
        assert_eq!(due_tasks(&db, "2026-03-05T10:32")?.len(), 1);
        store::done(&db, 1)?;
        assert!(due_tasks(&db, "2026-03-05T10:33")?.is_empty());
        Ok(())
    }

    #[test]
    fn capture_uses_preferences() -> Result<()> {
        let db = store::open(":memory:".as_ref())?;
        let prefs = serde_json::from_value(
            json!({"kind":"settings","date":today(),"title":"Preferences","data":{"reminder":"","defaultDate":"none","defaultList":"Career","defaultPriority":3}}),
        )?;
        store::save(&db, None, prefs)?;
        assert!(handle(&db, "/add Read")?.ends_with("to Career"));
        let task = store::items(&db, Some("task"))?.pop().unwrap();
        assert_eq!(task.data["priority"], 3);
        assert!(task.date.is_empty());
        Ok(())
    }
    #[test]
    fn private_and_idempotent() -> Result<()> {
        let bot = Bot {
            token: "".into(),
            chat: 1,
        };
        let mut db = store::open(":memory:".as_ref())?;
        let update = |id, chat, text: &str| json!({"update_id":id,"message":{"chat":{"id":chat,"type":"private"},"from":{"id":chat},"text":text}});
        assert!(bot.consume(&mut db, &update(1, 2, "/add no"))?.is_none());
        let add = update(2, 1, "/add read");
        assert!(bot.consume(&mut db, &add)?.unwrap().contains("#1"));
        assert!(bot.consume(&mut db, &add)?.is_none());
        assert_eq!(store::items(&db, None)?.len(), 1);
        assert!(bot
            .consume(&mut db, &update(3, 1, "/list Inbox"))?
            .unwrap()
            .contains("read"));
        bot.consume(&mut db, &update(4, 1, "/done #1"))?;
        assert_eq!(handle(&db, "/list")?, "No open tasks.");
        Ok(())
    }
}
