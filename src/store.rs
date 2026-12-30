use anyhow::{anyhow, bail, ensure, Result};
use chrono::{Local, NaiveDate, NaiveTime, Utc};
use chrono_tz::Tz;
use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{collections::HashSet, path::Path, time::Duration};

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Item {
    #[serde(default)]
    pub id: i64,
    #[serde(default)]
    pub version: i64,
    pub kind: String,
    pub date: String,
    pub title: String,
    pub data: Value,
}

pub fn date_ok(day: &str) -> bool {
    day.len() == 10
        && NaiveDate::parse_from_str(day, "%Y-%m-%d").is_ok_and(|d| d.to_string() == day)
}

fn time_ok(time: &str) -> bool {
    time.len() == 5
        && NaiveTime::parse_from_str(time, "%H:%M")
            .is_ok_and(|t| t.format("%H:%M").to_string() == time)
}

fn nonempty(v: &Value) -> bool {
    v.as_str().is_some_and(|s| !s.trim().is_empty())
}

fn category_name(v: &Value) -> bool {
    v.as_str()
        .is_some_and(|name| !name.trim().is_empty() && name.chars().count() <= 80)
}

fn fields_only(value: &Value, allowed: &[&str]) -> bool {
    value
        .as_object()
        .is_some_and(|object| object.keys().all(|key| allowed.contains(&key.as_str())))
}

fn bounded_text(value: &Value, max: usize) -> bool {
    value
        .as_str()
        .is_some_and(|text| !text.trim().is_empty() && text.chars().count() <= max)
}

fn protein_ok(value: &Value, max: f64) -> bool {
    value
        .as_f64()
        .is_some_and(|grams| (0.0..=max).contains(&grams))
}

fn food_rows(value: &Value, row_ok: impl Fn(&Value) -> bool) -> bool {
    value
        .as_array()
        .is_some_and(|rows| rows.len() <= 100 && rows.iter().all(row_ok))
}

fn validate_food_recipe(title: &str, data: &Value) -> Result<()> {
    ensure!(
        fields_only(data, &["servings", "protein", "ingredients", "recipeSteps"]),
        "Unknown recipe field"
    );
    ensure!(
        title.chars().count() <= 120,
        "Use at most 120 characters for the recipe name"
    );
    ensure!(
        data["servings"]
            .as_u64()
            .is_some_and(|n| (1..=99).contains(&n)),
        "Use 1 to 99 servings"
    );
    ensure!(
        data.get("protein").is_none_or(|v| protein_ok(v, 999.0)),
        "Use 0 to 999 grams of protein per serving"
    );
    ensure!(
        food_rows(&data["ingredients"], |row| {
            fields_only(row, &["name", "amount"])
                && bounded_text(&row["name"], 120)
                && bounded_text(&row["amount"], 80)
        }),
        "Provide up to 100 ingredient names and amounts"
    );
    ensure!(
        food_rows(&data["recipeSteps"], |step| bounded_text(step, 4000)),
        "Provide up to 100 nonempty cooking steps of at most 4000 characters each"
    );
    Ok(())
}

fn food_meal_ok(meal: &Value) -> bool {
    fields_only(
        meal,
        &["recipeId", "name", "portions", "protein", "eaten", "atHome"],
    ) && bounded_text(&meal["name"], 120)
        && meal
            .get("recipeId")
            .is_none_or(|id| id.as_i64().is_some_and(|n| n > 0))
        && meal["portions"]
            .as_f64()
            .is_some_and(|n| n > 0.0 && n <= 20.0)
        && meal.get("protein").is_none_or(|v| protein_ok(v, 9_999.0))
        && meal["eaten"].is_boolean()
        && meal.get("atHome").is_none_or(Value::is_boolean)
}

fn validate_food_day(title: &str, data: &Value) -> Result<()> {
    ensure!(title == "Food", "Use Food as the daily record title");
    ensure!(
        fields_only(data, &["lunch", "dinner", "sources"]),
        "Unknown daily food field"
    );
    ensure!(
        ["lunch", "dinner"]
            .iter()
            .all(|key| data.get(key).is_none_or(food_meal_ok)),
        "Provide a valid lunch or dinner"
    );
    ensure!(
        food_rows(&data["sources"], |row| {
            fields_only(row, &["name", "protein"])
                && bounded_text(&row["name"], 120)
                && protein_ok(&row["protein"], 999.0)
        }),
        "Provide up to 100 protein sources with names and 0 to 999 grams of protein each"
    );
    Ok(())
}

fn equipment_ok(value: &Value) -> bool {
    matches!(value.as_str(), Some("dumbbell" | "bodyweight" | "band"))
}

fn positive_id(value: &Value) -> Option<i64> {
    value.as_i64().filter(|id| *id > 0)
}

fn distinct_numbers<I: Iterator<Item = Option<i64>>>(values: I) -> bool {
    let mut seen = std::collections::HashSet::new();
    values
        .into_iter()
        .all(|value| value.is_some_and(|n| seen.insert(n)))
}

fn validate_workout_group(data: &Value) -> Result<()> {
    ensure!(
        fields_only(data, &["moveIds", "weekdays", "repeatFrom"]),
        "Unknown workout group field"
    );
    ensure!(
        data["moveIds"].as_array().is_some_and(|moves| {
            (1..=30).contains(&moves.len()) && distinct_numbers(moves.iter().map(positive_id))
        }),
        "Choose 1 to 30 distinct moves"
    );
    ensure!(
        data["weekdays"].as_array().is_some_and(|days| {
            distinct_numbers(
                days.iter()
                    .map(|day| day.as_i64().filter(|n| (0..=6).contains(n))),
            )
        }),
        "Choose distinct weekdays from 0 to 6"
    );
    ensure!(
        data["repeatFrom"].as_str().is_some_and(date_ok),
        "Use a valid start date for the workout group"
    );
    Ok(())
}

fn workout_set_ok(set: &Value, equipment: &Value) -> bool {
    fields_only(set, &["reps", "load", "band"])
        && set["reps"].as_u64().is_some_and(|n| (1..=150).contains(&n))
        && match equipment.as_str() {
            Some("dumbbell") => {
                set["load"]
                    .as_f64()
                    .is_some_and(|n| (0.0..=150.0).contains(&n))
                    && set.get("band").is_none()
            }
            Some("band") => {
                matches!(set["band"].as_str(), Some("Light" | "Medium" | "Heavy"))
                    && set.get("load").is_none()
            }
            Some("bodyweight") => set.get("load").is_none() && set.get("band").is_none(),
            _ => false,
        }
}

fn workout_exercise_ok(exercise: &Value) -> bool {
    fields_only(exercise, &["moveId", "name", "equipment", "sets"])
        && bounded_text(&exercise["name"], 120)
        && equipment_ok(&exercise["equipment"])
        && exercise["sets"].as_array().is_some_and(|sets| {
            sets.len() <= 100
                && sets
                    .iter()
                    .all(|set| workout_set_ok(set, &exercise["equipment"]))
        })
}

