import type { SaveGuard } from "./Autosave";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { useCalendar } from "./CalendarContext";
import { Dropdown } from "./Dropdown";
import { Alert } from "./Feedback";
import { SegmentedControl } from "./SegmentedControl";
import { useDialog } from "./useDialog";
import { WorkoutLibrary } from "./WorkoutLibrary";
import { WorkoutProgress } from "./WorkoutProgress";
import { minutes, shift, type Draft, type Item } from "./model";
import { weekStart } from "./food";
import {
  bands,
  equipmentLabels,
  exercisesFor,
  isWorkoutDay,
  isWorkoutGroup,
  isWorkoutMove,
  type WorkoutDayData,
  type WorkoutExercise,
  type WorkoutGroup,
  type WorkoutSet,
} from "./workoutData";
import "./Workout.css";

type Props = {
  items: Item[];
  today: string;
  guard: SaveGuard;
  put: (value: Item | Draft, quiet?: boolean) => Promise<Item>;
};
type Tab = "week" | "moves" | "progress";
const tabs = [
  { value: "week", label: "Week" },
  { value: "moves", label: "Moves & groups" },
  { value: "progress", label: "Progress" },
] as const;
const setCount = (day: WorkoutDayData) =>
  day.exercises.reduce((sum, e) => sum + e.sets.length, 0);
const showLoad = (set: WorkoutSet) =>
  set.band ?? (set.load === undefined ? "—" : set.load + " kg");

