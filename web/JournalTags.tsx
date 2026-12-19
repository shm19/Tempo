import { useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import "./JournalTags.css";

const tagLimit = 12;
const tagLength = 32;

export function JournalTags({
  tags = [],
  known = [],
  change,
}: {
  tags?: string[];
  known?: string[];
  change: (tags: string[]) => void;
}) {
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const messageId = useId();
  const listId = useId();
  const taken = new Set(tags.map((tag) => tag.toLowerCase()));
  const full = tags.length >= tagLimit;
  function add(refocus = true) {
    const next = value
      .replace(/^\s*#+/, "")
      .trim()
      .normalize("NFC");
    if (!next || full) return;
    if ([...next].length > tagLength || /\p{Cc}/u.test(next)) {
      setMessage("Use up to 32 characters per tag, without line breaks.");
      return;
    }
    if (tags.some((tag) => tag.toLowerCase() === next.toLowerCase())) {
      setMessage("This tag is already on the entry.");
      return;
    }
    change([...tags, next]);
    setValue("");
    setMessage("");
    if (refocus && tags.length < tagLimit - 1) field.current?.focus();
  }
  return (
    <div className="journalTags" role="group" aria-label="Journal tags">
      {tags.length > 0 && (
        <ul className="journalTagChips">
          {tags.map((tag, index) => (
            <li key={tag} className="journalTagChip">
              <span>#{tag}</span>
              <button
                type="button"
                aria-label={"Remove tag " + tag}
                onClick={() => {
                  change(tags.filter((_, i) => i !== index));
                  setMessage("");
                }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="journalTagInput">
        <input
          ref={field}
          aria-label="New tag"
          aria-describedby={message || full ? messageId : undefined}
          placeholder="Add a tag"
          value={value}
          disabled={full}
          onChange={(event) => {
            setValue(event.target.value);
            setMessage("");
          }}
          list={listId}
          onBlur={() => add(false)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              add();
            } else if (event.key === "Backspace" && !value && tags.length) {
              change(tags.slice(0, -1));
              setMessage("Removed tag " + tags[tags.length - 1]);
            }
          }}
        />
        <datalist id={listId}>
          {known
            .filter((tag) => !taken.has(tag.toLowerCase()))
            .map((tag) => (
              <option key={tag} value={tag} />
            ))}
        </datalist>
        <button
          type="button"
          className="secondary"
          onClick={() => add()}
          disabled={full || !value.trim()}
        >
          <Plus size={15} aria-hidden="true" /> Add tag
        </button>
      </div>
      <small className="journalTagMessage" id={messageId} role="status">
        {full ? "12 tags maximum per entry." : message}
      </small>
    </div>
  );
}