fn validate_workout_day(data: &Value) -> Result<()> {
    ensure!(
        fields_only(
            data,
            &["groupId", "rest", "completed", "duration", "exercises"]
        ),
        "Unknown workout day field"
    );
    let completed = data["completed"]
        .as_bool()
        .ok_or_else(|| anyhow!("Provide workout completion status"))?;
    let exercises = data["exercises"]
        .as_array()
        .ok_or_else(|| anyhow!("Provide workout exercises"))?;
    if let Some(rest) = data.get("rest") {
        ensure!(
            rest == true
                && !completed
                && exercises.is_empty()
                && data.get("groupId").is_none()
                && data.get("duration").is_none(),
            "A rest day has no workout, groups, or duration"
        );
        return Ok(());
    }
    ensure!(
        data.get("groupId")
            .is_none_or(|id| positive_id(id).is_some()),
        "Choose a valid workout group"
    );
    ensure!(
        (1..=30).contains(&exercises.len())
            && distinct_numbers(exercises.iter().map(|row| positive_id(&row["moveId"])))
            && exercises.iter().all(workout_exercise_ok),
        "Provide 1 to 30 distinct exercises with valid sets"
    );
    ensure!(
        !completed
            || exercises.iter().any(|exercise| {
                exercise["sets"]
                    .as_array()
                    .is_some_and(|sets| !sets.is_empty())
            }),
        "Log at least one set before completing a workout"
    );
    ensure!(
        data.get("duration")
            .is_none_or(|v| v.as_u64().is_some_and(|n| (1..=600).contains(&n))),
        "Use 1 to 600 whole minutes for workout duration"
    );
    Ok(())
}

fn validate_expense(title: &str, d: &Value) -> Result<()> {
    ensure!(
        d.as_object()
            .is_some_and(|fields| fields.keys().all(|key| matches!(
                key.as_str(),
                "amount" | "category" | "note" | "media" | "qty"
            ))),
        "Unknown expense field"
    );
    ensure!(
        title.chars().count() <= 120,
        "Enter a description of at most 120 characters"
    );
    ensure!(
        d["amount"]
            .as_u64()
            .is_some_and(|n| (1..=90_000_000_000).contains(&n)),
        "Enter an amount in whole cents above zero"
    );
    ensure!(
        d.get("qty")
            .is_none_or(|n| n.as_u64().is_some_and(|n| (1..=999).contains(&n))),
        "Enter a whole number of items from 1 to 999"
    );
    ensure!(
        category_name(&d["category"]),
        "Enter a category of at most 80 characters"
    );
    ensure!(
        d.get("note").is_none_or(Value::is_string),
        "Note must be text"
    );
    Ok(())
}

fn validate_expense_categories(v: &Value) -> Result<()> {
    ensure!(
        v.as_array().is_some_and(|a| a.len() <= 100
            && a.iter()
                .all(|c| c
                    .as_object()
                    .is_some_and(|fields| fields.keys().all(|key| matches!(
                        key.as_str(),
                        "name" | "icon" | "limit" | "warnAt" | "keywords"
                    )) && category_name(&c["name"])
                        && c.get("icon").is_none_or(|icon| icon
                            .as_str()
                            .is_some_and(|s| s.chars().count() <= 16))
                        && c.get("limit").is_none_or(|n| n
                            .as_u64()
                            .is_some_and(|n| (1..=90_000_000_000).contains(&n)))
                        && c.get("warnAt")
                            .is_none_or(|n| n.as_u64().is_some_and(|n| (1..=100).contains(&n)))
                        && c.get("keywords")
                            .is_none_or(|words| words.as_array().is_some_and(|w| w.len()
                                <= 100
                                && w.iter().all(|k| k
                                    .as_str()
                                    .is_some_and(
                                        |k| !k.trim().is_empty() && k.chars().count() <= 40
                                    ))))))),
        "Invalid expense categories"
    );
    Ok(())
}

pub fn new_task(
    db: &Connection,
    title: &str,
    today: &str,
    date: Option<&str>,
    list: Option<&str>,
) -> Result<Item> {
    let settings = items(db, Some("settings"))?
        .pop()
        .map(|item| item.data)
        .unwrap_or_default();
    let preferred = settings["defaultList"].as_str().unwrap_or("Inbox");
    let target = if let Some(name) = list {
        name
    } else if preferred == "Inbox"
        || match settings["listOrder"].as_array() {
            Some(order) => order.iter().any(|list| list["name"] == preferred),
            None => matches!(
                preferred,
                "Work" | "Soul" | "Career" | "Hobbies" | BUYING_LIST
            ),
        }
        || settings["lists"]
            .as_array()
            .is_some_and(|names| names.iter().any(|name| name == preferred))
        || db.query_row(
            "SELECT EXISTS(SELECT 1 FROM items WHERE json_extract(data,'$.list')=?1)",
            [preferred],
            |row| row.get::<_, bool>(0),
        )?
    {
        preferred
    } else {
        "Inbox"
    };
    let scheduled = if let Some(explicit) = date {
        explicit.to_owned()
    } else {
        match settings["defaultDate"].as_str() {
            Some("none") => String::new(),
            Some(mode @ ("tomorrow" | "nextWeek")) => NaiveDate::parse_from_str(today, "%Y-%m-%d")?
                .checked_add_days(chrono::Days::new(if mode == "tomorrow" { 1 } else { 7 }))
                .ok_or_else(|| anyhow!("Date out of range"))?
                .to_string(),
            _ => today.to_owned(),
        }
    };
    let mut task = Item::task(title, &scheduled, target);
    if let Some(priority @ 1..=3) = settings["defaultPriority"].as_u64() {
        task.data["priority"] = json!(priority);
    }
    Ok(task)
}

impl Item {
    pub fn task(title: &str, day: &str, list: &str) -> Self {
        Self {
            id: 0,
            version: 0,
            kind: "task".into(),
            date: day.into(),
            title: title.trim().into(),
            data: json!({"done":false,"list":list}),
        }
    }

