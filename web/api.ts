import type { Item, Draft } from "./model";
export class UploadInterrupted extends Error {}
export class ConflictError extends Error {}
export function token() {
  return sessionStorage.getItem("tempo-access") || "";
}
export async function request(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  headers.set("X-Tempo", "1");
  if (token()) headers.set("Authorization", "Bearer " + token());
  const response = await fetch("/api/" + path, {
    ...options,
    headers,
    cache: "no-store",
  });
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event("locked"));
    const info = await response.json().catch(() => null);
    if (response.status === 409)
      throw new ConflictError(
        info?.error || "This item changed on another device.",
      );
    throw new Error(info?.error || "Request failed (" + response.status + ")");
  }
  return response;
}
export async function list(): Promise<Item[]> {
  return (await request("items")).json();
}
export async function write(x: Item | Draft): Promise<Item> {
  const url = "id" in x ? "items/" + x.id : "items";
  return (
    await request(url, {
      method: "id" in x ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(x),
    })
  ).json();
}
export async function upload(blob: Blob): Promise<number> {
  if (blob.size > 20 * 1024 * 1024)
    throw Error("Choose an attachment under 20 MB.");
  const result = await request("media", {
    method: "POST",
    body: blob,
    headers: { "Content-Type": blob.type.split(";")[0] },
  });
  return (await result.json()).id;
}
