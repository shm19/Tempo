import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCalendar, useMonth } from "./CalendarContext";
import { Dropdown } from "./Dropdown";
import { minutes } from "./model";
import { count, niceScale } from "./SpendingParts";
import {
  equipmentLabels,
  type Equipment,
  type WorkoutDay,
  type WorkoutMove,
  type WorkoutSet,
} from "./workoutData";
import "./WorkoutProgress.css";

type Props = {
  days: WorkoutDay[];
  moves: WorkoutMove[];
  today: string;
  initialMove?: number;
  open: (date: string, moveId?: number) => void;
};

type Session = { date: string; sets: WorkoutSet[] };
type Series = {
  key: string;
  id: number;
  name: string;
  equipment: Equipment;
  sessions: Session[];
};

const seriesKey = (id: number, equipment: Equipment) => id + ":" + equipment;

function exerciseSeries(days: WorkoutDay[], moves: WorkoutMove[]) {
  const series = new Map<string, Series>();
  for (const move of moves) {
    const key = seriesKey(move.id, move.data.equipment);
    series.set(key, {
      key,
      id: move.id,
      name: move.title,
      equipment: move.data.equipment,
      sessions: [],
    });
  }
  for (const day of [...days].sort((a, b) => b.date.localeCompare(a.date))) {
    if (day.data.rest) continue;
    for (const exercise of day.data.exercises) {
      const { moveId, equipment, name, sets } = exercise;
      if (!sets.length) continue;
      const key = seriesKey(moveId, equipment);
      const exerciseData = series.get(key) ?? {
        key,
        id: moveId,
        equipment,
        name,
        sessions: [],
      };
      exerciseData.sessions.push({ date: day.date, sets });
      series.set(key, exerciseData);
    }
  }
  return [...series.values()];
}

const formatValue = (n: number) =>
  n.toLocaleString(undefined, {
    maximumFractionDigits: 2,
  });
const loadLabel = (value: string, equipment: Equipment) =>
  equipment === "band" ? value : value + " kg each";
function formatSet(set: WorkoutSet) {
  if (set.load !== undefined)
    return formatValue(set.load) + " kg each × " + set.reps;
  if (set.band) return set.band + " band × " + set.reps;
  return count(set.reps, "rep");
}

export function WorkoutProgress({
  days,
  moves,
  today,
  open,
  initialMove,
}: Props) {
  const cal = useCalendar();
  const [month, pick] = useMonth((calendar) => calendar.monthKey(today));
  const [selected, select] = useState("");
  const thisMonth = cal.monthKey(today);
  const monthly = days.filter((day) => cal.monthKey(day.date) === month);
  const completed = monthly.filter(
    (day) => day.data.completed && !day.data.rest,
  );
  const total = completed.reduce(
    (sum, day) => sum + (day.data.duration ?? 0),
    0,
  );
  const untimed = completed.filter(
    (day) => day.data.duration === undefined,
  ).length;
  const series = exerciseSeries(days, moves);
  const chosen =
    series.find((entry) => entry.key === selected) ??
    series.find((entry) => entry.id === initialMove) ??
    series.find((entry) =>
      entry.sessions.some((session) => cal.monthKey(session.date) === month),
    ) ??
    series[0];
  return (
    <div className="workoutProgress">
      <header className="flex wrap">
        <h2 className="grow">
          {cal.monthLabel(month, { month: "long", year: "numeric" })}
        </h2>
        <div className="flex" aria-label="Workout month">
          <button
            className="secondary"
            aria-label="Previous month"
            onClick={() => pick(cal.shiftMonth(month, -1))}
          >
            <ChevronLeft />
          </button>
          <button className="secondary" onClick={() => pick(thisMonth)}>
            This month
          </button>
          <button
            className="secondary"
            aria-label="Next month"
            onClick={() => pick(cal.shiftMonth(month, 1))}
          >
            <ChevronRight />
          </button>
        </div>
      </header>
      <div className="workoutMonthTiles">
        <div>
          <small>Workout days</small>
          <strong>{completed.length}</strong>
        </div>
        <div>
          <small>Workout time</small>
          <strong>{minutes(total)}</strong>
          {!!untimed && (
            <small>
              {count(untimed, "completed workout")} with no duration
            </small>
          )}
        </div>
      </div>
      {chosen ? (
        <>
          <div className="workoutExerciseFilter">
            <Dropdown
              label="Exercise"
              value={chosen.key}
              onChange={select}
              options={series.map(({ key, name, equipment }) => ({
                value: key,
                label: name + " · " + equipmentLabels[equipment],
              }))}
            />
          </div>
          <ExerciseProgress
            key={chosen.key + month}
            exercise={chosen}
            sessions={chosen.sessions.filter(
              (session) => cal.monthKey(session.date) === month,
            )}
            open={open}
          />
        </>
      ) : (
        <p className="muted">Log a workout to see exercise progress.</p>
      )}
    </div>
  );
}

