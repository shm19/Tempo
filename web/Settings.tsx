import { wall, zoneOk, zoneOptions } from "./clock";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, Copy, Download, Plus, Volume2 } from "lucide-react";
import { SegmentedControl } from "./SegmentedControl";
import { EmojiPicker, ListIcon, listOptions } from "./EmojiPicker";
import { useAutosave, type SaveGuard } from "./Autosave";
import { useSettingsWrite } from "./useSettingsWrite";
import { DateTimePicker } from "./DateTimePicker";
import { Dropdown } from "./Dropdown";
import { hasMacNotifications, testMacNotification } from "./macNotifications";
import { priorityOptions } from "./Priority";
import { chime } from "./Reminder";
import { downloadCalendar } from "./calendarExport";
import { SmartListNav } from "./SmartListNav";
import { categoriesOf } from "./expenseData";
import { lengthOk, readLengths, saveLengths } from "./FocusTimer";
import { makeCalendar, calendarOf } from "./calendar";
import { getLists, taskDefaults, type Item, type SmartList } from "./model";
import { preference } from "./preference";
import type { DailyProps } from "./Personal";
import "./Settings.css";

const sections = [
  ["tasks", "Tasks"],
  ["dates", "Calendar & dates"],
  ["focus", "Focus"],
  ["reflect", "Reflect"],
  ["money", "Money"],
  ["notify", "Notifications"],
  ["data", "Data"],
] as const;

const Row = ({
  title,
  help,
  browser,
  stack,
  children,
}: {
  title: ReactNode;
  help?: ReactNode;
  browser?: boolean;
  stack?: boolean;
  children?: ReactNode;
}) => (
  <div className={"setRow" + (stack ? " stack" : "")}>
    <div className="setText">
      <b>
        {title}
        {browser && <span className="device">This browser</span>}
      </b>
      {help && <small>{help}</small>}
    </div>
    {children && <div className="setCtl">{children}</div>}
  </div>
);

function Switch({
  label,
  on,
  change,
}: {
  label: string;
  on: boolean;
  change: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      className="switch"
      role="switch"
      aria-label={label}
      aria-checked={on}
      onClick={() => change(!on)}
    />
  );
}

function Command({
  text,
  copy,
}: {
  text: string;
  copy: (t: string) => Promise<void>;
}) {
  return (
    <code className="cmd">
      <span>{text}</span>
      <button
        type="button"
        className="secondary"
        aria-label={"Copy " + text}
        onClick={() => void copy(text)}
      >
        <Copy />
        Copy
      </button>
    </code>
  );
}