    fn validate(&self) -> Result<()> {
        ensure!(
            date_ok(&self.date) || (self.kind == "task" && self.date.is_empty()),
            "Use a valid YYYY-MM-DD date"
        );
        if self.kind == "task" && self.date.is_empty() {
            ensure!(
                ["time", "repeat", "reminder", "due", "lead"]
                    .iter()
                    .all(|k| self.data.get(*k).is_none_or(|v| v == "")),
                "Choose a date before scheduling a task"
            );
        }
        ensure!(
            self.title.len() <= 8192
                && (matches!(self.kind.as_str(), "journal" | "settings" | "note")
                    || !self.title.trim().is_empty()),
            "Enter a title of at most 8192 bytes"
        );
        let d = &self.data;
        ensure!(d.is_object(), "Invalid data");
        if let Some(t) = d.get("time") {
            ensure!(
                t.as_str()
                    .is_some_and(|s| time_ok(s) || (self.kind == "task" && s.is_empty())),
                "Use HH:mm for time"
            );
        }
        if let Some(m) = d.get("minutes") {
            ensure!(
                m.as_u64().is_some_and(|v| (1..=1440).contains(&v)),
                "Use 1 to 1440 whole minutes"
            );
        }
        if let Some(v) = d.get("list") {
            ensure!(nonempty(v), "Enter a list name")
        }
        if let Some(tags) = d.get("tags") {
            ensure!(self.kind == "journal", "Only journal entries can have tags");
            let mut seen = HashSet::new();
            ensure!(
                tags.as_array().is_some_and(|entries| {
                    entries.len() <= 12
                        && entries.iter().all(|tag| {
                            tag.as_str().is_some_and(|name| {
                                bounded_text(tag, 32)
                                    && name.trim() == name
                                    && !name.chars().any(char::is_control)
                                    && seen.insert(name.to_lowercase())
                            })
                        })
                }),
                "Use up to 12 unique tags of 1 to 32 characters with no surrounding spaces or control characters"
            );
        }
        if matches!(self.kind.as_str(), "task" | "habit") {
            if let Some(v) = d.get("icon") {
                ensure!(
                    v.as_str().is_some_and(|s| s.chars().count() <= 16),
                    "Invalid icon"
                );
            }
        }
        if let Some(v) = d.get("body") {
            ensure!(v.is_string(), "Invalid body")
        }
        if let Some(v) = d.get("media") {
            ensure!(
                v.as_array().is_some_and(
                    |a| a.len() <= 32 && a.iter().all(|v| v.as_i64().is_some_and(|x| x > 0))
                ),
                "Invalid attachment IDs or more than 32 attachments"
            );
        }
        if self.kind == "task" {
            if let Some(t) = d.get("due") {
                ensure!(
                    t.as_str().is_some_and(|s| s.is_empty() || date_ok(s)),
                    "Use YYYY-MM-DD for due date"
                )
            }
        }
        match self.kind.as_str() {
            "foodRecipe" => validate_food_recipe(&self.title, d)?,
            "foodDay" => validate_food_day(&self.title, d)?,
            "workoutMove" | "workoutGroup" | "workoutDay" => {
                ensure!(
                    self.title.chars().count() <= 120,
                    "Use at most 120 characters for workout names"
                );
                match self.kind.as_str() {
                    "workoutMove" => ensure!(
                        fields_only(d, &["equipment"]) && equipment_ok(&d["equipment"]),
                        "Select dumbbell, bodyweight, or band equipment"
                    ),
                    "workoutGroup" => validate_workout_group(d)?,
                    _ => validate_workout_day(d)?,
                }
            }
            "expense" => validate_expense(&self.title, d)?,
            "task" => {
                ensure!(
                    d["done"].is_boolean() && nonempty(&d["list"]),
                    "Provide task status and list"
                );
                crate::recurring::validate(d)?;
                if let Some(priority) = d.get("priority") {
                    ensure!(
                        priority.as_u64().is_some_and(|p| p <= 3),
                        "Use priority 0 to 3"
                    );
                }
                if let Some(t) = d.get("reminder") {
                    ensure!(
                        t.as_str().is_some_and(|s| s.is_empty()
                            || s.split_once('T')
                                .is_some_and(|(d, t)| date_ok(d) && time_ok(t))),
                        "Use YYYY-MM-DDTHH:mm for reminder"
                    )
                }
                if let Some(p) = d.get("pinned") {
                    ensure!(p.is_boolean(), "Invalid pin")
                }
                if let Some(steps) = d.get("steps") {
                    ensure!(
                        steps.as_array().is_some_and(|xs| xs
                            .iter()
                            .all(|x| x["title"].is_string() && x["done"].is_boolean())),
                        "Invalid checklist"
                    );
                }
            }
            "journal" => ensure!(
                d.get("mood")
                    .is_none_or(|v| v.as_u64().is_some_and(|n| (1..=5).contains(&n)))
                    && d["body"].is_string(),
                "Provide journal text and an optional mood from 1 to 5"
            ),
            "note" => ensure!(d["body"].is_string(), "Provide a note body"),
            "habit" => {
                ensure!(
                    d.get("automaticDates").is_none(),
                    "Automatic check-ins are derived from workspace activity"
                );
                let automation = d.get("automation");
                ensure!(
                    automation.is_none_or(|source| matches!(
                        source.as_str(),
                        Some("journal" | "workout" | "expenses" | "homeFood")
                    )),
                    "Invalid automatic habit source"
                );
                if let Some(exclusions) = d.get("automaticExcluded") {
                    let mut dates = HashSet::new();
                    ensure!(
                        automation.is_some()
                            && exclusions.as_array().is_some_and(|days| {
                                days.len() <= 3660
                                    && days.iter().all(|day| {
                                        day.as_str().is_some_and(|s| date_ok(s) && dates.insert(s))
                                    })
                            }),
                        "Provide unique valid exclusion dates for an automatic habit"
                    );
                }
                let goal = d
                    .get("goal")
                    .map_or(Some(1), Value::as_u64)
                    .filter(|n| (1..=99).contains(n))
                    .ok_or_else(|| anyhow!("Check-ins per day must be 1 to 99"))?;
                match d.get("frequency").map_or(Some("daily"), Value::as_str) {
                    Some("daily") => (),
                    Some("weekly") => {
                        let mut weekdays = HashSet::new();
                        ensure!(
                            d["weekdays"].as_array().is_some_and(|a| !a.is_empty()
                                && a.iter().all(|v| v
                                    .as_u64()
                                    .is_some_and(|n| n < 7 && weekdays.insert(n)))),
                            "Choose one or more unique weekdays"
                        );
                    }
                    Some("interval") => ensure!(
                        d["interval"]
                            .as_u64()
                            .is_some_and(|n| (1..=365).contains(&n)),
                        "Choose an interval from 1 to 365 days"
                    ),
                    _ => bail!("Invalid habit frequency"),
                }
                if let Some(v) = d.get("habitReminder") {
                    ensure!(
                        v.as_str().is_some_and(time_ok),
                        "Use HH:mm for habit reminders"
                    );
                }
                let mut unique = HashSet::new();
                if let Some(v) = d.get("progress") {
                    ensure!(
                        v.as_object()
                            .is_some_and(|m| m.iter().all(|(key, val)| date_ok(key)
                                && unique.insert(key.as_str())
                                && val.as_u64().is_some_and(|n| n > 0 && n < goal))),
                        "Invalid partial check-ins"
                    );
                }
                ensure!(
                    d["days"].as_array().is_some_and(|days| days
                        .iter()
                        .all(|d| d.as_str().is_some_and(|s| date_ok(s) && unique.insert(s)))),
                    "Provide unique valid habit dates"
                );
            }
            "focus" | "activity" => {
                ensure!(
                    d["minutes"].is_number() && d["time"].is_string(),
                    "Provide start time and duration"
                );
                if let Some(t) = d.get("taskId") {
                    ensure!(t.is_i64(), "Invalid task ID")
                }
            }
            "settings" => {
                if let Some(categories) = d.get("expenseCategories") {
                    validate_expense_categories(categories)?;
                }
                ensure!(
                    d.get("buyingGroups").is_none() && d.get("groupCategories").is_none(),
                    "This setting was removed; reload the app"
                );
                if let Some(days) = d.get("noSpendDays") {
                    ensure!(
                        days.as_array().is_some_and(|a| a.len() <= 4000
                            && a.iter().all(|v| v.as_str().is_some_and(date_ok))
                            && a.iter().collect::<std::collections::HashSet<_>>().len() == a.len()),
                        "Invalid no-spend days"
                    );
                }
                if let Some(time) = d.get("spendingReminder") {
                    ensure!(
                        time.as_str().is_some_and(|s| s.is_empty() || time_ok(s)),
                        "Use HH:mm or empty text for the spending reminder"
                    );
                }
                if let Some(template) = d.get("journalTemplate") {
                    ensure!(template.is_string(), "Journal template must be text");
                }
                if let Some(priority) = d.get("defaultPriority") {
                    ensure!(
                        priority.as_u64().is_some_and(|p| p <= 3),
                        "Invalid default priority"
                    );
                }
                if let Some(date) = d.get("defaultDate") {
                    ensure!(
                        matches!(
                            date.as_str(),
                            Some("none" | "today" | "tomorrow" | "nextWeek")
                        ),
                        "Invalid default date"
                    );
                }
                if let Some(list) = d.get("defaultList") {
                    ensure!(nonempty(list), "Invalid default list");
                }
                ensure!(
                    d["reminder"]
                        .as_str()
                        .is_some_and(|s| s.is_empty() || time_ok(s)),
                    "Provide reminder time or empty string"
                );
                if let Some(icons) = d.get("listIcons") {
                    ensure!(
                        icons.as_object().is_some_and(|m| m
                            .values()
                            .all(|v| v.as_str().is_some_and(|s| s.chars().count() <= 16))),
                        "Invalid list icons"
                    );
                }
                if let Some(l) = d.get("lists") {
                    ensure!(
                        l.as_array().is_some_and(|a| a.iter().all(nonempty)),
                        "Invalid lists"
                    )
                }
                if let Some(order) = d.get("listOrder") {
                    let mut names = std::collections::HashSet::new();
                    ensure!(
                        order.as_array().is_some_and(|rows| rows.iter().all(|l| {
                            nonempty(&l["name"])
                                && l["slot"].is_u64()
                                && names.insert(l["name"].as_str())
                        })),
                        "Invalid list order"
                    );
                }
                if let Some(c) = d.get("calendar") {
                    ensure!(
                        matches!(c.as_str(), Some("gregorian" | "shamsi")),
                        "Invalid calendar"
                    );
                }
                if let Some(zone) = d.get("timeZone") {
                    ensure!(
                        zone.as_str()
                            .is_some_and(|z| z.is_empty() || z.parse::<Tz>().is_ok()),
                        "Unknown time zone"
                    );
                }
                if let Some(lists) = d.get("smartLists") {
                    smart_lists_ok(lists)?;
                }
                if let Some(b) = d.get("breakMinutes") {
                    ensure!(b.is_u64(), "Invalid break interval")
                }
            }
            _ => bail!("Unknown kind"),
        }
        Ok(())
    }
}

