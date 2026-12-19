import { ChevronRight, Pencil, Plus, X } from "lucide-react";
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import type { SaveGuard } from "./Autosave";
import { useCalendar } from "./CalendarContext";
import { Dropdown } from "./Dropdown";
import { Alert, useConfirm } from "./Feedback";
import type { Draft, Item } from "./model";
import { useDialog } from "./useDialog";
import {
  equipmentLabels,
  type Equipment,
  type WorkoutGroup,
  type WorkoutMove,
} from "./workoutData";
import "./WorkoutLibrary.css";

type Props = {
  moves: WorkoutMove[];
  groups: WorkoutGroup[];
  today: string;
  guard?: SaveGuard;
  put: (x: Item | Draft) => Promise<Item>;
};

type GroupEdit = {
  original?: WorkoutGroup;
  name: string;
  moveIds: number[];
  weekdays: number[];
};

const maxMoves = 30;
const equipmentOptions = (Object.keys(equipmentLabels) as Equipment[]).map(
  (value) => ({ value, label: equipmentLabels[value] }),
);

function editGroup(group?: WorkoutGroup): GroupEdit {
  return {
    original: group,
    name: group?.title ?? "",
    moveIds: group?.data.moveIds ?? [],
    weekdays: group?.data.weekdays ?? [],
  };
}

