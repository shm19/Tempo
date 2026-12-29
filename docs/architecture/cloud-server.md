# Always-on Tempo

Plan for decision 43 (2026-12-29). Tempo runs on a small server only the owner controls, so the Android phone and both Macs open the same data while the main Mac sleeps. Never write the server address, project name, token or any data in this public repo.

```mermaid
flowchart LR
  phone[Android phone] --> net[Tailscale private network]
  mac1[Main Mac] --> net
  mac2[Second Mac] --> net
  net --> serve[Tailscale Serve, HTTPS]
  serve --> tempo[Tempo container, loopback only]
  tempo --> db[(SQLite on the server disk)]
  db -->|daily snapshot| backups[Backups on the main Mac]
```

## Choices

| Part | Choice | Reason |
|---|---|---|
| Server | Google Compute Engine `e2-micro`, Debian, 30 GB standard disk | Runs the existing container; VM and disk are in the free tier in `us-east1`, `us-central1` and `us-west1` |
| Access | Tailscale on every device, Tailscale Serve for HTTPS | No public port, no domain, free for personal use |
| Second lock | `TEMPO_TOKEN` | Already required by the server away from loopback |
| Image | Built for `linux/amd64` on the main Mac and copied over SSH | 1 GB of memory is too little for a Rust build |
| Live data | One copy, on the server | Two writable copies would drift apart |

## Costs

- The VM and disk are free within the limits above. Pick **standard** persistent disk; the default balanced disk is not in the free tier.
- An external IPv4 address is listed at $0.005 an hour, about $3.65 a month. Google does not say clearly whether the free VM includes it, so expect up to that amount.
- The free tier lists 1 GB of outgoing traffic a month. An open window asks for every item each 30 seconds, about 10 KB today and growing with the data. Three devices open 8 hours a day come to roughly 0.9 GB. T97 and T93 come before the move.

## Risks

- Android runs one VPN at a time. While another VPN is on, Tailscale is off and Tempo does not open. If that is a problem in daily use, stop and choose another way in, such as a domain with a sign-in page in front.
- Tailscale and Google Cloud must both work on the networks the owner uses. Check this before any code is written.
- Without internet Tempo does not open, on the Macs too.
- Google could technically read an unencrypted server. The owner accepts this; the objection in decision 21 was to other people on a shared server.
- Tailscale HTTPS publishes the machine name and network name in a public certificate list. Give the server a neutral name.

## Android

- Chrome opens the private HTTPS address and installs it to the home screen as an app. This needs a web app manifest with 192 and 512 pixel icons, which Tempo does not have yet (T250).
- Checked at 375 × 812 on throwaway data on 2026-12-29: all 11 main pages render, the task editor fills the screen and nothing is cut off. Tasks, Food, Workout, Insights and Journal are 13 pixels too wide, the add field is squeezed beside its buttons, and Week is cramped. Touch on a real phone is not checked.
- Reminders in the browser show only while Tempo is open. Telegram reminders already exist and suit the phone (T75).

## Owner steps (T247)

1. Install Tailscale on the Android phone and the main Mac, sign in to the same account, and use both for a day on the usual networks. Stop here if it clashes with another VPN.
2. Create the Google Cloud account and project, and add a budget alert at $1 and $5.
3. Create the VM: `e2-micro`, one of the three regions above, Debian, 30 GB **standard** persistent disk, HTTP and HTTPS traffic not allowed, no snapshot schedule.
4. Open SSH from the Google console, install Tailscale with its official Linux instructions, run `sudo tailscale up --ssh` and approve the server in the browser.
5. In the Tailscale admin page turn on MagicDNS and HTTPS certificates.

## Order of work

1. T247: the owner steps.
2. T97 and T93: compression and unchanged refreshes.
3. T248, T249, T250, T251: remembered sign-in, server image, phone, Mac app.
4. T252: backups, with one restore tested.
5. T253: the move, only on the owner's yes.

## The move and the way back

1. Stop the local service so nothing writes, and take a snapshot.
2. Copy the snapshot to the server and start it. Compare every record and attachment with the snapshot.
3. Open it on the phone and both Macs.
4. Leave the local service stopped and keep its data untouched as the way back.
5. To return: stop the server, copy its newest snapshot to the Mac and start the local service.