function SetLog({
  exercise,
  prior,
  completed,
  busy,
  save,
  remove,
  progress,
}: {
  exercise: WorkoutExercise;
  prior?: WorkoutExercise;
  completed: boolean;
  busy: boolean;
  save: (set: WorkoutSet) => void;
  remove: (index: number) => void;
  progress: () => void;
}) {
  const last = exercise.sets.at(-1) ?? prior?.sets.at(-1);
  const [reps, setReps] = useState(last ? String(last.reps) : "");
  const [load, setLoad] = useState(last?.load?.toString() ?? "");
  const [band, setBand] = useState<NonNullable<WorkoutSet["band"]>>(
    last?.band ?? "Medium",
  );
  const usesLoad = exercise.equipment !== "bodyweight";
  return (
    <section className="wkInspector" aria-label="Exercise log">
      <small>Exercise log</small>
      <h2>{exercise.name}</h2>
      <small>
        {equipmentLabels[exercise.equipment]}
        {exercise.equipment === "dumbbell" && " · kg per dumbbell"}
      </small>
      {!!prior?.sets.length && (
        <p className="wkPrevious">
          <b>Last session</b> ·{" "}
          {prior.sets
            .map((set) =>
              usesLoad ? showLoad(set) + " × " + set.reps : set.reps + " reps",
            )
            .join(", ")}
        </p>
      )}
      <table className="wkSets">
        <thead>
          <tr>
            <th scope="col">Set</th>
            {usesLoad && (
              <th scope="col">
                {exercise.equipment === "band" ? "Band" : "Load"}
              </th>
            )}
            <th scope="col">Reps</th>
            <th scope="col">
              <span aria-hidden="true"></span>
            </th>
          </tr>
        </thead>
        <tbody>
          {exercise.sets.map((set, index) => (
            <tr key={index}>
              <td>{index + 1}</td>
              {usesLoad && <td>{showLoad(set)}</td>}
              <td>{set.reps}</td>
              <td>
                {!completed && (
                  <button
                    type="button"
                    className="iconButton"
                    aria-label={"Remove set " + (index + 1)}
                    disabled={busy}
                    onClick={() => remove(index)}
                  >
                    <X size={15} />
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!completed && (
        <form
          className="wkSetForm"
          onSubmit={(event) => {
            event.preventDefault();
            const next: WorkoutSet = { reps: Number(reps) };
            if (exercise.equipment === "dumbbell") next.load = Number(load);
            if (exercise.equipment === "band") next.band = band;
            save(next);
          }}
        >
          <div className="wkSetInputs">
            {exercise.equipment === "dumbbell" && (
              <label>
                Kg per dumbbell
                <input
                  type="number"
                  required
                  min="0"
                  max="150"
                  step="any"
                  value={load}
                  onChange={(event) => setLoad(event.target.value)}
                />
              </label>
            )}
            {exercise.equipment === "band" && (
              <Dropdown
                label="Band resistance"
                disabled={busy}
                value={band}
                options={bands.map((value) => ({ value, label: value }))}
                onChange={(value) => setBand(value as typeof band)}
              />
            )}
            <label>
              Repetitions
              <input
                type="number"
                required
                min="1"
                max="150"
                step="1"
                value={reps}
                onChange={(event) => setReps(event.target.value)}
              />
            </label>
          </div>
          <div className="flex wrap">
            <button className="primary" disabled={busy}>
              Log set
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={progress}
            >
              View progress
            </button>
          </div>
        </form>
      )}
      {completed && (
        <button
          className="secondary wkViewProgress"
          disabled={busy}
          onClick={progress}
        >
          View progress
        </button>
      )}
    </section>
  );
}

function SessionDialog({
  title,
  groups,
  day,
  busy,
  error,
  plan,
  close,
  savePlan,
  saveDuration,
}: {
  title: string;
  groups: WorkoutGroup[];
  day?: WorkoutDayData;
  busy: boolean;
  error: string;
  plan: boolean;
  close: () => void;
  savePlan: (group: string) => void;
  saveDuration: (value?: number) => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const dialog = useDialog(cancel);
  const [group, chooseGroup] = useState(
    day?.rest ? "" : String(day?.groupId ?? groups[0]?.id ?? ""),
  );
  const [duration, setDuration] = useState(day?.duration?.toString() ?? "");
  return (
    <dialog
      ref={dialog}
      className="wkDialog"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="wkBetween">
        <h2>{title}</h2>
        <button
          type="button"
          ref={cancel}
          className="iconButton"
          disabled={busy}
          aria-label="Close workout dialog"
          onClick={close}
        >
          <X size={18} />
        </button>
      </div>
      {error && <Alert error>{error}</Alert>}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (plan) savePlan(group);
          else saveDuration(duration ? Number(duration) : undefined);
        }}
      >
        {plan ? (
          <Dropdown
            label="Workout group"
            value={group}
            options={[
              ...groups.map((g) => ({ value: String(g.id), label: g.title })),
              { value: "", label: "Rest day" },
            ]}
            onChange={chooseGroup}
          />
        ) : (
          <label>
            Duration (minutes, optional)
            <input
              type="number"
              min="1"
              max="600"
              step="1"
              value={duration}
              placeholder="45"
              onChange={(event) => setDuration(event.target.value)}
            />
          </label>
        )}
        <button className="primary" disabled={busy}>
          {plan ? "Save plan" : "Save session"}
        </button>
      </form>
    </dialog>
  );
}

export function Workout({ items, today, put, guard }: Props) {
  const { displayDate, dayOfMonth, weekOffset } = useCalendar();
  const [tab, setTab] = useState<Tab>("week");
  const [day, setDay] = useState(today);
  const [move, setMove] = useState<number>();
  const [dialog, openDialog] = useState<"plan" | "duration">();
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const writing = useRef(false);
  const moves = items.filter(isWorkoutMove);
  const groups = items.filter(isWorkoutGroup);
  const records = items.filter(isWorkoutDay);
  const recorded = new Map(records.map((x) => [x.date, x]));
  const labels = (date: string) =>
    displayDate(date, { weekday: "long", month: "short", day: "numeric" });
  function template(date: string) {
    return groups.find(
      (g) =>
        g.data.repeatFrom <= date &&
        g.data.weekdays.includes(new Date(date + "T12:00").getDay()),
    );
  }
  function workout(
    date: string,
  ): { title: string; data: WorkoutDayData } | undefined {
    const stored = recorded.get(date);
    if (stored) return stored;
    const group = template(date);
    if (!group) return undefined;
    const exercises = exercisesFor(group, moves);
    if (!exercises.length) return undefined;
    return {
      title: group.title,
      data: { groupId: group.id, completed: false, exercises },
    };
  }
  const current = workout(day);
  const workoutData = current?.data;
  const exercise =
    workoutData?.exercises.find((x) => x.moveId === move) ??
    workoutData?.exercises[0];
  const prior =
    exercise &&
    records
      .filter((x) => x.date < day && !x.data.rest)
      .sort((a, b) => b.date.localeCompare(a.date))
      .flatMap((x) =>
        x.data.exercises.filter(
          (e) =>
            e.moveId === exercise.moveId &&
            e.equipment === exercise.equipment &&
            e.sets.length,
        ),
      )
      .at(0);
  const calendarDays = Array.from({ length: 7 }, (_, i) =>
    shift(weekStart(day, weekOffset), i),
  );
  async function store(title: string, data: WorkoutDayData) {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    fail("");
    try {
      const prior = recorded.get(day);
      const draft: Draft = { kind: "workoutDay", date: day, title, data };
      await put(prior ? { ...prior, ...draft } : draft, true);
      openDialog(undefined);
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
      writing.current = false;
    }
  }
  function chooseDay(date: string, exerciseId?: number) {
    if (writing.current) return;
    setDay(date);
    setMove(exerciseId);
    setTab("week");
    fail("");
  }
  function updateSets(sets: WorkoutSet[]) {
    if (!current || !exercise || current.data.completed) return;
    void store(current.title, {
      ...current.data,
      exercises: current.data.exercises.map((e) =>
        e.moveId === exercise.moveId ? { ...e, sets } : e,
      ),
    });
  }
  return (
    <div className="wkPage">
      <SegmentedControl
        label="Workout views"
        value={tab}
        options={tabs}
        disabled={busy}
        onChange={(next) => {
          if (next === tab) return;
          if (guard.current) guard.current(() => setTab(next));
          else setTab(next);
        }}
      />
      {tab === "moves" && (
        <WorkoutLibrary
          moves={moves}
          groups={groups}
          today={today}
          put={put}
          guard={guard}
        />
      )}
      {tab === "progress" && (
        <WorkoutProgress
          days={records}
          moves={moves}
          today={today}
          open={chooseDay}
          initialMove={move}
        />
      )}
      {tab === "week" && (
        <>
          <div className="wkBetween wkWeekHeader">
            <h2>
              {displayDate(calendarDays[0], { month: "short", day: "numeric" })}{" "}
              –{" "}
              {displayDate(calendarDays[6], {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </h2>
            <div className="flex wrap">
              <button
                className="secondary"
                aria-label="Previous week"
                disabled={busy}
                onClick={() => chooseDay(shift(day, -7))}
              >
                <ChevronLeft />
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => chooseDay(today)}
              >
                Today
              </button>
              <button
                className="secondary"
                aria-label="Next week"
                disabled={busy}
                onClick={() => chooseDay(shift(day, 7))}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
          <div className="wkWeek" aria-label="Training week">
            {calendarDays.map((date) => {
              const session = workout(date);
              const training = session && !session.data.rest;
              const status = training
                ? session.data.completed
                  ? "Completed"
                  : setCount(session.data)
                    ? "In progress"
                    : recorded.has(date)
                      ? "Planned"
                      : "Repeats"
                : "";
              return (
                <button
                  type="button"
                  className="wkDay"
                  key={date}
                  aria-pressed={date === day}
                  disabled={busy}
                  onClick={() => chooseDay(date)}
                  aria-label={"Select " + labels(date)}
                >
                  <small>
                    {displayDate(date, { weekday: "short" })}
                    {date === today && " · Today"}
                  </small>
                  <span className="wkDayDate">{dayOfMonth(date)}</span>
                  <b>{training ? session.title : "Rest day"}</b>
                  {status && <small>{status}</small>}
                </button>
              );
            })}
          </div>
          {error && !dialog && <Alert error>{error}</Alert>}
          <div className="wkSplit">
            <section aria-label="Workout for selected day">
              <div className="wkBetween wkDetailHead">
                <div>
                  <small>{labels(day)}</small>
                  <h2>
                    {workoutData && !workoutData.rest
                      ? current.title
                      : "Rest day"}
                  </h2>
                </div>
                {(!workoutData || !setCount(workoutData)) && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => {
                      fail("");
                      openDialog("plan");
                    }}
                  >
                    <Plus size={16} />
                    Plan workout
                  </button>
                )}
              </div>
              {workoutData && !workoutData.rest ? (
                <>
                  <div className="wkExercises">
                    {workoutData.exercises.map((e) => (
                      <button
                        type="button"
                        key={e.moveId}
                        aria-pressed={e.moveId === exercise?.moveId}
                        onClick={() => setMove(e.moveId)}
                        className="wkExercise"
                      >
                        <span>
                          <b>{e.name}</b>
                          <small>{equipmentLabels[e.equipment]}</small>
                        </span>
                        <small>
                          {e.sets.length} set{e.sets.length === 1 ? "" : "s"}
                        </small>
                      </button>
                    ))}
                  </div>
                  <div className="wkBetween wkActions">
                    <small>
                      {workoutData.completed
                        ? "Completed"
                        : setCount(workoutData) +
                          (setCount(workoutData) === 1
                            ? " set logged"
                            : " sets logged")}
                      {workoutData.duration !== undefined &&
                        " · " + minutes(workoutData.duration)}
                    </small>
                    <div className="flex wrap">
                      {workoutData.completed ? (
                        <>
                          <button
                            className="secondary"
                            disabled={busy}
                            onClick={() => openDialog("duration")}
                          >
                            Edit duration
                          </button>
                          <button
                            className="secondary"
                            disabled={busy}
                            onClick={() =>
                              void store(current.title, {
                                ...workoutData,
                                completed: false,
                              })
                            }
                          >
                            Reopen workout
                          </button>
                        </>
                      ) : (
                        <button
                          className="primary"
                          disabled={busy || !setCount(workoutData)}
                          onClick={() => openDialog("duration")}
                        >
                          Finish workout
                        </button>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <p className="wkEmpty">
                  {groups.length
                    ? "No workout planned for this day."
                    : "Create a workout group to plan your first session."}
                  {!groups.length && (
                    <button className="ghost" onClick={() => setTab("moves")}>
                      Moves & groups
                    </button>
                  )}
                </p>
              )}
            </section>
            {exercise && workoutData && (
              <SetLog
                key={day + ":" + exercise.moveId + ":" + exercise.sets.length}
                exercise={exercise}
                prior={prior}
                completed={workoutData.completed}
                busy={busy}
                save={(set) => updateSets([...exercise.sets, set])}
                remove={(i) =>
                  updateSets(exercise.sets.filter((_, index) => index !== i))
                }
                progress={() => {
                  setMove(exercise.moveId);
                  setTab("progress");
                }}
              />
            )}
          </div>
        </>
      )}
      {dialog && (
        <SessionDialog
          title={
            dialog === "plan"
              ? "Plan workout"
              : workoutData?.completed
                ? "Edit workout duration"
                : "Finish workout"
          }
          groups={groups}
          day={workoutData}
          busy={busy}
          error={error}
          plan={dialog === "plan"}
          close={() => {
            fail("");
            openDialog(undefined);
          }}
          savePlan={(id) => {
            if (!id) {
              void store("Rest day", {
                rest: true,
                completed: false,
                exercises: [],
              });
              return;
            }
            const group = groups.find((g) => g.id === Number(id));
            if (!group) return;
            const exercises = exercisesFor(group, moves);
            if (!exercises.length) {
              fail("Add at least one move to this group first.");
              return;
            }
            void store(group.title, {
              groupId: group.id,
              completed: false,
              exercises,
            });
          }}
          saveDuration={(duration) => {
            if (current)
              void store(current.title, {
                ...current.data,
                completed: true,
                duration,
              });
          }}
        />
      )}
    </div>
  );
}
