import { renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useUploads } from "./uploads";

const missing = () => Promise.reject(new Error("Attachment not found"));
function start() {
  let id = 40;
  const upload = vi.fn(async () => new Response(JSON.stringify({ id: ++id })));
  vi.stubGlobal("fetch", upload);
  return { upload, save: renderHook(() => useUploads()).result.current };
}
const receipt = () => new Blob(["receipt"], { type: "image/png" });
afterEach(() => vi.unstubAllGlobals());

it("uploads a file once and reuses it when the save is retried", async () => {
  const { upload, save } = start();
  const file = receipt();
  await expect(
    save([7, file], () => Promise.reject(new Error("Offline"))),
  ).rejects.toThrow("Offline");
  expect(await save([7, file], async (media) => media)).toEqual([7, 41]);
  expect(upload).toHaveBeenCalledTimes(1);
});

it("uploads again when the server no longer has the earlier upload", async () => {
  const { upload, save } = start();
  const file = receipt();
  await save([file], () => Promise.reject(new Error("Offline"))).catch(
    () => {},
  );
  const send = vi.fn(async (media: number[]) =>
    media[1] === 41 ? missing() : media,
  );
  expect(await save([7, file], send)).toEqual([7, 42]);
  expect(send).toHaveBeenCalledTimes(2);
  expect(upload).toHaveBeenCalledTimes(2);
});

it("does not loop when an attachment is really gone", async () => {
  const { save } = start();
  const send = vi.fn(missing);
  await expect(save([7], send)).rejects.toThrow("Attachment not found");
  expect(send).toHaveBeenCalledTimes(1);
});
