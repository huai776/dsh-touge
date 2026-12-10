# Changelog

All notable changes to `dsh-touge` are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] — 2026-12-10

First public release.

### Added

- **Sidebar panel** (`main` key + `sidebar.panellist` entry) and the same page
  under Settings, so the panel survives a sidebar that hides panels.
- **Top login row**: phone + password, gated — nothing else on the page renders
  until the platform accepts the session. The phone prefills from config; the
  password is never stored or echoed.
- **Lab homeworks**: per-homework progress bars, deadlines, expandable challenge
  lists, and a detail pane with the statement, multiple-choice questions with
  the submitted answers, and the code files the platform holds (copy + expand).
- **Programming assignments**: discovered by scanning the homework-id window
  (the platform has no list endpoint), rendered one row per assignment with
  status, progress `x/y`, and time left.
- **一键完成 (Finish them)**: builds the unfinished list and hands it to a new
  session, which solves lab homeworks with `educoder_sweep`/`educoder_homework`
  and programming assignments with the `educoder-kit` CLI.
- **Daily check**: a time-of-day control wired into DSH's schedule service; it
  adjusts an existing 头歌 task when one exists and only reports, never submits.
- **Skeleton detection**: a file still holding the platform template is called
  out above the code block instead of looking like a broken panel.

### Notes

- Published as the npm package `dsh-touge` (`dsh plugin add dsh-touge`), and
  installable straight from source with
  `dsh plugin add github:huai776/dsh-touge`.
- Nine same-origin routes under `/dsh-touge/*`; the browser never talks to
  educoder.net directly.
- The session cache is shared with the `educoder-lab` CLI and `dsh-educoder`
  (`~/.educoder/session.json`, mode 0600).