function ExerciseProgress({
  exercise,
  sessions,
  open,
}: {
  exercise: Series;
  sessions: Session[];
  open: Props["open"];
}) {
  const cal = useCalendar();
  const [metric, setMetric] = useState<"load" | "reps">("load");
  const [comparison, setComparison] = useState("");
  const [point, setPoint] = useState("");
  const { equipment } = exercise;
  const showLoad = equipment === "dumbbell" && metric === "load";
  const compare = equipment !== "bodyweight" && !showLoad;
  const resistance = (set: WorkoutSet) =>
    String(equipment === "band" ? (set.band ?? "") : (set.load ?? ""));
  const choices = [
    ...new Set(sessions.flatMap(({ sets }) => sets.map(resistance))),
  ].filter(Boolean);
  const active = choices.includes(comparison) ? comparison : choices[0];
  const chart = [...sessions].reverse().flatMap(({ date, sets }) => {
    const comparable = compare
      ? sets.filter((set) => resistance(set) === active)
      : sets;
    if (!comparable.length) return [];
    const average =
      comparable.reduce(
        (sum, s) => sum + (showLoad ? (s.load ?? 0) : s.reps),
        0,
      ) / comparable.length;
    return [{ date, average, count: comparable.length }];
  });
  const { top } = niceScale(Math.max(0, ...chart.map((item) => item.average)));
  const current = chart.find((item) => item.date === point) ?? chart.at(-1);
  const heading = showLoad
    ? "Working load per session"
    : "Average reps per set";
  const unit = showLoad ? " kg each" : " reps";
  const chooseMetric = (value: "load" | "reps") => {
    setMetric(value);
    setPoint("");
  };
  return (
    <div className="workoutProgressGrid">
      <section className="workoutChartSection">
        <div className="workoutExerciseHeading">
          <h2>{exercise.name}</h2>
          <small>
            {count(sessions.length, "session")} ·{" "}
            {count(
              sessions.reduce((sum, session) => sum + session.sets.length, 0),
              "set",
            )}
          </small>
        </div>
        <div className="workoutChartBox">
          <div className="flex wrap">
            <div className="grow">
              <h3>{heading}</h3>
              <small>
                {showLoad
                  ? "Average across all logged sets"
                  : "Compare reps across sessions"}
              </small>
            </div>
            {equipment === "dumbbell" && (
              <div className="flex" role="group" aria-label="Exercise metric">
                <button
                  type="button"
                  aria-pressed={showLoad}
                  onClick={() => chooseMetric("load")}
                >
                  Load
                </button>
                <button
                  type="button"
                  aria-pressed={!showLoad}
                  onClick={() => chooseMetric("reps")}
                >
                  Reps
                </button>
              </div>
            )}
          </div>
          {compare && !!active && (
            <div className="workoutComparison">
              <Dropdown
                label={
                  equipment === "band" ? "Band resistance" : "Compare at weight"
                }
                value={active}
                options={choices.map((value) => ({
                  value,
                  label: loadLabel(value, equipment),
                }))}
                onChange={(value) => {
                  setComparison(value);
                  setPoint("");
                }}
              />
            </div>
          )}
          {current ? (
            <>
              <div className="workoutChartScroll">
                <div
                  className="workoutChart"
                  role="group"
                  aria-label={heading}
                  style={{
                    gridTemplateColumns: `repeat(${chart.length}, minmax(60px, 1fr))`,
                  }}
                >
                  {chart.map(({ date, average }) => (
                    <button
                      type="button"
                      key={date}
                      aria-pressed={current.date === date}
                      onClick={() => setPoint(date)}
                      aria-label={
                        cal.displayDate(date) +
                        " · " +
                        formatValue(average) +
                        unit
                      }
                    >
                      <b>{formatValue(average)}</b>
                      <span
                        style={{
                          height: Math.max(2, (average / top) * 78) + "%",
                        }}
                      />
                      <small>
                        {cal.displayDate(date, {
                          month: "short",
                          day: "numeric",
                        })}
                      </small>
                    </button>
                  ))}
                </div>
              </div>
              <p className="workoutPoint" aria-live="polite">
                {cal.displayDate(current.date)} ·{" "}
                {formatValue(current.average) + unit} average ·{" "}
                {count(current.count, "set")}
              </p>
            </>
          ) : (
            <p className="muted">No comparable sets in this month.</p>
          )}
        </div>
      </section>
      <aside className="workoutSessionHistory">
        <h2>Session history</h2>
        {sessions.length ? (
          <table>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Logged sets</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map(({ date, sets }) => (
                <tr key={date}>
                  <td>
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => open(date, exercise.id)}
                    >
                      {cal.displayDate(date, {
                        month: "short",
                        day: "numeric",
                      })}
                    </button>
                  </td>
                  <td>
                    {sets.map((set, i) => (
                      <span key={i}>{formatSet(set)}</span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted">
            No sessions logged for this exercise this month.
          </p>
        )}
      </aside>
    </div>
  );
}