export function Settings({
  calendarId = "",
  today,
  items,
  telegram,
  put,
  help,
  guard,
  smartLists = [],
  changeSmart,
  openSmart,
  newList,
  openLimits,
}: DailyProps & {
  guard?: SaveGuard;
  calendarId?: string;
  smartLists?: SmartList[];
  changeSmart?: (
    next: SmartList[],
    message: string,
    undo?: boolean,
    via?: (next: SmartList[]) => Promise<boolean>,
  ) => void;
  openSmart?: (id: string, editing?: boolean) => void;
  newList?: () => void;
  openLimits?: () => void;
}) {
  const base = preference(items, today);
  const [sound, setSound] = useState(
    localStorage.getItem("tempo-chime") === "on",
  );
  const [lengths, setLengths] = useState(() => {
    const l = readLengths();
    return { focus: String(l.focus), rest: String(l.rest) };
  });
  const [reminder, remind] = useState(base.data.reminder || ""),
    [breaks, interval] = useState(String(base.data.breakMinutes ?? 90));
  const [journalTemplate, template] = useState(base.data.journalTemplate ?? "");
  const [defaults, changeDefaults] = useState(() => taskDefaults(items));
  const lists = getLists(items);
  const defaultList = lists.includes(defaults.defaultList)
    ? defaults.defaultList
    : taskDefaults(items).defaultList;
  const [calendar, chooseCalendar] = useState(() => calendarOf(items));
  const [timeZone, chooseZone] = useState(base.data.timeZone ?? "");
  const zones = useMemo(() => zoneOptions(timeZone), [timeZone]);
  const revision = useMemo(
    () => ({ reminder, breaks, defaults, journalTemplate, calendar, timeZone }),
    [reminder, breaks, defaults, journalTemplate, calendar, timeZone],
  );
  const settings = useSettingsWrite(base, put, help);
  const auto = useAutosave({
    revision,
    guard,
    initial: "id" in base ? base : undefined,
    validate: () =>
      Number.isInteger(+breaks) && +breaks >= 1 && +breaks <= 1440
        ? ""
        : "Choose 1 to 1440 minutes.",
    write: async () => {
      const ok = await settings.write(() => ({
        ...defaults,
        defaultList,
        journalTemplate,
        calendar,
        timeZone,
        reminder,
        breakMinutes: Number(breaks),
      }));
      if (!ok) throw new Error("Could not save settings");
      return settings.current() as Item;
    },
  });
  const [noted, note] = useState(false);
  const [current, setCurrent] = useState<string>(sections[0][0]);
  const locked = useRef(0);
  useEffect(() => {
    const spy = () => {
      if (Date.now() < locked.current) return;
      const root = document.documentElement;
      if (
        root.scrollHeight > window.innerHeight &&
        window.innerHeight + window.scrollY >= root.scrollHeight - 2
      )
        return setCurrent(sections[sections.length - 1][0]);
      let now: string = sections[0][0];
      for (const [id] of sections) {
        const el = document.getElementById("settings-" + id);
        if (el && el.getBoundingClientRect().top < 140) now = id;
      }
      setCurrent(now);
    };
    spy();
    window.addEventListener("scroll", spy, { passive: true });
    return () => window.removeEventListener("scroll", spy);
  }, []);
  const icons = base.data.listIcons || {};
  const shamsi = calendar === "shamsi";
  const categories = categoriesOf(base.data.expenseCategories);
  const openCount = (name: string) =>
    items.filter(
      (x) => x.kind === "task" && !x.data.done && x.data.list === name,
    ).length;
  const changeLength = (key: "focus" | "rest", text: string) => {
    const next = { ...lengths, [key]: text };
    setLengths(next);
    if (lengthOk(Number(next.focus)) && lengthOk(Number(next.rest))) {
      saveLengths({ focus: Number(next.focus), rest: Number(next.rest) });
      note(true);
    }
  };
  const copy = async (t: string) => {
    try {
      await navigator.clipboard.writeText(t);
      help("Copied “" + t + "”");
    } catch {
      help("Could not copy", true);
    }
  };
  return (
    <div className="settingsPage">
      <div className="settingsHead">
        {auto.quiet && noted ? (
          <small className="autoState" role="status">
            <Check />
            Saved
          </small>
        ) : (
          auto.indicator()
        )}
      </div>
      <div className="setGrid">
        <div className="secNav" role="group" aria-label="Settings sections">
          {sections.map(([id, label]) => (
            <button
              key={id}
              aria-current={current === id ? "true" : undefined}
              onClick={() => {
                locked.current = Date.now() + 800;
                setCurrent(id);
                document
                  .getElementById("settings-" + id)
                  ?.scrollIntoView?.({ behavior: "smooth" });
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="sections">
          <section
            className="setSection"
            id="settings-tasks"
            aria-label="Tasks"
          >
            <h2>Tasks</h2>
            <div className="setCard">
              <Row
                title="Default list"
                help="Where new tasks go when you add them outside a list."
              >
                <Dropdown
                  label="Default list"
                  value={defaultList}
                  options={listOptions(lists)}
                  onChange={(defaultList) =>
                    changeDefaults({ ...defaults, defaultList })
                  }
                />
              </Row>
              <Row
                title="Default date"
                help="Typed dates and the date chip still win."
              >
                <Dropdown
                  label="Default date"
                  value={defaults.defaultDate}
                  options={[
                    { value: "none", label: "No date" },
                    { value: "today", label: "Today" },
                    { value: "tomorrow", label: "Tomorrow" },
                    { value: "nextWeek", label: "In 7 days" },
                  ]}
                  onChange={(defaultDate) =>
                    changeDefaults({ ...defaults, defaultDate })
                  }
                />
              </Row>
              <Row
                title="Default priority"
                help="Also used by the CLI and Telegram /add."
              >
                <Dropdown
                  label="Default priority"
                  value={String(defaults.defaultPriority)}
                  options={priorityOptions}
                  onChange={(value) =>
                    changeDefaults({
                      ...defaults,
                      defaultPriority: Number(value),
                    })
                  }
                />
              </Row>
            </div>
            <div className="setCard">
              <div className="subhead">
                <span>Smart lists</span>
                <button
                  type="button"
                  className="ghost"
                  onClick={() =>
                    help(
                      "On Tasks or a list, open Filter, pick a filter, then Save as smart list.",
                    )
                  }
                >
                  How to add one
                </button>
              </div>
              <div className="smartSettings">
                {changeSmart && openSmart && (
                  <SmartListNav
                    items={items}
                    lists={smartLists}
                    today={today}
                    open={(id) => openSmart(id)}
                    edit={(id) => openSmart(id, true)}
                    change={(next, text, undo) =>
                      changeSmart(next, text, undo, async (list) => {
                        const ok = await settings.write(() => ({
                          smartLists: list,
                        }));
                        if (ok) note(true);
                        return ok;
                      })
                    }
                  />
                )}
                {!smartLists.length && (
                  <small>
                    No smart lists. Use Filter, then Save as smart list on
                    Tasks.
                  </small>
                )}
              </div>
              <div className="subhead">
                <span>Lists</span>
                {newList && (
                  <button type="button" className="ghost" onClick={newList}>
                    <Plus />
                    New list
                  </button>
                )}
              </div>
              {lists.map((name, i) => (
                <div className="setItem" key={name}>
                  {
                    <EmojiPicker
                      label={"Change " + name + " icon"}
                      value={Object.hasOwn(icons, name) ? icons[name] : ""}
                      fallback={<ListIcon index={i} automatic />}
                      disabled={settings.busy}
                      onChange={(icon) => {
                        const next = { ...icons, [name]: icon };
                        if (!icon) delete next[name];
                        void settings
                          .write(() => ({ listIcons: next }))
                          .then((ok) => {
                            if (!ok) return;
                            note(true);
                            help("List icon updated");
                          });
                      }}
                    />
                  }
                  <span className="setText">
                    <span>{name}</span>
                    <small>{openCount(name)} open</small>
                  </span>
                </div>
              ))}
            </div>
          </section>
          <section
            className="setSection"
            id="settings-dates"
            aria-label="Calendar and dates"
          >
            <h2>Calendar &amp; dates</h2>
            <div className="setCard">
              <Row
                title="Calendar system"
                help={
                  <>
                    Changes how dates and months show everywhere. Saved dates
                    never change. Today reads{" "}
                    <b>{makeCalendar(calendar).displayDate(today)}</b>
                  </>
                }
              >
                <SegmentedControl
                  label="Calendar system"
                  value={calendar}
                  options={[
                    { value: "gregorian", label: "Gregorian" },
                    { value: "shamsi", label: "Shamsi" },
                  ]}
                  onChange={chooseCalendar}
                />
              </Row>
              <Row
                title="Time zone"
                help={
                  <>
                    Sets what Tempo calls today and now, and when reminders
                    fire. Saved times keep their hour.
                    {(!timeZone || zoneOk(timeZone)) &&
                      " It is " +
                        wall(undefined, timeZone).time +
                        " there now."}
                  </>
                }
              >
                <Dropdown
                  label="Time zone"
                  value={timeZone}
                  options={zones}
                  onChange={chooseZone}
                />
              </Row>
              <Row title="Week starts on" help="Follows the calendar system.">
                <span className="readonly">
                  {shamsi ? "Saturday" : "Monday"}
                </span>
              </Row>
            </div>
          </section>
          <section
            className="setSection"
            id="settings-focus"
            aria-label="Focus"
          >
            <h2>Focus</h2>
            <div className="setCard">
              <Row
                title="Focus length"
                browser
                help="One Pomodoro. Same value as the picker on Focus."
              >
                <label className="num">
                  <input
                    type="number"
                    min="1"
                    max="240"
                    aria-label="Focus length in minutes"
                    value={lengths.focus}
                    onChange={(e) => changeLength("focus", e.target.value)}
                  />
                  min
                </label>
              </Row>
              <Row
                title="Break length"
                browser
                help="The short break after each Pomodoro."
              >
                <label className="num">
                  <input
                    type="number"
                    min="1"
                    max="240"
                    aria-label="Break length in minutes"
                    value={lengths.rest}
                    onChange={(e) => changeLength("rest", e.target.value)}
                  />
                  min
                </label>
              </Row>
              <Row
                title="Suggest a break after"
                help="Focus nudges you to rest after this much focus in a row."
              >
                <label className="num">
                  <input
                    type="number"
                    min="1"
                    max="1440"
                    required
                    aria-label="Suggest a break after minutes"
                    value={breaks}
                    onChange={(e) => interval(e.target.value)}
                  />
                  min
                </label>
              </Row>
            </div>
          </section>
          <section
            className="setSection"
            id="settings-reflect"
            aria-label="Reflect"
          >
            <h2>Reflect</h2>
            <div className="setCard">
              <Row
                title="Journal reminder"
                help={
                  reminder
                    ? "Tempo reminds you at " +
                      reminder +
                      (telegram
                        ? ", in the app and on Telegram."
                        : " while it is open.")
                    : "Off. No journal reminder."
                }
              >
                <DateTimePicker
                  kind="time"
                  label="Journal reminder"
                  value={reminder}
                  onChange={remind}
                  clearable
                />
                {reminder ? (
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => remind("")}
                  >
                    Turn off
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => remind("22:00")}
                  >
                    Use 22:00
                  </button>
                )}
              </Row>
              <Row
                title="Journal template"
                stack
                help="New entries start with this text. Leave it blank for an empty page."
              >
                <textarea
                  aria-label="Journal template"
                  rows={4}
                  value={journalTemplate}
                  placeholder={
                    "What went well today?\n\nWhat would I change tomorrow?"
                  }
                  onChange={(e) => template(e.target.value)}
                />
              </Row>
            </div>
          </section>
          <section
            className="setSection"
            id="settings-money"
            aria-label="Money"
          >
            <h2>Money</h2>
            <div className="setCard">
              <Row
                title="Categories and limits"
                help={
                  <>
                    The categories for Expenses. Add, rename and set monthly
                    limits on Limits.
                    <span className="cats">
                      {categories.map((c) => (
                        <span key={c.name}>
                          {c.icon} {c.name}
                        </span>
                      ))}
                    </span>
                  </>
                }
              >
                {openLimits && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={openLimits}
                  >
                    Open Limits
                    <ArrowRight />
                  </button>
                )}
              </Row>
            </div>
          </section>
          <section
            className="setSection"
            id="settings-notify"
            aria-label="Notifications"
          >
            <h2>Notifications</h2>
            <div className="setCard">
              {hasMacNotifications() && (
                <Row
                  title="Mac notifications"
                  help="Task, habit and journal reminders arrive from the Tempo app, even with its window closed."
                >
                  <button
                    type="button"
                    className="ghost"
                    onClick={testMacNotification}
                  >
                    Send a test
                  </button>
                </Row>
              )}
              <Row
                title="Reminder sound"
                browser
                help="A chime for task reminders while Tempo is open."
              >
                {sound && (
                  <button
                    type="button"
                    className="ghost"
                    onClick={() =>
                      void chime().then((ok) => {
                        if (!ok)
                          help("Audio is unavailable in this browser", true);
                      })
                    }
                  >
                    <Volume2 />
                    Play
                  </button>
                )}
                <Switch
                  label="Reminder sound"
                  on={sound}
                  change={(on) => {
                    setSound(on);
                    localStorage.setItem("tempo-chime", on ? "on" : "off");
                    note(true);
                    if (on)
                      void chime().then((ok) => {
                        if (!ok)
                          help("Audio is unavailable in this browser", true);
                      });
                  }}
                />
              </Row>
              <Row
                title={
                  <>
                    Telegram
                    <span className={telegram ? "badgeOn" : "badgeOff"}>
                      {telegram ? "Connected" : "Not connected"}
                    </span>
                  </>
                }
                stack
                help={
                  telegram
                    ? "Task and journal reminders also arrive in your private chat. Reminders use this Mac's time zone."
                    : "Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID where Tempo starts, then restart Tempo. Reminders use this Mac's time zone."
                }
              >
                {telegram && (
                  <div className="cmds">
                    <Command text="/add Buy coffee" copy={copy} />
                    <Command text="/list Work" copy={copy} />
                    <Command text="/done 12" copy={copy} />
                  </div>
                )}
              </Row>
            </div>
          </section>
          <section className="setSection" id="settings-data" aria-label="Data">
            <h2>Data</h2>
            <div className="setCard">
              <Row
                title="Calendar file"
                help="Open scheduled tasks as an .ics file for another calendar. Notes and attachments stay in Tempo."
              >
                <button
                  type="button"
                  className="secondary"
                  disabled={
                    !items.some(
                      (x) => x.kind === "task" && x.date && !x.data.done,
                    )
                  }
                  onClick={() => {
                    try {
                      downloadCalendar(items, calendarId);
                      help("Calendar download started");
                    } catch {
                      help("Could not download the calendar.", true);
                    }
                  }}
                >
                  <Download />
                  Download .ics
                </button>
              </Row>
              <Row
                title="Backups"
                stack
                help="Everything lives in data/tempo.sqlite3 on this Mac, unencrypted. Take a snapshot with the CLI, run in the Tempo folder, and keep it on another disk."
              >
                <div className="cmds">
                  <Command
                    text="./bin/tempo backup data/snapshot-01.sqlite3"
                    copy={copy}
                  />
                </div>
              </Row>
              <Row
                title="Agent access"
                stack
                help="The CLI reads the same database. Run these in the Tempo folder. The summary leaves out journal text and task names."
              >
                <div className="cmds">
                  <Command text={"./bin/tempo summary " + today} copy={copy} />
                  <Command text="./bin/tempo list task" copy={copy} />
                </div>
              </Row>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
