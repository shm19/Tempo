# Decisions · Platform and data

Append-only. The [index](../decisions.md) shows which are still active.

## D1

Rust backend and single-user SQLite database with configurable path. React, Vite and strict TypeScript for the client. Same-origin production build. Bind locally by default. Remote use requires authentication and a TLS reverse proxy.

## D2

Task, habit, mood, journal, manual activity and focus data use local civil dates. Media stays in the private database. No third-party AI services or remote analytics. Agent summaries exclude private writing by default.

## D4

The owner approved the three additional screen designs and the revised local commit rule. No external remote was named.

## D16

The export.csv import was an example (2026-12-17). The owner shared his shared-expense export only to show the idea; its data does not belong in Tempo. It is used only as test data: a sample of it seeds throwaway test databases for browser checks, never his workspace. The 289 imported purchases stay in his workspace until he asks to remove them (2026-12-17: keep for now), and the planned conversion screen (T110) is dropped. Old "Rent" handling no longer applies.

## D21

Mac only, no shared server (2026-12-18). The owner's only server is shared, and he does not want anyone else able to read his data, which root on a shared host always can. Tempo stays on his Mac: no public deploy, no Android app for now. Next comes a Mac app (Tauri) that runs the Tempo server itself against the local database in data/. The GitHub push (T123) still happens, to a private repo, for the code only; data/ never leaves the Mac. The server deployment rows stay as written for a later own server.

## D30

Public code repo (2026-12-19, supersedes "private repo" in decision 21). The owner chose to push Tempo's code to the public repo github.com/shm19/Tempo. Only code and docs go there; data/ stays git-ignored on the Mac.

## D43

Own cloud server (2026-12-29, supersedes "Mac only" in decision 21). The owner wants Tempo on his Android phone and both Macs while the main Mac sleeps. Decision 21 ruled out a server shared with other people; a server only he controls is fine. Tempo runs on a small Google Cloud VM, reached only through Tailscale, with the access token as a second lock. The server then holds the one live copy and the Mac keeps daily backups. Until he approves the move itself, data/ stays on the Mac. Plan in docs/architecture/cloud-server.md.
