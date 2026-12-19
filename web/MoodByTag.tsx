import { useId, useMemo, useState } from "react";
import { Dropdown } from "./Dropdown";
import { faces, moods, shift, type Item } from "./model";
import "./MoodByTag.css";

const ranges = [
  { value: "", label: "All time" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

type TagMood = {
  label: string;
  counts: number[];
  total: number;
};

function moodGroups(items: Item[], today: string, range: string) {
  const start = range ? shift(today, 1 - Number(range)) : "";
  const groups = new Map<string, TagMood>();
  for (const item of items) {
    const mood = item.data.mood ?? 0;
    if (
      item.kind !== "journal" ||
      item.date > today ||
      (start && item.date < start) ||
      !Number.isInteger(mood) ||
      mood < 1 ||
      mood > moods.length
    )
      continue;
    const seen = new Set<string>();
    for (const tag of item.data.tags ?? []) {
      const label = tag.trim();
      const key = label.normalize("NFC").toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const group = groups.get(key) ?? {
        label,
        counts: moods.map(() => 0),
        total: 0,
      };
      group.counts[mood - 1]++;
      group.total++;
      groups.set(key, group);
    }
  }
  return [...groups.entries()].sort(
    ([, a], [, b]) => b.total - a.total || a.label.localeCompare(b.label),
  );
}

export function MoodByTag({ items, today }: { items: Item[]; today: string }) {
  const title = useId();
  const [range, setRange] = useState("");
  const groups = useMemo(
    () => moodGroups(items, today, range),
    [items, today, range],
  );
  return (
    <section className="insCard moodByTag" aria-labelledby={title}>
      <div className="insHead">
        <h3 id={title}>Mood by tag</h3>
        <Dropdown
          label="Mood by tag period"
          value={range}
          onChange={setRange}
          options={ranges}
        />
      </div>
      {groups.length === 0 ? (
        <p>
          {range
            ? "No journal entries with both a tag and mood in this period."
            : "Add a tag and a mood to a journal entry to see it here."}
        </p>
      ) : (
        <>
          <p>
            Moods recorded on journal entries with each tag. An entry can count
            toward more than one tag.
          </p>
          <ul className="moodTagRows">
            {groups.map(([key, group]) => (
              <li key={key} className="moodTagRow">
                <div className="moodTagTitle">
                  <strong>{group.label}</strong>
                  <small>
                    {group.total} {group.total === 1 ? "entry" : "entries"}
                  </small>
                </div>
                <div className="moodTagBreakdown">
                  <div className="moodTagBar" aria-hidden="true">
                    {group.counts.map(
                      (count, index) =>
                        count > 0 && (
                          <span
                            key={index}
                            data-mood={index}
                            style={{ flexGrow: count }}
                          />
                        ),
                    )}
                  </div>
                  <ul
                    className="moodTagCounts"
                    aria-label={group.label + " mood counts"}
                  >
                    {group.counts.map(
                      (count, index) =>
                        count > 0 && (
                          <li key={index}>
                            <i data-mood={index} aria-hidden="true" />
                            <span aria-hidden="true">{faces[index]}</span>
                            <span>
                              {moods[index]} <b>{count}</b>
                            </span>
                          </li>
                        ),
                    )}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