fn smart_lists_ok(lists: &Value) -> Result<()> {
    let rows = lists.as_array().filter(|a| a.len() <= 50);
    ensure!(rows.is_some(), "Invalid smart lists");
    let mut names = std::collections::HashSet::new();
    let mut ids = std::collections::HashSet::new();
    for row in rows.unwrap_or(&Vec::new()) {
        ensure!(
            row.as_object().is_some_and(|m| m
                .keys()
                .all(|k| matches!(k.as_str(), "id" | "name" | "icon" | "filter"))),
            "Invalid smart list"
        );
        let name = row["name"].as_str().map(str::trim).unwrap_or("");
        ensure!(
            (1..=60).contains(&name.chars().count()),
            "Smart list names are 1 to 60 characters"
        );
        ensure!(
            names.insert(name.to_lowercase()),
            "Smart list names must be unique"
        );
        let id = row["id"].as_str().unwrap_or("");
        ensure!(
            (1..=40).contains(&id.chars().count()) && ids.insert(id.to_string()),
            "Invalid smart list id"
        );
        ensure!(
            row["icon"]
                .as_str()
                .is_some_and(|s| s.chars().count() <= 16),
            "Invalid smart list icon"
        );
        let f = &row["filter"];
        ensure!(
            f.as_object().is_some_and(|m| m
                .keys()
                .all(|k| matches!(k.as_str(), "lists" | "prio" | "due" | "sort"))),
            "Invalid smart list filter"
        );
        ensure!(
            f["lists"].as_array().is_some_and(|a| a.len() <= 100
                && a.iter()
                    .all(|n| nonempty(n) && n.as_str().is_some_and(|s| s.chars().count() <= 60))),
            "Invalid smart list filter"
        );
        ensure!(
            matches!(f["prio"].as_str(), Some("" | "0" | "1" | "2" | "3"))
                && matches!(
                    f["due"].as_str(),
                    Some("" | "overdue" | "today" | "tomorrow" | "week" | "none")
                )
                && matches!(
                    f["sort"].as_str(),
                    Some("manual" | "due" | "priority" | "title" | "estimate" | "deadline")
                ),
            "Invalid smart list filter"
        );
    }
    Ok(())
}

pub fn immediate(db: &Connection) -> Result<Transaction<'_>> {
    Ok(Transaction::new_unchecked(
        db,
        TransactionBehavior::Immediate,
    )?)
}

const SCHEMA_VERSION: i64 = 3;
const BUYING_LIST: &str = "Buying list";
const DEFAULT_CATEGORIES: [&str; 9] = [
    "Groceries",
    "Eating out",
    "Bills",
    "Transport",
    "Home",
    "Health",
    "Entertainment",
    "Big purchases",
    "Other",
];

fn same_name(a: &str, b: &str) -> bool {
    a.trim().to_lowercase() == b.trim().to_lowercase()
}

fn order_category(group: &str, names: &[String], mapping: &Value) -> String {
    let named = |wanted: &str| names.iter().find(|n| same_name(n, wanted)).cloned();
    mapping[group]
        .as_str()
        .and_then(|chosen| names.iter().find(|n| *n == chosen).cloned())
        .or_else(|| named(group))
        .or_else(|| {
            if same_name(group, "Everyday") {
                named("Groceries")
            } else if same_name(group, "Electronics") {
                named("Big purchases")
            } else {
                None
            }
        })
        .unwrap_or_else(|| "Other".to_string())
}

fn migrate_order_categories(tx: &Transaction) -> Result<()> {
    let saved: Option<(i64, String)> = tx
        .query_row("SELECT id,data FROM items WHERE kind='settings'", [], |r| {
            Ok((r.get(0)?, r.get(1)?))
        })
        .optional()?;
    let mut settings = match &saved {
        Some((_, text)) => serde_json::from_str::<Value>(text).unwrap_or_else(|_| json!({})),
        None => json!({}),
    };
    let names: Vec<String> = match settings["expenseCategories"].as_array() {
        Some(list) if !list.is_empty() => list
            .iter()
            .filter_map(|c| c["name"].as_str().map(str::to_string))
            .collect(),
        _ => DEFAULT_CATEGORIES.iter().map(|n| n.to_string()).collect(),
    };
    let mapping = settings["groupCategories"].clone();
    let orders = tx
        .prepare("SELECT id,data FROM items WHERE kind='purchase'")?
        .query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    for (id, text) in orders {
        let mut data: Value = serde_json::from_str(&text)?;
        let Some(fields) = data.as_object_mut() else {
            continue;
        };
        let group = fields.remove("group");
        if group.is_none() && fields.contains_key("category") {
            continue;
        }
        let category = match group.as_ref().and_then(Value::as_str).map(str::trim) {
            Some(name) if !name.is_empty() => order_category(name, &names, &mapping),
            _ => "Other".to_string(),
        };
        fields.insert("category".into(), Value::from(category));
        tx.execute(
            "UPDATE items SET data=?1, version=version+1 WHERE id=?2",
            params![data.to_string(), id],
        )?;
    }
    if let (Some((id, _)), Some(fields)) = (&saved, settings.as_object_mut()) {
        let stale = fields.remove("buyingGroups").is_some();
        if fields.remove("groupCategories").is_some() || stale {
            tx.execute(
                "UPDATE items SET data=?1, version=version+1 WHERE id=?2",
                params![settings.to_string(), id],
            )?;
        }
    }
    Ok(())
}

