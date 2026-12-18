import { useState } from "react";
import { SmartIcon, smartIconNames } from "./SmartIcon";

export function SaveSmartForm({
  valid,
  save,
  cancel,
}: {
  valid: (name: string) => boolean;
  save: (name: string, icon: string) => void;
  cancel: () => void;
}) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("list-filter");
  const ok = valid(name);
  return (
    <form
      className="saveSmart"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) save(name.trim(), icon);
      }}
    >
      <div className="fhead">
        <span>Save as smart list</span>
      </div>
      <input
        aria-label="Smart list name"
        placeholder="Name"
        maxLength={60}
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="iconPick" role="group" aria-label="Icon">
        {smartIconNames.map((n) => (
          <button
            type="button"
            key={n}
            aria-label={"Icon " + n}
            aria-pressed={icon === n}
            onClick={() => setIcon(n)}
          >
            <SmartIcon name={n} />
          </button>
        ))}
      </div>
      <small>
        {name.trim() && !ok
          ? "Pick a name no other smart list uses."
          : "Shows under Tasks in the sidebar with a count. It holds no tasks of its own."}
      </small>
      <div className="flex">
        <button type="button" className="secondary" onClick={cancel}>
          Cancel
        </button>
        <button className="primary" disabled={!ok}>
          Save
        </button>
      </div>
    </form>
  );
}
