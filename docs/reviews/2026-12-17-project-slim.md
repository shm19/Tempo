# Project-slim audit, 2026-12-17

Read-only audit (row T83). M = measured, E = estimated. The live database was read only through one read-only copy; no row contents were printed.

## 1. Summary

Tempo is already lean: almost no dead code, fast tests (vitest 4.9 s M, Rust tests 0.47 s M), endpoints under 2 ms on the real data (M). The wins are about staying fast to change and about the 30 s poll once data grows.

| # | Win | Gain | Risk |
|---|---|---|---|
| 1 | Conditional poll (ETag or `max(version)` check) on `/api/items` | An unchanged poll drops from the whole list (29.8 KB today M, 3.3 MB at year 3 M) to ~100 B (E) | Low–medium |
| 2 | Gzip and long cache for hashed `/assets/*` | ~400 KB less per cold load on a phone (E: 413 KB JS + 63 KB CSS uncompressed, M) | Low |
| 3 | Split the god components `Workspace` (689 lines M), `Editor` (549 M, complexity 66 M), `Planner` (Calendar 480 M) | ~0 lines saved; much easier changes | Medium (UI behaviour) |
| 4 | Owner calls: park pointer spotlight + magnetic buttons, `/api/summary`, maybe Telegram | ~150 lines (E) to ~470 lines plus one dependency (M) | Low with a parked tag |
| 5 | Delete ~9 look-only tests and merge two duplicate clusters | ~90 test lines (M/E) | Low |

## 2. Measurements

### Size (tracked files, lock files excluded)

| Area | Code | Tests |
|---|---|---|
| web TS/TSX | 8,400 M | 2,645 M (13 files, 117 tests) |
| web CSS | 3,884 M | – |
| Rust src/ | 1,402 M | 1,049 M |
| scripts/ (Python, shell) | 210 M | 156 M |
| docs/ | 944 M | – |

Test:code 0.38 without CSS (M). Largest: style.css 923, Planner.css 788, Daily.test 788, main.tsx 771, src/tests.rs 759 (M).

### Hot spots

| Spot | Size / complexity (M) | Verdict |
|---|---|---|
| main.tsx `Workspace` | 689 lines, ~24 useState | SIMPLIFY: move sidebar and list creation, undo stack and shortcuts into their own components and hooks |
| Editor.tsx | 549 lines, complexity 66, 7 kinds | SIMPLIFY: TaskEditor, WritingEditor, RecordEditor over a shared header and autosave |
| Planner.tsx | Calendar 480 + Focus 85 + re-exports | SIMPLIFY: Focus into FocusTimer.tsx, drop barrel exports (lines 17, 643–644), split Month from Day/Week |
| pointer.ts spotlight and magnetic buttons | 90 + ~45 CSS | REMOVE (owner call): document-wide pointermove/scroll listeners run layout reads on every event |
| Counter.tsx count-up | 46 + 18 uses | KEEP unless the owner wants it gone |
| Default list names in web/model.ts:72 and store.rs `new_task` | duplicated list | SIMPLIFY: one source |
| `newTask` vs `store::new_task`, `habitDue` vs SQL in `store::summary` | intentional client/server pairs | KEEP; add one shared test vector for task defaults |
| FocusTimer old-format read, line 48 | 1 line | SIMPLIFY after one release |
| Undo temp tables and restore route | – | KEEP (data safety) |
| Hand-rolled pickers | ~780 + CSS | KEEP (decisions T10, T20, 7) |

### Endpoint timings (real data copy: 130 items, M)

| Endpoint | Size | Cold | Warm | After one POST |
|---|---|---|---|---|
| `/` | 434 B | 3.0 ms | 0.4 ms | – |
| `/api/items` | 29.8 KB | 1.6 ms | 0.6 ms | 0.6 ms |
| `/api/status` | 64 B | 0.4 ms | 0.4 ms | – |
| `/healthz` | 0 B | 0.3 ms | 0.25 ms | – |
| `/api/media/{id}` (synthetic) | 300 KB | – | 1.5 ms | – |

Synthetic 3 years (1,114 journal entries, 5,081 tasks, 300 × 300 KB media, M): `/api/items` 41 ms cold, 16–29 ms warm, 3.31 MB. With 40 parallel `/api/items`, a cheap `/api/status` waited 129 ms (M), so the single DB mutex blocks a little but nothing freezes. `/healthz` takes no lock. Three parallel 20 MB uploads stalled status 7 ms (M).

### Storage

Live DB 90,112 B, 130 items, 0 media (M). Text grows ~1.1 MB/year, media ~27 MB/year at a photo every 4 days (E). The synthetic 3-year DB is 95.6 MB, 94% media (M). `tempo backup` of it took 0.255 s (M). WAL on, cache 2000 pages, mmap 0 (M). `items()` with a kind filter does a full scan instead of using `by_kind_date` (M, EXPLAIN); under 5 ms at this scale.

