import { Alert } from "./Feedback";
import { useEffect, useRef, useState } from "react";
import { Expand, ImagePlus, Mic, FileAudio, Square, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useDialog } from "./useDialog";
import "./Media.css";

function PhotoViewer({ url, close }: { url: string; close: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const dialog = useDialog(closeButton);
  return createPortal(
    <dialog
      ref={dialog}
      className="photoViewer"
      aria-label="Photo preview"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="photoViewerHeader">
        <h2>Photo preview</h2>
        <button
          ref={closeButton}
          type="button"
          aria-label="Close photo preview"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <div className="photoViewerCanvas">
        <img alt="Attached image" src={url} />
      </div>
    </dialog>,
    document.body,
  );
}
import { request } from "./api";

function Attachment({
  value,
  remove,
  disabled,
}: {
  value: Blob | number;
  remove: () => void;
  disabled: boolean;
}) {
  const [file, setFile] = useState<{ url: string; type: string }>();
  const [error, setError] = useState(false);
  const [viewing, view] = useState(false);
  useEffect(() => {
    setFile(undefined);
    setError(false);
    view(false);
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
    load().catch(() => {
      if (active) setError(true);
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [value]);
  const photo = file?.type.startsWith("image/");
  return (
    <div className={photo ? "attachment photoAttachment" : "attachment"}>
      {error ? (
        <span>Could not open attachment</span>
      ) : !file ? (
        <span role="status">Loading…</span>
      ) : photo ? (
        <>
          <button
            type="button"
            className="photoThumbnail"
            aria-label="Open photo preview"
            onClick={() => view(true)}
          >
            <img alt="Attached image" src={file.url} />
            <span className="photoExpand" aria-hidden="true">
              <Expand />
            </span>
          </button>
          {viewing && <PhotoViewer url={file.url} close={() => view(false)} />}
        </>
      ) : file.type.startsWith("audio/") ? (
        <audio controls src={file.url} />
      ) : (
        <span>Unsupported attachment</span>
      )}
      <button
        type="button"
        className="attachmentRemove"
        disabled={disabled}
        aria-label="Remove attachment"
        onClick={remove}
      >
        <X />
      </button>
    </div>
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
      {values.length > 0 && (
        <div className="attachmentGallery">
          {values.map((v, i) => (
            <Attachment
              value={v}
              key={typeof v === "number" ? v : "blob" + i}
              disabled={record || pending}
              remove={() => change(values.filter((_, j) => j !== i))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
