import { expect, it, vi, afterEach } from "vitest";
import { screen, render } from "@testing-library/react";
import { Attention } from "./Attention";
afterEach(() => {
  vi.unstubAllGlobals();
});
it("requests only daily totals and shows the optional local command for empty days", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify([{ app: "Editor", seconds: 75 }])),
    )
    .mockResolvedValueOnce(new Response("[]"));
  vi.stubGlobal("fetch", fetch);
  const { rerender } = render(<Attention date="2026-12-14" />);
  expect(await screen.findByText("1m 15s sampled")).toBeTruthy();
  expect(fetch.mock.calls[0][0]).toBe("/api/attention?date=2026-12-14");
  rerender(<Attention date="2026-12-15" />);
  expect(await screen.findByText("./bin/tempo observe")).toBeTruthy();
  expect(screen.queryByText("Editor")).toBeNull();
});