function equalIds(a: number[], b: number[]) {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

function toggle(values: number[], id: number, checked: boolean) {
  return checked ? [...values, id] : values.filter((value) => value !== id);
}

function MoveDialog({
  move,
  moves,
  close,
  save,
}: {
  move?: WorkoutMove;
  moves: WorkoutMove[];
  close: () => void;
  save: (name: string, equipment: Equipment) => Promise<void>;
}) {
  const [name, changeName] = useState(move?.title ?? "");
  const [equipment, changeEquipment] = useState<Equipment>(
    move?.data.equipment ?? "dumbbell",
  );
  const [busy, saving] = useState(false);
  const [error, fail] = useState("");
  const writing = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const dialog = useDialog(nameInput);
  const ask = useConfirm();

  function dismiss() {
    if (writing.current) return;
    if (
      name.trim() === (move?.title ?? "") &&
      equipment === (move?.data.equipment ?? "dumbbell")
    ) {
      close();
      return;
    }
    ask({
      action: "Discard",
      title: "Discard changes to this move?",
      description: "Your saved move library will be kept.",
      accept: close,
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (writing.current) return;
    const title = name.trim();
    if (!title) {
      fail("Enter a move name.");
      return;
    }
    if (
      moves.some(
        (item) =>
          item.id !== move?.id &&
          item.title.toLocaleLowerCase() === title.toLocaleLowerCase(),
      )
    ) {
      fail("A move with this name already exists.");
      return;
    }
    writing.current = true;
    saving(true);
    fail("");
    try {
      await save(title, equipment);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not save the move.");
    } finally {
      writing.current = false;
      saving(false);
    }
  }

  return (
    <dialog
      className="workoutMoveDialog"
      ref={dialog}
      aria-labelledby="workout-move-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <header className="workoutLibHeader">
        <h2 id="workout-move-title">{move ? "Edit move" : "New move"}</h2>
        <button
          type="button"
          className="iconButton"
          aria-label="Close move editor"
          disabled={busy}
          onClick={dismiss}
        >
          <X size={18} />
        </button>
      </header>
      <form onSubmit={submit}>
        <label>
          Move name
          <input
            ref={nameInput}
            value={name}
            onChange={(event) => changeName(event.target.value)}
            maxLength={80}
            placeholder="e.g. Incline push-up"
            disabled={busy}
            required
          />
        </label>
        <Dropdown
          label="Equipment"
          value={equipment}
          onChange={(value) => changeEquipment(value as Equipment)}
          options={equipmentOptions}
          disabled={busy}
        />
        {error && <Alert error>{error}</Alert>}
        <button className="primary" disabled={busy}>
          Save move
        </button>
      </form>
    </dialog>
  );
}

export function WorkoutLibrary({ moves, groups, today, put, guard }: Props) {
  const { weekdayIndexes, weekdayLabels } = useCalendar();
  const labels = weekdayLabels();
  const weekdays = weekdayIndexes(1).map((day, i) => [day, labels[i]] as const);
  const [group, setGroup] = useState<GroupEdit | undefined>(() =>
    groups[0] ? editGroup(groups[0]) : undefined,
  );
  const [move, showMove] = useState<WorkoutMove | "new">();
  const [busy, saving] = useState(false);
  const [error, fail] = useState("");
  const [status, announce] = useState("");
  const writing = useRef(false);
  const ask = useConfirm();
  const orderedMoves = [...moves].sort((a, b) =>
    a.title.localeCompare(b.title),
  );
  const orderedGroups = [...groups].sort((a, b) =>
    a.title.localeCompare(b.title),
  );
  const original = group?.original;
  const dirty =
    !!group &&
    (group.name !== (original?.title ?? "") ||
      !equalIds(group.moveIds, original?.data.moveIds ?? []) ||
      !equalIds(group.weekdays, original?.data.weekdays ?? []));

  function leave(apply: () => void) {
    if (writing.current) return;
    if (dirty)
      ask({
        action: "Discard",
        title: "Discard changes to this workout group?",
        description: "The last saved moves and repeat days will be kept.",
        accept: apply,
      });
    else apply();
  }
  useLayoutEffect(() => {
    if (!guard) return;
    guard.current = leave;
    return () => {
      guard.current = null;
    };
  });

  function select(next: GroupEdit | undefined) {
    leave(() => {
      setGroup(next);
      fail("");
      announce("");
    });
  }

  async function saveGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!group || writing.current) return;
    const title = group.name.trim();
    if (!title || !group.moveIds.length) {
      fail("Name the group and choose at least one move.");
      return;
    }
    if (group.moveIds.length > maxMoves) {
      fail("Choose up to " + maxMoves + " moves.");
      return;
    }
    const conflict = groups.find(
      (entry) =>
        entry.id !== original?.id &&
        entry.data.weekdays.some((day) => group.weekdays.includes(day)),
    );
    if (conflict) {
      const days = weekdays
        .filter(
          ([day]) =>
            conflict.data.weekdays.includes(day) &&
            group.weekdays.includes(day),
        )
        .map(([, name]) => name)
        .join(", ");
      fail(days + " already assigned to " + conflict.title + ".");
      return;
    }
    const scheduleChanged = !equalIds(
      [...group.weekdays].sort(),
      [...(original?.data.weekdays ?? [])].sort(),
    );
    const draft: Draft = {
      kind: "workoutGroup",
      title,
      date: original?.date ?? today,
      data: {
        moveIds: group.moveIds,
        weekdays: group.weekdays,
        repeatFrom:
          original && !scheduleChanged ? original.data.repeatFrom : today,
      },
    };
    writing.current = true;
    saving(true);
    fail("");
    announce("");
    try {
      const result = await put(original ? { ...original, ...draft } : draft);
      setGroup(editGroup(result as WorkoutGroup));
      announce("Workout group saved.");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not save the group.");
    } finally {
      writing.current = false;
      saving(false);
    }
  }

  return (
    <>
      <form className="workoutLibrary" onSubmit={saveGroup}>
        <section aria-labelledby="workout-move-library">
          <header className="workoutLibHeader">
            <h2 id="workout-move-library">Move library</h2>
            <button
              className="secondary"
              type="button"
              onClick={() => showMove("new")}
              disabled={busy}
            >
              <Plus size={15} /> New move
            </button>
          </header>
          <fieldset className="workoutMoves" disabled={busy}>
            <legend>{group ? "Moves in this group" : "Saved moves"}</legend>
            {!orderedMoves.length && <p>Add a move to start your library.</p>}
            {orderedMoves.map((item) => (
              <div key={item.id} className="workoutMoveRow">
                {group && (
                  <input
                    aria-label={"Include " + item.title}
                    type="checkbox"
                    checked={group.moveIds.includes(item.id)}
                    disabled={
                      group.moveIds.length >= maxMoves &&
                      !group.moveIds.includes(item.id)
                    }
                    onChange={(event) =>
                      setGroup({
                        ...group,
                        moveIds: toggle(
                          group.moveIds,
                          item.id,
                          event.target.checked,
                        ),
                      })
                    }
                  />
                )}
                <div className="grow">
                  <strong>{item.title}</strong>
                  <small>{equipmentLabels[item.data.equipment]}</small>
                </div>
                <button
                  type="button"
                  className="iconButton"
                  aria-label={"Edit " + item.title}
                  onClick={() => showMove(item)}
                >
                  <Pencil size={15} />
                </button>
              </div>
            ))}
          </fieldset>
        </section>
        <section
          className="workoutGroupPane"
          aria-labelledby="workout-group-list"
        >
          <header className="workoutLibHeader">
            <h2 id="workout-group-list">Workout groups</h2>
            <button
              className="secondary"
              type="button"
              onClick={() => select(editGroup())}
              disabled={busy}
            >
              <Plus size={15} /> Group
            </button>
          </header>
          {orderedGroups.map((item) => (
            <button
              key={item.id}
              type="button"
              className="workoutGroupRow"
              aria-pressed={item.id === original?.id}
              disabled={busy}
              onClick={() => {
                if (item.id !== original?.id) select(editGroup(item));
              }}
            >
              <span className="grow">
                <strong>{item.title}</strong>
                <small>
                  {item.data.moveIds.length}{" "}
                  {item.data.moveIds.length === 1 ? "move" : "moves"}
                  {item.data.weekdays.length > 0 &&
                    " · " +
                      weekdays
                        .filter(([day]) => item.data.weekdays.includes(day))
                        .map(([, name]) => name)
                        .join(", ")}
                </small>
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
          {!orderedGroups.length && !group && (
            <p>Create a group to plan several moves together.</p>
          )}
          {group && (
            <fieldset className="workoutGroupFields" disabled={busy}>
              <label>
                Group name
                <input
                  value={group.name}
                  maxLength={60}
                  required
                  onChange={(event) =>
                    setGroup({ ...group, name: event.target.value })
                  }
                />
              </label>
              <div>
                <strong>Repeat on</strong>
                <div
                  className="workoutRepeatDays"
                  role="group"
                  aria-label="Repeat on weekdays"
                >
                  {weekdays.map(([day, name]) => (
                    <label key={day}>
                      <input
                        type="checkbox"
                        checked={group.weekdays.includes(day)}
                        onChange={(event) =>
                          setGroup({
                            ...group,
                            weekdays: toggle(
                              group.weekdays,
                              day,
                              event.target.checked,
                            ),
                          })
                        }
                      />
                      {name}
                    </label>
                  ))}
                </div>
                <small>
                  With no repeat days, plan this group one session at a time.
                </small>
              </div>
              {error && <Alert error>{error}</Alert>}
              {status && <small role="status">{status}</small>}
              <div className="flex wrap">
                <button type="submit" className="primary">
                  Save group
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() =>
                    select(original ? editGroup(original) : undefined)
                  }
                >
                  Cancel
                </button>
              </div>
            </fieldset>
          )}
        </section>
      </form>
      {move && (
        <MoveDialog
          move={move === "new" ? undefined : move}
          moves={moves}
          close={() => showMove(undefined)}
          save={async (title, equipment) => {
            const draft: Draft = {
              kind: "workoutMove",
              title,
              date: move === "new" ? today : move.date,
              data: { equipment },
            };
            await put(move === "new" ? draft : { ...move, ...draft });
            showMove(undefined);
          }}
        />
      )}
    </>
  );
}