Live DB `user_version` is 0 (M): the Mac launcher still runs the pre-hardening `bin/tempo`. The first start of the new build stamps it to 1 without touching data.

Tables `attention` (56 rows) and `sample_cursor` are not referenced in `src/` (M). They hold the historical app samples that decision 6 keeps; they are not sent to the client. Keep them.

## 3. Findings and suggestions

### Safe now, no visible change
- Dead CSS: `.pl-row` (Planner.css 29, 232–240), `.moreAt` (Planner.css 486, 605), `.repeatDays` (style.css 851–862), ~25 lines (M).
- Unneeded `export` keywords: `defaultLists`, `blank`, `Capture`, `DailyProps` (0 lines).
- Look-only tests to delete: Daily.test.tsx:56, :736, :346; Planner.test.tsx:242, :282, :639. Trim QuickCapture.test.tsx:45 and TaskActions.test.tsx:145. ~90 lines (M/E).
- Merge duplicate clusters: focus pauses (Planner.test 134, 454, 476, 549), habit eligibility (Daily 385, HabitFields 101 and 127, Planner 181 and 421).
- `items()` split into two queries so the kind filter uses `by_kind_date`.
- `prettier` dev dependency with no config or script: remove if not used by hand.

### Performance and storage
- Conditional poll on `/api/items`. Problem: the whole list every 30 s per open tab; 3.3 MB at year 3 (M). Result: ~100 B per unchanged poll (E). Needs a test that the conditional response equals the full one and changes on save, delete, restore and a bot or CLI write.
- Gzip and `Cache-Control: immutable` for `/assets/*` via tower-http. Problem: 476 KB uncompressed on every cold load (M). Result: ~70% less (E).
- Later, not now: leave journal bodies and old done tasks out of the list (~70% smaller, E; touches search); move media out of SQLite before ~1 GB (high risk migration); `mmap_size` and `PRAGMA optimize` (marginal).

### Needs the owner's call
1. Remove the cursor spotlight and magnetic primary buttons (T35, T36)? Recommend yes, tag `parked/motion-pointer`. Loses the card glow and the 9 px lean. Saves ~135 lines (E) and layout reads on every pointer move.
2. Drop `/api/summary`? Recommend yes; `tempo summary` covers T76. Loses HTTP access to summaries for remote agents. ~15 lines (M).
3. Keep Telegram on the server? T75 has never been verified live. If you will not configure a bot, park it with a tag: −231 code, −93 tests (M), `ureq` and its TLS stack go; the `bot` table stays. Loses capture, list, done and reminders from Telegram, and reminders while the browser is closed. Recommend keep if you plan to use reminders.
4. Keep count-up numbers (T33)? Recommend keep.
5. Delete the look-only tests above? Recommend yes.

## 4. Steps

| Group | Files | Change | Saves | Risk | Guarded by | Parallel |
|---|---|---|---|---|---|---|
| A. Test and CSS cleanup | web/*.test.tsx, Planner.css, style.css | Delete look-only tests, merge clusters, dead CSS, drop stray exports | ~115 lines (M/E) | Low | Remaining vitest, lint | Yes |
| B. Static assets | src/server.rs, Cargo.toml | tower-http compression + cache header for /assets | +~10 lines | Low | Rust header test; browser load check | Yes |
| C. Conditional poll | src/server.rs, src/store.rs, web/api.ts, web/main.tsx | ETag/version check, 304 when unchanged | +~40 lines (E) | Medium | New equality and invalidation tests; reviewer checks bot/CLI writes invalidate | After B (same server.rs) |
| D. Kind-filter index | src/store.rs | Two queries in `items()` | ~0 | Low | Rust tests, EXPLAIN test | After C (same store.rs) |
| E. Component splits | web/main.tsx, Editor.tsx, Planner.tsx, FocusTimer.tsx | Extract hooks and editors, no behaviour change | ~0 | Medium | Daily and Planner tests; browser check of every page | Yes, but alone in those files; not with A on the same test files |
| F. Owner removals | pointer.ts + CSS, server.rs summary route, bot.rs | Only what the owner approves; tag first | 15–470 lines | Low | lint, tests | After B/C for server.rs |

Verify after each group: `npm run ci`, `python3 tests/backup.py`, re-time `/api/items` and a cold load, and open Today, Journal (with an attachment) and Calendar in the browser.

## 5. Guardrails
- Never delete user data; removed features keep their tables and settings.
- `git tag parked/<feature>` before removing a feature; record it in docs/decisions.md.
- The conditional or cached poll must equal the full response; test invalidation on every write path.
- No tests of look (CSS, sizes, copy) and no duplicate tests; add this line to CLAUDE.md.

## 6. Not measured
- Client parse and render time of a 3.3 MB list; runtime cost of motion code in a browser.
- Real network, multiple devices, slow disks, real photos (synthetic blobs are random).
- A live Telegram cycle (not configured).
- Python tests `tests/weekly.py` and `tests/release_mac.py` were not run.
- CSS rules unreachable by selector combination; only class names were checked.