fn buying_list_task(title: &str, order: &Value, left: u64) -> (String, Value) {
    let mut data = json!({"list":BUYING_LIST,"done":false});
    for key in ["priority", "icon"] {
        if let Some(value) = order.get(key) {
            data[key] = value.clone();
        }
    }
    let estimate = order["estimate"]
        .as_u64()
        .map(|cents| format!("Estimated price: {}", cents as f64 / 100.0));
    let body: Vec<String> = [order["body"].as_str().map(str::to_string), estimate]
        .into_iter()
        .flatten()
        .filter(|line| !line.is_empty())
        .collect();
    if !body.is_empty() {
        data["body"] = body.join("\n").into();
    }
    let title = if left > 1 {
        let short: String = title.chars().take(1000).collect();
        format!("{short} × {left}")
    } else {
        title.to_string()
    };
    (title, data)
}

fn payment_expense(order: &Value, payment: &Value) -> Option<Value> {
    let qty = payment["qty"].as_u64().unwrap_or(1);
    let amount = qty
        .saturating_mul(payment["unit"].as_u64()?)
        .min(90_000_000_000);
    if amount == 0 {
        return None;
    }
    let mut data = json!({
        "amount": amount,
        "category": order["category"].as_str().unwrap_or("Other"),
    });
    if (1..=999).contains(&qty) {
        data["qty"] = qty.into();
    }
    if let Some(note) = order["body"].as_str().filter(|note| !note.is_empty()) {
        data["note"] = note.into();
    }
    Some(data)
}

fn migrate_purchases(tx: &Transaction) -> Result<()> {
    let orders = tx
        .prepare("SELECT id,title,data FROM items WHERE kind='purchase' ORDER BY id")?
        .query_map([], |r| {
            Ok((
                r.get::<_, i64>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
            ))
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    let mut insert = tx.prepare("INSERT INTO items(kind,date,title,data) VALUES(?,?,?,?)")?;
    for (id, title, text) in orders {
        let order: Value = serde_json::from_str(&text).unwrap_or_else(|_| json!({}));
        let mut left = order["quantity"].as_u64().unwrap_or(1);
        for payment in order["payments"].as_array().into_iter().flatten() {
            left = left.saturating_sub(payment["qty"].as_u64().unwrap_or(1));
            if let (Some(day), Some(data)) =
                (payment["date"].as_str(), payment_expense(&order, payment))
            {
                let short: String = title.chars().take(120).collect();
                insert.execute(params!["expense", day, short, data.to_string()])?;
            }
        }
        if left > 0 {
            let (name, data) = buying_list_task(&title, &order, left);
            let day = order["due"].as_str().filter(|d| date_ok(d)).unwrap_or("");
            insert.execute(params!["task", day, name, data.to_string()])?;
        }
        tx.execute("DELETE FROM items WHERE id=?", [id])?;
    }
    add_buying_list(tx)
}

fn add_buying_list(tx: &Transaction) -> Result<()> {
    let saved: Option<(i64, String)> = tx
        .query_row("SELECT id,data FROM items WHERE kind='settings'", [], |r| {
            Ok((r.get(0)?, r.get(1)?))
        })
        .optional()?;
    let Some((id, text)) = saved else {
        return Ok(());
    };
    let mut settings: Value = serde_json::from_str(&text).unwrap_or_else(|_| json!({}));
    let Some(order) = settings.get_mut("listOrder").and_then(Value::as_array_mut) else {
        return Ok(());
    };
    if order.iter().any(|list| list["name"] == BUYING_LIST) {
        return Ok(());
    }
    let next = order
        .iter()
        .filter_map(|list| list["slot"].as_u64())
        .fold(5, u64::max)
        + 1;
    for list in order.iter_mut().filter(|list| list["slot"] == 5) {
        list["slot"] = next.into();
    }
    order.push(json!({"name":BUYING_LIST,"slot":5}));
    tx.execute(
        "UPDATE items SET data=?1, version=version+1 WHERE id=?2",
        params![settings.to_string(), id],
    )?;
    Ok(())
}

fn backup_before_migration(db: &Connection, version: i64) -> Result<()> {
    let Some(path) = db.path().filter(|p| !p.is_empty()) else {
        return Ok(());
    };
    let has_items = db
        .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='items'")?
        .exists([])?;
    let copy = format!("{path}.before-v{SCHEMA_VERSION}.sqlite3");
    if version < SCHEMA_VERSION && has_items && !Path::new(&copy).exists() {
        let partial = format!("{copy}.tmp");
        if Path::new(&partial).exists() {
            std::fs::remove_file(&partial)?;
        }
        db.execute("VACUUM INTO ?1", [&partial])?;
        std::fs::rename(partial, copy)?;
    }
    Ok(())
}

fn migrate(db: &Connection) -> Result<()> {
    let version: i64 = db.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    ensure!(
        version <= SCHEMA_VERSION,
        "This database was written by a newer Tempo"
    );
    db.execute_batch("PRAGMA journal_mode=WAL;")?;
    if version == SCHEMA_VERSION {
        return Ok(());
    }
    backup_before_migration(db, version)?;
    let tx = immediate(db)?;
    tx.execute_batch(
        "CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY AUTOINCREMENT, version INTEGER NOT NULL DEFAULT 1, kind TEXT NOT NULL, date TEXT NOT NULL, title TEXT NOT NULL, data TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS by_kind_date ON items(kind,date);
    CREATE UNIQUE INDEX IF NOT EXISTS journal_date ON items(date) WHERE kind='journal';
    CREATE UNIQUE INDEX IF NOT EXISTS singleton_settings ON items(kind) WHERE kind='settings';
    CREATE TABLE IF NOT EXISTS media(id INTEGER PRIMARY KEY AUTOINCREMENT, mime TEXT NOT NULL, content BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS spawned(task INTEGER PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);
    INSERT OR IGNORE INTO metadata VALUES('calendar',lower(hex(randomblob(16))));
    CREATE TABLE IF NOT EXISTS bot(key TEXT PRIMARY KEY, value TEXT NOT NULL);",
    )?;
    if version < 1
        && !tx
            .prepare("SELECT 1 FROM pragma_table_info('items') WHERE name='version'")?
            .exists([])?
    {
        tx.execute(
            "ALTER TABLE items ADD COLUMN version INTEGER NOT NULL DEFAULT 1",
            [],
        )?;
    }
    if version < 2 {
        migrate_order_categories(&tx)?;
    }
    if version < 3 {
        migrate_purchases(&tx)?;
    }
    tx.pragma_update(None, "user_version", SCHEMA_VERSION)?;
    Ok(tx.commit()?)
}

pub fn open(path: &Path) -> Result<Connection> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?
    }
    let db = Connection::open(path)?;
    #[cfg(unix)]
    if path != Path::new(":memory:") {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o600))?;
    }
    db.busy_timeout(Duration::from_secs(5))?;
    db.execute_batch("PRAGMA temp_store=MEMORY;
    CREATE TEMP TABLE deleted(id INTEGER PRIMARY KEY, version INTEGER, kind TEXT, date TEXT, title TEXT, data TEXT, expires INTEGER, parent INTEGER);
    CREATE TEMP TABLE deleted_media(owner INTEGER,id INTEGER,mime TEXT,content BLOB,PRIMARY KEY(owner,id));
    CREATE TEMP TABLE staging(id INTEGER PRIMARY KEY, mime TEXT NOT NULL, content BLOB NOT NULL, created INTEGER DEFAULT(unixepoch()), retired INTEGER DEFAULT 0);")?;
    migrate(&db)?;
    db.execute_batch(
        "CREATE TABLE IF NOT EXISTS successors(task INTEGER PRIMARY KEY, child INTEGER NOT NULL);
         CREATE UNIQUE INDEX IF NOT EXISTS workout_day_date ON items(date) WHERE kind='workoutDay';
         CREATE UNIQUE INDEX IF NOT EXISTS food_day_date ON items(date) WHERE kind='foodDay';
         CREATE UNIQUE INDEX IF NOT EXISTS automatic_habit_source ON items(json_extract(data,'$.automation')) WHERE kind='habit';",
    )?;
    Ok(db)
}

