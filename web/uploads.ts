import { useCallback, useRef } from "react";
import { upload, UploadInterrupted } from "./api";

export function useUploads() {
  const sent = useRef(new WeakMap<Blob, number>());
  return useCallback(
    async <T>(
      files: (Blob | number)[],
      send: (media: number[]) => Promise<T>,
    ): Promise<T> => {
      async function ids() {
        const media: number[] = [];
        for (const file of files) {
          if (typeof file === "number") {
            media.push(file);
            continue;
          }
          let id = sent.current.get(file);
          if (id === undefined) {
            try {
              id = await upload(file);
            } catch (e) {
              if (e instanceof TypeError)
                throw new UploadInterrupted(
                  "Upload interrupted. Keep this tab open and retry when connected.",
                );
              throw e;
            }
            sent.current.set(file, id);
          }
          media.push(id);
        }
        return media;
      }
      if (files.every((file) => typeof file === "number")) return send(files);
      const reused = files.some(
        (f) => f instanceof Blob && sent.current.has(f),
      );
      const media = await ids();
      try {
        return await send(media);
      } catch (e) {
        if (
          !reused ||
          !(e instanceof Error) ||
          e.message !== "Attachment not found"
        )
          throw e;
        sent.current = new WeakMap();
        return send(await ids());
      }
    },
    [],
  );
}
