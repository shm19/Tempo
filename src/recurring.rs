use crate::store::Item;
use anyhow::{anyhow, ensure, Result};
use chrono::{Datelike, Days, Months, NaiveDate};
use serde_json::{json, Value};

pub fn validate(data: &Value) -> Result<()> {
    let Some(rule) = data.get("repeat") else {
        return Ok(());
    };
    match rule.as_str() {
        Some("daily" | "monthly") => {}
        Some("weekly") => {
            let days = data["weekdays"]
                .as_array()
                .ok_or_else(|| anyhow!("Select repeat days"))?;
            ensure!(
                !days.is_empty()
                    && days.len() <= 7
                    && days.iter().all(|v| v.as_u64().is_some_and(|n| n < 7)),
                "Choose weekdays from Sunday to Saturday"
            );
        }
        _ => return Err(anyhow!("Invalid repetition")),
    }
    if let Some(cal) = data.get("monthCal") {
        ensure!(
            matches!(cal.as_str(), Some("gregorian" | "shamsi")),
            "Invalid monthly calendar"
        )
    }
    if let Some(anchor) = data.get("monthDay") {
        ensure!(
            anchor.as_u64().is_some_and(|n| (1..=31).contains(&n)),
            "Invalid monthly anchor"
        )
    }
    Ok(())
}

pub fn next(item: &Item, shamsi: bool) -> Result<Item> {
    let date = item.date.parse::<NaiveDate>()?;
    let mut next = item.clone();
    let d = &mut next.data;
    let target = match d["repeat"].as_str() {
        Some("daily") => date.succ_opt(),
        Some("weekly") => (1..=7)
            .filter_map(|n| date.checked_add_days(Days::new(n)))
            .find(|day| {
                d["weekdays"]
                    .as_array()
                    .is_some_and(|days| days.contains(&json!(day.weekday().num_days_from_sunday())))
            }),
        Some("monthly") if shamsi => {
            let kept = (d["monthCal"] == "shamsi")
                .then(|| d["monthDay"].as_u64())
                .flatten();
            let anchor = kept.unwrap_or(crate::jalali::to_jalali(date).2 as u64);
            d["monthDay"] = anchor.into();
            d["monthCal"] = "shamsi".into();
            crate::jalali::next_month(date, anchor as i64)
        }
        Some("monthly") => {
            let kept = (d["monthCal"] != "shamsi")
                .then(|| d["monthDay"].as_u64())
                .flatten();
            let anchor = kept.unwrap_or(date.day() as u64) as u32;
            d["monthDay"] = anchor.into();
            d["monthCal"] = "gregorian".into();
            date.checked_add_months(Months::new(1))
                .and_then(|day| (1..=anchor).rev().find_map(|n| day.with_day(n)))
        }
        _ => None,
    }
    .ok_or_else(|| anyhow!("Cannot calculate next task date"))?;
    next.date = target.to_string();
    d["done"] = false.into();
    if let Some(steps) = d.get_mut("steps").and_then(Value::as_array_mut) {
        for step in steps {
            step["done"] = false.into()
        }
    }
    for key in ["due", "reminder"] {
        if let Some(s) = d[key].as_str().filter(|s| !s.is_empty()) {
            let (day, suffix) = s.split_at(10);
            let shifted = day
                .parse::<NaiveDate>()?
                .checked_add_signed(target - date)
                .ok_or_else(|| anyhow!("Invalid repeat offset"))?;
            d[key] = format!("{shifted}{suffix}").into();
        }
    }
    Ok(next)
}