pub fn stage(db: &Connection, mime: &str, content: &[u8]) -> Result<i64> {
    db.execute("DELETE FROM staging WHERE created<=unixepoch()-3600", [])?;
    let total: i64 = db.query_row(
        "SELECT coalesce(sum(length(content)),0) FROM staging WHERE NOT retired",
        [],
        |row| row.get(0),
    )?;
    ensure!(
        total + content.len() as i64 <= 160 * 1024 * 1024,
        "Pending attachments exceed 160 MiB"
    );
    let id = db.query_row("SELECT abs(random()%4503599627370495)+1", [], |r| {
        r.get::<_, i64>(0)
    })?;
    ensure!(
        !db.prepare("SELECT 1 FROM media WHERE id=?")?.exists([id])?,
        "Upload unavailable, try again"
    );
    db.execute(
        "INSERT INTO staging(id,mime,content) VALUES(?,?,?)",
        params![id, mime, content],
    )?;
    Ok(id)
}

pub fn items(db: &Connection, kind: Option<&str>) -> Result<Vec<Item>> {
    let mut query=db.prepare("SELECT id,kind,date,title,data,version FROM items WHERE ?1 IS NULL OR kind=?1 ORDER BY id DESC")?;
    let mut rows = query.query([kind])?;
    let mut out = Vec::new();
    while let Some(r) = rows.next()? {
        out.push(Item {
            id: r.get(0)?,
            version: r.get(5)?,
            kind: r.get(1)?,
            date: r.get(2)?,
            title: r.get(3)?,
            data: serde_json::from_str(&r.get::<_, String>(4)?)?,
        })
    }
    Ok(out)
}

pub fn seed_automatic_habits(db: &Connection, today: &str) -> Result<()> {
    const MARKER: &str = "automatic_habits_v1";
    if db
        .prepare("SELECT 1 FROM metadata WHERE key=?")?
        .exists([MARKER])?
    {
        return Ok(());
    }
    let tx = immediate(db)?;
    if tx.execute("INSERT OR IGNORE INTO metadata VALUES (?,'1')", [MARKER])? == 0 {
        return Ok(());
    }
    for (source, title, icon, first_date) in [
        (
            "journal",
            "Daily journal",
            "✍️",
            "SELECT min(date) FROM items WHERE kind='journal'",
        ),
        (
            "workout",
            "Workout",
            "🏋️",
            "SELECT min(date) FROM items WHERE kind='workoutDay' AND json_extract(data,'$.completed')=1",
        ),
        (
            "expenses",
            "Log spending",
            "💰",
            "SELECT min(date) FROM items WHERE kind='expense'",
        ),
        (
            "homeFood",
            "Eat at home",
            "🍳",
            "SELECT min(i.date) FROM items i, json_each(i.data) meal WHERE i.kind='foodDay'
             AND meal.key IN ('lunch','dinner') AND json_extract(meal.value,'$.eaten')=1
             AND coalesce(json_extract(meal.value,'$.atHome'), lower(trim(json_extract(meal.value,'$.name')))<>'eating out')=1",
        ),
    ] {
        if tx
            .prepare("SELECT 1 FROM items WHERE kind='habit' AND json_extract(data,'$.automation')=?")?
            .exists([source])?
        {
            continue;
        }
        let start = tx.query_row(first_date, [], |row| row.get::<_, Option<String>>(0))?;
        save_in(
            &tx,
            None,
            Item {
                id: 0,
                version: 0,
                kind: "habit".into(),
                date: start
                    .filter(|d| date_ok(d) && d.as_str() <= today)
                    .unwrap_or_else(|| today.into()),
                title: title.into(),
                data: json!({"automation":source,"days":[],"icon":icon}),
            },
        )?;
    }
    Ok(tx.commit()?)
}

fn media_ids(data: &Value) -> impl Iterator<Item = i64> + '_ {
    data["media"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_i64)
}

fn prune(db: &Connection, previous: &Value) -> Result<()> {
    for id in media_ids(previous) {
        db.execute("DELETE FROM media WHERE id=?1 AND NOT EXISTS(SELECT 1 FROM items i,json_each(i.data,'$.media') m WHERE m.value=?1)",[id])?;
    }
    Ok(())
}

fn retire(tx: &Connection, previous: &Value) -> Result<()> {
    tx.execute("DELETE FROM staging WHERE created<=unixepoch()-3600", [])?;
    for id in media_ids(previous) {
        tx.execute("INSERT OR REPLACE INTO staging(id,mime,content,retired) SELECT id,mime,content,1 FROM media WHERE id=?1 AND NOT EXISTS(SELECT 1 FROM items i,json_each(i.data,'$.media') m WHERE m.value=?1)",[id])?;
    }
    prune(tx, previous)
}

fn previous(db: &Connection, id: i64) -> Result<Value> {
    let text: String = db
        .query_row("SELECT data FROM items WHERE id=?", [id], |r| r.get(0))
        .optional()?
        .ok_or_else(|| anyhow!("Item not found"))?;
    Ok(serde_json::from_str(&text)?)
}

pub const UNDO_SECONDS: i64 = 3600;

pub fn remove(db: &mut Connection, id: i64, version: i64) -> Result<Value> {
    let tx = immediate(db)?;
    let data = previous(&tx, id)?;
    tx.execute("INSERT INTO deleted SELECT id,version,kind,date,title,data,unixepoch()+?3,(SELECT task FROM successors WHERE child=items.id) FROM items WHERE id=?1 AND version=?2",[id,version,UNDO_SECONDS])?;
    for media in media_ids(&data) {
        tx.execute(
            "INSERT OR IGNORE INTO deleted_media SELECT ?,id,mime,content FROM media WHERE id=?",
            [id, media],
        )?;
    }
    ensure!(
        tx.execute("DELETE FROM items WHERE id=? AND version=?", [id, version])? == 1,
        "Version conflict. Refresh before deleting."
    );
    prune(&tx, &data)?;
    tx.commit()?;
    Ok(json!({"id":id}))
}

