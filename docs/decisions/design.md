# Decisions · Look and shared UI

Append-only. The [index](../decisions.md) shows which are still active.

## D3

Preserve the dark three-pane Tempo design with mint accents, quick capture on Today and an inspector. The first run starts empty with the familiar list names. Journal prompts default to 22:00, optional Telegram delivery.

## D7

Use shared components whenever a control or layout repeats or reuse is planned. Check existing components before implementing a new one. Keep appearance, keyboard and touch behavior, and accessible states consistent across screens.

## D22

Paper look (2026-12-18). Of three design concepts (docs/design/concepts: Paper, Aurora, Grid) the owner chose Paper "by far": warm paper tones, ink text, terracotta and olive accents, Fraunces headings with Inter, margin notebook-tab navigation, page-turn transitions, drawn strike-through on done tasks. Paper becomes the target look for the whole app; it is first completed as a comprehensive mockup of every page, then built in rows.

## D24

Sidebar current page (2026-12-19, supersedes the T149 look). On the owner's request the current page uses the soft sidebar fill with a heavier label and no terracotta stripe (T153). Hover on other rows stays lighter than the current page, so the current page always stands out (T164).

## D31

Olive main button (2026-12-29, supersedes the near-black main button). Main buttons, checked boxes and chosen calendar days fill with --olive; chosen pills use the light olive --pick. Black stays for text, underlines and charts. Delete keeps its red-brown. Options in docs/design/mockups/main-button.html.

## D40

Quiet notices and dialogs (2026-12-28). Notices are light paper cards at the bottom right, and dialogs open with no button preselected.
