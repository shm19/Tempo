import { Alert } from "./Feedback";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Mic, FileAudio, Square, X } from "lucide-react";
import { request } from "./api";

function Attachment({ value }: { value: Blob | number }) {
  const [file, setFile] = useState<{ url: string; type: string }>();
  const [error, setError] = useState(false);
  useEffect(() => {
    setFile(undefined);
    setError(false);
    let active = true,
      url = "";
    async function load() {
      const blob =
        typeof value === "number"
          ? await (await request("media/" + value)).blob()
          : value;
      if (active) {
        url = URL.createObjectURL(blob);
        setFile({ url, type: blob.type });
      }
    }
    load().catch(() => setError(true));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [value]);
  return error ? (
    <span>Could not open attachment</span>
  ) : !file ? (
    <span>Loading…</span>
  ) : file.type.startsWith("audio/") ? (
    <audio controls src={file.url} />
  ) : (
    <a href={file.url} target="_blank" rel="noreferrer">
      <img alt="Attached image" src={file.url} />
    </a>
  );
}
export type AttachmentValue = Blob | number;
export function Media({
  values,
  change,
  busy,
}: {
  values: AttachmentValue[];
  change: (v: AttachmentValue[]) => void;
  busy: (b: boolean) => void;
}) {
  const mic = useRef<MediaRecorder | null>(null),
    alive = useRef(true);
  const [pending, wait] = useState(false);
  const [record, setRecord] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      mic.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  function append(blob: Blob) {
    if (!blob.size || blob.size > 20971520) {
      setMessage("Use a nonempty attachment up to 20 MB.");
      return;
    }
    if (values.length >= 32) {
      setMessage("Limit of 32 attachments.");
      return;
    }
    change([...values, blob]);
    setMessage("");
  }
  async function capture() {
    if (pending) return;
    wait(true);
    if (mic.current?.state === "recording") {
      mic.current.stop();
      return;
    }
    let stream: MediaStream | undefined;
    busy(true);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      mic.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        recorder.stream.getTracks().forEach((t) => t.stop());
        if (alive.current) {
          wait(false);
          setRecord(false);
          busy(false);
          append(
            new Blob(chunks, {
              type: recorder.mimeType || chunks[0]?.type || "audio/webm",
            }),
          );
        }
      };
      recorder.start();
      wait(false);
      setRecord(true);
      setMessage("");
    } catch {
      wait(false);
      stream?.getTracks().forEach((t) => t.stop());
      busy(false);
      setMessage(
        "Allow microphone access on localhost or HTTPS, or attach an audio file.",
      );
    }
  }
  const action = record ? "Stop recording" : "Record voice";
  return (
    <div className="media">
      <div className="flex mediaTools" role="group" aria-label="Attachments">
        <button
          type="button"
          className={record ? "danger" : ""}
          title={action}
          aria-label={action}
          data-caption={record ? "Stop" : "Voice"}
          disabled={pending}
          onClick={capture}
        >
          {record ? <Square /> : <Mic />}
        </button>
        {[
          "image/jpeg,image/png,image/webp,image/gif",
          "audio/mpeg,audio/webm,audio/mp4,audio/ogg,audio/wav",
        ].map((accept, i) => (
          <label
            className="file"
            data-caption={i ? "Audio" : "Image"}
            title={i ? "Attach audio" : "Attach image"}
            key={accept}
          >
            {i ? <FileAudio /> : <ImagePlus />}
            <input
              type="file"
              title={i ? "Attach audio" : "Attach image"}
              aria-label={i ? "Attach audio" : "Attach image"}
              disabled={record || pending}
              accept={accept}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) append(f);
                e.target.value = "";
              }}
            />
          </label>
        ))}
      </div>
      {message && <Alert error>{message}</Alert>}
      {values.map((v, i) => (
        <div
          className="attachment flex"
          key={typeof v === "number" ? v : "blob" + i}
        >
          <Attachment value={v} />
          <button
            type="button"
            disabled={record || pending}
            aria-label="Remove attachment"
            onClick={() => change(values.filter((_, j) => j !== i))}
          >
            <X />
          </button>
        </div>
      ))}
    </div>
  );
}