pub fn forget(db: &Connection, id: i64, version: i64) -> Result<()> {
    if db.execute(
        "DELETE FROM deleted WHERE id=? AND version=?",
        [id, version],
    )? == 1
    {
        db.execute("DELETE FROM deleted_media WHERE owner=?", [id])?;
    }
    Ok(())
}

fn deleted(tx: &Connection, id: i64, version: i64) -> Result<Option<Item>> {
    let Some((kind, date, title, data)) = tx
        .query_row(
            "SELECT kind,date,title,data FROM deleted WHERE id=? AND version=?",
            [id, version],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get::<_, String>(3)?)),
        )
        .optional()?
    else {
        return Ok(None);
    };
    Ok(Some(Item {
        id,
        version,
        kind,
        date,
        title,
        data: serde_json::from_str(&data)?,
    }))
}

pub fn restore(db: &mut Connection, id: i64, version: i64) -> Result<Value> {
    let tx = immediate(db)?;
    if let Some(item) = deleted(&tx, id, version)? {
        unoccupied(&tx, Some(id), &item)?;
    }
    let parent: Option<i64> = tx
        .query_row(
            "SELECT parent FROM deleted WHERE id=? AND version=?",
            [id, version],
            |r| r.get(0),
        )
        .optional()?
        .flatten();
    if let Some(parent) = parent {
        ensure!(
            !tx.prepare("SELECT 1 FROM successors s JOIN items i ON i.id=s.child WHERE s.task=?")?
                .exists([parent])?,
            "The next repeat of this task was already created again, so this copy stays deleted"
        );
        tx.execute("UPDATE successors SET child=? WHERE task=?", [id, parent])?;
    }
    ensure!(tx.execute("INSERT INTO items(id,version,kind,date,title,data) SELECT id,version+1,kind,date,title,data FROM deleted WHERE id=? AND version=? AND expires>unixepoch()",[id,version])?==1,"Undo expired or item already restored");
    tx.execute("INSERT OR IGNORE INTO media(id,mime,content) SELECT id,mime,content FROM deleted_media WHERE owner=?",[id])?;
    forget(&tx, id, version)?;
    tx.commit()?;
    Ok(json!({"id":id}))
}

pub fn save(db: &Connection, id: Option<i64>, item: Item) -> Result<Item> {
    let tx = immediate(db)?;
    let item = save_in(&tx, id, item)?;
    tx.commit()?;
    Ok(item)
}

pub fn put_back(db: &Connection, id: i64, item: Item) -> Result<Item> {
    let completed = item.data.get("completedOn").cloned();
    let tx = immediate(db)?;
    let mut item = save_in(&tx, Some(id), item)?;
    if item.kind == "task" && item.data["done"] == true {
        if let Some(date) = completed {
            ensure!(
                date.as_str().is_some_and(date_ok),
                "Use YYYY-MM-DD for completion date"
            );
            item.data["completedOn"] = date;
        } else if let Some(data) = item.data.as_object_mut() {
            data.remove("completedOn");
        }
        tx.execute(
            "UPDATE items SET data=? WHERE id=?",
            params![item.data.to_string(), id],
        )?;
    }
    tx.commit()?;
    Ok(item)
}

pub fn replace_list(db: &Connection, from: &str, to: &str, settings: Item) -> Result<Item> {
    ensure!(from != "Inbox", "Inbox cannot be renamed or deleted");
    ensure!(
        from != to && to.trim() == to && (1..=60).contains(&to.chars().count()),
        "List names are 1 to 60 characters"
    );
    ensure!(settings.kind == "settings", "Provide the settings");
    let tx = immediate(db)?;
    let id = (settings.id > 0).then_some(settings.id);
    let settings = save_in(&tx, id, settings)?;
    tx.execute(
        "UPDATE items SET data=json_set(data,'$.list',?2),version=version+1 WHERE kind<>'settings' AND json_extract(data,'$.list')=?1",
        [from, to],
    )?;
    tx.execute(
        "UPDATE deleted SET data=json_set(data,'$.list',?2) WHERE json_extract(data,'$.list')=?1",
        [from, to],
    )?;
    tx.commit()?;
    Ok(settings)
}

fn setting(db: &Connection, key: &str) -> Result<Value> {
    Ok(db
        .query_row("SELECT data FROM items WHERE kind='settings'", [], |r| {
            r.get::<_, String>(0)
        })
        .optional()?
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .map_or(Value::Null, |settings| settings[key].clone()))
}

fn shamsi_calendar(db: &Connection) -> Result<bool> {
    Ok(setting(db, "calendar")? == "shamsi")
}

pub fn now(db: &Connection) -> Result<String> {
    let zone = setting(db, "timeZone")?;
    let zone = zone.as_str().and_then(|name| name.parse::<Tz>().ok());
    let format = "%Y-%m-%dT%H:%M";
    Ok(match zone {
        Some(zone) => Utc::now().with_timezone(&zone).format(format).to_string(),
        None => Local::now().format(format).to_string(),
    })
}

fn unoccupied(tx: &Connection, id: Option<i64>, item: &Item) -> Result<()> {
    if item.kind == "workoutGroup" {
        ensure!(
            !tx.prepare("SELECT 1 FROM items i, json_each(i.data,'$.weekdays') old, json_each(?2) new WHERE i.kind='workoutGroup' AND i.id IS NOT ?1 AND old.value=new.value")?
                .exists(params![id, item.data["weekdays"].to_string()])?,
            "This weekday is already assigned to another workout group"
        );
    }
    if matches!(item.kind.as_str(), "foodDay" | "workoutDay") {
        ensure!(
            !tx.prepare("SELECT 1 FROM items WHERE kind=?1 AND date=?2 AND id IS NOT ?3")?
                .exists(params![item.kind, item.date, id])?,
            "Version conflict: this day's {} record already exists. Refresh and try again.",
            if item.kind == "foodDay" {
                "food"
            } else {
                "workout"
            }
        );
    }
    Ok(())
}

