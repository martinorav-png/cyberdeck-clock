# Cyberdeck clock — handoff

Updated 2026-11-04. Owner: Martin Orav. This file summarizes the setup chat;
it does not reproduce the entire conversation or its attachments.

## Purpose and preferences

Build a portable Raspberry Pi cyberdeck for lightweight coding and GitHub
work, with a browser clock/calendar as a design workshop project.
Martin asked for simple, understandable code and explanations of what each
part does. Keep the learning aspect visible even as the design develops.

The cyberdeck uses a small display, Bluetooth keyboard, portable power, and
a planned custom enclosure with a hinged keyboard panel. A finished enclosure
or field-tested portable build has not been verified.

## Teacher's brief

The workshop explores a browser-based clock/calendar made with code.
Homework: continue the existing clock, mainly experimenting with CSS colours,
layout, shapes, and animation. Keeping the existing JavaScript functionality
is explicitly acceptable. Experimentation matters; polish is not required.

An earlier task was to choose an interesting example of how data is shown,
mapped, sorted, or interpreted, then analyse it and explain the choice.
The example may use time, space, images, sound, or any other data and need
not be a clock. No completed example analysis is recorded in this handoff.

Teacher's starter: https://github.com/oliverudekyll/dt-meistriklass-26_27-1
Starting branch: `tund-1`. Its starter commit was `9df85d0`.
The teacher points to https://www.w3schools.com/css/ for CSS properties.

## Repository and current app

- Martin's private repository: https://github.com/martinorav-png/cyberdeck-clock
- Public clock URL: https://martinorav-png.github.io/cyberdeck-clock/
- GitHub Pages uses `.github/workflows/pages.yml` to deploy `index.html` and
  `assets/` when website files change on `main`, or on manual dispatch. The
  repository remains private; handoff notes are excluded from the site.
- Main development branch: `main`.
- Pi checkout: `/home/martin/Projects/cyberdeck-clock`.
- Codex app remote project label: `clock`; host: `Cyberdeck Pi`.
- Mac checkout: `/Users/martin/Documents/ChatGPT/cyberdeck/clock`.
- The Mac checkout has Martin's repo as `origin` and the teacher's as `upstream`.
- The Pi checkout has Martin's repo as `origin`.
- Latest application commit when checked: `fdaa74f`, "Restyle the clock as a
  RobCo terminal." The Pi clone was clean and matched GitHub at that commit.
- An earlier experiment, `925c3fc`, made a simple dark clock with white
  numbers and green seconds and introduced `LEARNING.md`.

Current app: green terminal-style clock with local VT323 font, a Vault Boy
image mask, date in Estonian, a typed boot sequence, and CRT-style visual
effects. `boot.js` checks reduced-motion preference. This was inspected in
the source; the latest version has not been visually tested on the Pi here.

Files:

- `index.html`: page structure, clock/date elements, boot overlay.
- `assets/styles/style.css`: current RobCo layout, colours, and effects.
- `assets/styles/fonts.css`: local font declarations.
- `assets/scripts/script.js`: fills the date/time elements and updates them.
- `assets/scripts/time.js`: teacher's `TIME` API, events, and simulation options.
- `assets/scripts/utilities.js`: `pad()` for leading zeros.
- `assets/scripts/boot.js`: startup typing sequence.
- `README.md`: teacher's TIME API reference, including URL test parameters.
- `LEARNING.md`: beginner explanations of the earlier simple version;
  parts of its CSS explanation no longer describe the current design.

There is no package manifest or build step. A local preview can be started
from the repository with:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

On the Pi, its browser can open `http://127.0.0.1:8000/`. Preview-server startup
on the Pi and any kiosk/autostart configuration remain unverified.
The original simple version was browser-tested on the Mac at 1024 × 600
and at 320 pixels wide, with updating time and no console errors.

## Verified Pi access and baseline

Verified over SSH on 2026-11-03:

- Login: `martin@cyberdeck.local`; hostname: `cyberdeck`.
- Hardware: Raspberry Pi 4 Model B Rev 1.5.
- OS identification: Debian GNU/Linux 13 (trixie), 13.7; architecture: aarch64.
- RAM: 3.7 GiB total. Root filesystem: 57 GiB total, 47 GiB available at check.
- Git 2.47.3, Python 3.13.5, Node.js v20.19.2, npm 9.2.0.
- `gh` authenticated as `martinorav-png`; private clone succeeded.
- Git identity configured as Martin Orav with the intended artun.ee email.
- `tmux` is present. `nvim` was not found on the noninteractive SSH PATH.
- `vcgencmd get_throttled` returned `throttled=0x0`; temperature was 51.1 °C.
  These are snapshots, not an ongoing power or temperature guarantee.
- Password-free SSH and temporary-file write/read/delete succeeded.

Codex CLI 0.166.0 is installed at `/home/martin/.local/bin/codex` and is
available in the remote login shell. Device-code sign-in was completed;
`codex login status` returned `Logged in using ChatGPT`.
Martin confirmed the app's native SSH connection and remote project addition;
the app's project listing independently confirmed the remote path above.

An initial "Login required" dialog persisted after sign-in because an
existing remote server had started before login completed. That process
used `/home/martin/.codex`. After it was gracefully stopped and Martin
reconnected, he confirmed the app was connected. No additional sign-in
was needed. Recheck current state before applying this remedy again.

From the Mac, the project-local SSH configuration is:
`/Users/martin/Documents/ChatGPT/cyberdeck/ssh_config`.
It uses the Mac's existing SSH identity and strict checking of saved Pi host
keys. This Mac path is not a file on the Pi. Remote project chats already
run on the Pi; inspect `hostname` and `pwd` when uncertain.

## Hardware reports and remaining work

- Display: Waveshare 7-inch touchscreen, reported resolution 1024 × 600;
  exact model and wiring are unknown.
- Keyboard: FINTIE Bluetooth keyboard; paired/working in the earlier setup,
  but reconnect-after-reboot has not been verified.
- Power: Baseus power bank with a replacement USB-C cable that reportedly
  resolved earlier undervoltage. Preserve the known-working cable.
- Storage: reported 64 GB microSD. Backup status is unknown.
- Enclosure, component mounting, ventilation, cable routing, and keyboard
  hinge are still planning items unless Martin supplies new evidence.
- During this session Martin reported a visible desktop but unresponsive
  touchscreen/keyboard input. He then got the Pi online. The input problem
  has not been diagnosed or confirmed fixed. Do not assume a driver cause.
- A commit/push originating on the Pi was not yet demonstrated before this
  handoff was prepared; only GitHub login and clone were verified.

The app connection is working. No new design change or hardware fix is
currently authorized merely by these notes; follow Martin's next request.