pub fn save_in(tx: &Connection, id: Option<i64>, mut item: Item) -> Result<Item> {
    item.validate()?;
    unoccupied(tx, id, &item)?;
    for m in media_ids(&item.data) {
        let promoted=tx.execute("INSERT INTO media(id,mime,content) SELECT id,mime,content FROM staging WHERE id=? AND created>unixepoch()-3600",[m])?;
        if promoted > 0 {
            tx.execute("DELETE FROM staging WHERE id=?", [m])?;
        } else {
            ensure!(
                tx.prepare("SELECT 1 FROM media WHERE id=?")?.exists([m])?,
                "Attachment not found"
            )
        }
    }
    let old = id.map(|id| previous(tx, id)).transpose()?;
    if item.kind == "task" {
        let completed = if item.data["done"] == false {
            None
        } else if let Some(before) = &old {
            if before["done"] == false {
                Some(json!(crate::today(tx)?))
            } else {
                before.get("completedOn").cloned()
            }
        } else {
            item.data.get("completedOn").cloned()
        };
        if let Some(date) = completed {
            ensure!(
                date.as_str().is_some_and(date_ok),
                "Use YYYY-MM-DD for completion date"
            );
            item.data["completedOn"] = date;
        } else if let Some(data) = item.data.as_object_mut() {
            data.remove("completedOn");
        }
    }
    let data = item.data.to_string();
    if let (Some(id), Some(old)) = (id, old) {
        if item.kind == "habit" {
            ensure!(
                old.get("automation") == item.data.get("automation"),
                "The source of an automatic habit cannot change"
            );
        }
        ensure!(tx.execute("UPDATE items SET date=?,title=?,data=?,version=version+1 WHERE id=? AND kind=? AND version=?",params![item.date,item.title,data,id,item.kind,item.version])?==1,"Version conflict. Refresh and reapply your changes.");
        item.version += 1;
        item.id = id;
        if item.kind == "task"
            && old["done"] == false
            && item.data["done"] == true
            && item.data.get("repeat").is_some()
        {
            let child = crate::recurring::next(&item, shamsi_calendar(tx)?)?;
            let first = tx.execute("INSERT OR IGNORE INTO spawned(task) VALUES(?)", [id])? == 1;
            if first || successor_deleted(tx, id)? {
                let child = save_in(tx, None, child)?;
                tx.execute(
                    "INSERT OR REPLACE INTO successors(task,child) VALUES(?,?)",
                    [id, child.id],
                )?;
            }
        }
        if item.kind == "task"
            && old["done"] == true
            && item.data["done"] == false
            && item.data.get("repeat").is_some()
        {
            remove_untouched_successor(tx, &item)?;
        }
        retire(tx, &old)?
    } else {
        tx.execute(
            "INSERT INTO items(kind,date,title,data) VALUES (?,?,?,?)",
            params![item.kind, item.date, item.title, data],
        )?;
        item.version = 1;
        item.id = tx.last_insert_rowid()
    }
    Ok(item)
}

pub fn done(db: &Connection, id: i64) -> Result<Value> {
    let tx = if db.is_autocommit() {
        Some(immediate(db)?)
    } else {
        None
    };
    let mut item = db
        .query_row(
            "SELECT version,date,title,data FROM items WHERE kind='task' AND id=?",
            [id],
            |r| {
                Ok(Item {
                    id,
                    version: r.get(0)?,
                    kind: "task".into(),
                    date: r.get(1)?,
                    title: r.get(2)?,
                    data: r.get::<_, String>(3)?.into(),
                })
            },
        )
        .optional()?
        .ok_or_else(|| anyhow!("Task not found"))?;
    item.data = serde_json::from_str(item.data.as_str().unwrap_or_default())?;
    if item.data["done"] != true {
        item.data["done"] = true.into();
        save_in(db, Some(id), item)?;
    }
    if let Some(tx) = tx {
        tx.commit()?
    }
    Ok(json!({"id":id,"done":true}))
}

fn remove_untouched_successor(tx: &Connection, item: &Item) -> Result<()> {
    let child: Option<(i64, i64, String, String)> = tx
        .query_row(
            "SELECT i.id,i.version,i.date,i.title FROM successors s JOIN items i ON i.id=s.child WHERE s.task=?
             AND NOT EXISTS(SELECT 1 FROM items f WHERE f.kind='focus' AND json_extract(f.data,'$.taskId')=i.id)",
            [item.id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
        )
        .optional()?;
    if let Some((child, version, date, title)) = child {
        let data = previous(tx, child)?;
        let as_made = crate::recurring::next(item, shamsi_calendar(tx)?)
            .is_ok_and(|made| made.date == date && made.title == title && made.data == data);
        if version != 1 && !as_made {
            return Ok(());
        }
        tx.execute("DELETE FROM items WHERE id=?", [child])?;
        prune(tx, &data)?;
    }
    Ok(())
}

fn successor_deleted(tx: &Connection, id: i64) -> Result<bool> {
    Ok(tx
        .prepare("SELECT 1 FROM successors WHERE task=? AND child NOT IN (SELECT id FROM items)")?
        .exists([id])?)
}

pub fn summary(db: &Connection, date: &str) -> Result<Value> {
    ensure!(date_ok(date), "Use YYYY-MM-DD");
    let mut stmt=db.prepare("WITH records AS (
      SELECT kind,date,data,EXISTS(SELECT 1 FROM json_each(data,'$.days') WHERE value=?1) AS checked,
        date<=?1 AND NOT EXISTS(SELECT 1 FROM json_each(data,'$.automaticExcluded') WHERE value=?1)
        AND CASE json_extract(data,'$.automation')
          WHEN 'journal' THEN EXISTS(SELECT 1 FROM items i WHERE i.kind='journal' AND i.date=?1)
          WHEN 'workout' THEN EXISTS(SELECT 1 FROM items i WHERE i.kind='workoutDay' AND i.date=?1
            AND json_extract(i.data,'$.completed')=1 AND coalesce(json_extract(i.data,'$.rest'),0)=0)
          WHEN 'expenses' THEN EXISTS(SELECT 1 FROM items i WHERE i.kind='expense' AND i.date=?1)
          WHEN 'homeFood' THEN EXISTS(SELECT 1 FROM items i, json_each(i.data) meal
            WHERE i.kind='foodDay' AND i.date=?1 AND meal.key IN ('lunch','dinner')
            AND json_extract(meal.value,'$.eaten')=1
            AND coalesce(json_extract(meal.value,'$.atHome'), lower(trim(json_extract(meal.value,'$.name')))<>'eating out')=1)
          ELSE 0 END AS automatic
      FROM items WHERE date=?1 OR kind='habit'
    )
    SELECT kind,count(*),sum(json_extract(data,'$.done')),sum(json_extract(data,'$.minutes')),sum(checked OR automatic)
    FROM records WHERE kind!='habit' OR checked OR (date<=?1 AND CASE json_extract(data,'$.frequency')
        WHEN 'weekly' THEN EXISTS(SELECT 1 FROM json_each(data,'$.weekdays') WHERE value=CAST(strftime('%w',?1) AS INTEGER))
        WHEN 'interval' THEN (julianday(?1)-julianday(date)) % json_extract(data,'$.interval')=0
        ELSE 1 END)
    GROUP BY kind")?;
    let mut rows = stmt.query([date])?;
    let mut output = json!({"date":date,"tasks":0,"done":0,"focusMinutes":0,"habits":0,"habitsDone":0,"journaled":false});
    while let Some(r) = rows.next()? {
        match r.get::<_, String>(0)?.as_str() {
            "task" => {
                output["tasks"] = r.get::<_, i64>(1)?.into();
                output["done"] = r.get::<_, i64>(2)?.into()
            }
            "habit" => {
                output["habits"] = r.get::<_, i64>(1)?.into();
                output["habitsDone"] = r.get::<_, i64>(4)?.into()
            }
            "focus" => output["focusMinutes"] = r.get::<_, i64>(3)?.into(),
            "journal" => output["journaled"] = true.into(),
            _ => (),
        }
    }
    Ok(output)
}
