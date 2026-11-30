# FrameFlow AE 2.5

[![Validate and package FrameFlow](https://github.com/NasaatR/FrameFlow-AfterEffects/actions/workflows/validate.yml/badge.svg)](https://github.com/NasaatR/FrameFlow-AfterEffects/actions/workflows/validate.yml)
![Version](https://img.shields.io/badge/version-2.5.7-171717)
![Target](https://img.shields.io/badge/After%20Effects-25.x%E2%80%9327.x%20%C2%B7%20CEP%2012-292929)
![UI](https://img.shields.io/badge/UI-Monochrome%20R%3DG%3DB%20%C2%B7%20WCAG%202.2%20AA-292929)

Compact CEP 12 timeline command panel for Adobe After Effects 25.x–27.x (menu title **FrameFlow 2.5**, current release **2.5.7**).

**[Инструкция на русском](README_RU.md)** · **[Interactive Browser Demo](PREVIEW.html)** · [Changelog](CHANGELOG.md) · [Handoff & Architecture](HANDOFF.md) · [KBar Setup](docs/KBAR.md)

## Overview

FrameFlow keeps the native After Effects timeline as the single source of truth while giving motion designers one-click directional shifts, gap closing, interval edits, arrangement layouts, and precomp conflict inspection around the AE playhead (`CTI`). No duplicate timeline, layer list, network calls, or runtime dependencies are installed on the artist workstation.

## Interactive Preview & Visual Verification

- **[PREVIEW.html](PREVIEW.html):** Self-contained single-file browser demo of the real panel UI (`2.5.7`, no After Effects required) for testing Dark/Light monochrome themes, `Ctrl/Cmd+K` Command Palette, smart step expressions, and Settings snapshot diffing offline.
- **Headless Chromium Captures (`tools/browser-check.cjs`):** Runs `31` automated layout, focus, and contrast checks across `320×280`, `360×290`, `650×290`, and `820×560` viewports (including `48 px` font stress tests and Russian localization) and writes `11` verification screenshots (`main-dark.png`, `main-russian.png`, `plan-dark.png`, `arrange-policy.png`, `arrange-plan.png`, `arrange-russian.png`, `hierarchy-conflicts.png`, `settings-light.png`, `settings-wide-dark.png`, `accent-popover-dark.png`, `custom-commands-russian.png`) into `artifacts/` (also uploaded by CI).

## Features

- **Core Timing (`Auto` / `Selected` / `All`):** Five modes (`Layers + Keys`, `In/Out`, `Layers`, `Keys`, `Sel. Keys`) with **Before − / +** and **After − / +** actions. A key at the exact cursor belongs to **After**. Optional **Preview** builds an in-panel plan with lazy target details and a two-minute staleness guard.
- **Safety & Conflict Recovery:** Strict preflight checks locked targets, key collisions/order flips (offering a one-time *Preview without conflicting layers*), exhausted media/precomp handles (*Keep This Layer* by default or *Cancel All*), and source/instance Protected Regions. Writes execute in one AE Undo group.
- **Time & Arrange Tools:** Inline **Time** (`Insert Time`, `Remove Time`, `Marker reference`, `Inspect precomps`, `Measure selection`, `Range from cursor`, `Offset counter`, `Save current step`) and **Arrange** (`Align In`, `Align Center`, `Align Out`, `Stagger`, `Sequence` with `≥ 0` gap, quick-step chips, smart unit expressions, live seconds readout, and `Top → Bottom` / `Bottom → Top` / `Start Time` order).
- **Nested Analysis & Key Labels:** Read-only hierarchy inspector (`Inspect precomps`) detects shared sources, external uses, FPS mismatches, Stretch, Time Remap, active proxies, locked layers, and protected regions across depths (`0`, `1`, `−1`). Label filters protect or target AE label IDs `0–16`.
- **Smart Step Input:** Accepts integers (`1–1000000`), arithmetic (`(24 + 6) / 2`), units (`0.5s`, `250ms`, `1m`, `18fr`), or timecode (`00:00:01:06`), commits valid expressions on `Enter` or `blur`, displays live seconds, and pairs `½ s` / `1 s` buttons, Quick Steps, and a `1–120` slider.
- **Neutral Monochrome & WCAG 2.2 AA:** Pure `R=G=B` palette across Dark, Light, and live **Follow AE** (`ThemeColorChanged`), with `≥ 3:1` control-border contrast, `≥ 4.5:1` text contrast, `≥ 24 px` targets, `role="switch"` toggles, unbounded sizing inputs, a themed accent popover (**HEX / RGB / HSL / Tone**), WAI-ARIA tabs, keyboard-scrollable Help/Plan dialogs, and `320×280` reflow safety.
- **Quick Command Palette & Bilingual Shortcuts:** `Ctrl/Cmd+K` or `/` opens a live bilingual (`EN` + `RU`) command palette with fuzzy matching, session frecency, shortcut badges, and `Shift+Enter` previewing; physical `KeyboardEvent.code` bindings keep shortcuts working under both English and Russian keyboard layouts.

## Settings Snapshot & Defaults (`Settings → Data`)

| Action | Scope | What it does |
| --- | --- | --- |
| **Copy / Paste appearance** | `v1` appearance only | Shares neutral theme, font, sizing, accent, motion, and contrast JSON with live pre-flight diff preview and zero timing changes |
| **Copy / Paste settings** | Full or partial `v4` / `v1–v3` | Copies or pastes versioned snapshots with explicit units (`px`, `ms`, `frames`), live pre-flight diff (`Merge changed` / `Replace all`), schema migration (`v1–v3 → v4`), and zero paths/secrets |
| **Export / Import JSON** | Full / partial `v4` / `v1–v3` | Saves or loads a `.json` snapshot file (`≤ 20 KB`) with exact change count feedback |
| **Save current / pasted as defaults** | Local baseline | Stores custom local defaults (`frameflow.customDefaults.v1`); slider double-click, tab resets (with modified counters), and `Factory defaults` immediately reflect them |
| **Export / Factory defaults** | Baseline backup / reset | Exports active defaults JSON or restores built-in factory values |

**Copy / Paste workflow:** Pasting a full snapshot or a partial JSON snippet (such as `{"frames": 24, "spacing": 0}`) opens a live pre-flight diff summary before applying. Partial payloads automatically default to **Merge changed** (leaving unrelated preferences intact), while full snapshots or explicit **Replace all** apply the entire schema cleanly; pressing `Esc` on invalid JSON clears the bad draft without closing Settings.

## Shortcuts & Controls

*(Action shortcuts bind physical `KeyboardEvent.code` keys and work identically in both English and Russian keyboard layouts.)*

| Input | Action |
| --- | --- |
| `Ctrl/Cmd+K` or `/` | Open Quick Command Palette (`Enter` runs · `Shift+Enter` previews shift/gap) |
| `1–8` | Select Quick Step slot |
| `[` / `]` · `Shift` | Decrease / increase frame step by `1` (`Shift`: `10`) |
| `M` / `S` | Cycle Shift Mode / Layer Scope |
| `P` / `G` / `T` / `A` | Toggle Preview / Close Gap / Time / Arrange |
| `R` / `,` / `?` | Refresh AE / Open Settings / Open Help |
| `ArrowLeft` / `Right` / `Home` / `End` | Navigate segments, Quick Steps, swatches, and Settings tabs |
| `Esc` | Revert invalid draft/JSON, then close popover, dialog, palette, inline tools, or plan |
| **Step / Arrange fields** | `Enter` or `blur` evaluates math/units · `↑`/`↓` or wheel steps `±1` (`Shift`: `±10`) |
| **Any slider** | Double-click track/thumb (or click Reset button) to restore default; numeric inputs preserve text selection |
| **`Shift`-click arrow button** | One-time previewed shift (evaluated at active comp FPS) without changing saved step |

## Install & Build

**Install in After Effects:**
1. Quit After Effects and extract the full `FrameFlow_AE_2.5.7.zip` archive.
2. Run `install/Install-Windows.cmd` or `install/Install-macOS.command` (backs up prior versions and enables CEP 12 unsigned panels for the current account).
3. Launch AE and open **Window → Extensions (Legacy) → FrameFlow 2.5**. Verify panel `2.5.7`, kernel `2.5.7`, and `ready` in **Report**.

**Local Maintainer Commands (Node ≥ 20, Python 3):**
```sh
node tools/build.cjs                             # Compile ES3 host (extension/jsx/host.jsx)
node tools/check.cjs                             # Run Acorn ES3 gate + 327 unit/host/DOM tests
node tools/preview.cjs                           # Rebuild standalone demo PREVIEW.html
node tools/browser-check.cjs                     # Run 31 Chromium UI/a11y checks + screenshots
python3 tools/package.py --output-dir artifacts  # Verify & package release ZIP + checksums
```

## Verified Checks

| Layer | Command | Scope & Status |
| --- | --- | --- |
| **Source, ES3 & Runtime** | `node tools/check.cjs` | Strict Acorn ES3 + reserved-identifier check (`extension/jsx/host.jsx`, `src/**/*.jsxinc`), pure timing math, host/nested/label/interval/arrange simulations, listener lifecycle, snapshot diff/merge, i18n parity, and simulated DOM (`327` passed, `0` failed) |
| **Chromium UI & WCAG 2.2 AA** | `node tools/browser-check.cjs` | Headless Chromium (`31` passed, `0` failed, `0` console/page errors) across `320×280`, `360×290`, `650×290`, `820×560`, EN/RU, RU-layout shortcuts, Command Palette (`320×280` at `48 px` font), Paste Merge/Diff, `R=G=B` contrast (`≥ 4.5:1` text, `≥ 3:1` borders), `≥ 24 px` targets, WAI-ARIA tabs, popover focus, and Help scroll |
| **Package & Checksums** | `python3 tools/package.py --output-dir artifacts` | Manifest version/range (`AEFT [25.0,27.99.99]`, `CSXS 12.0`), checksum integrity ([CHECKSUMS.sha256](CHECKSUMS.sha256)), installable ZIP round-trip, and tracked report ([VERIFICATION.json](VERIFICATION.json)) |
| **Native After Effects** | Manual host check | Live execution inside AE 25–27 on Windows/macOS, native Undo/Redo, OS clipboard, and OS installers are verified separately via [docs/AE_SMOKE_TEST_RU.md](docs/AE_SMOKE_TEST_RU.md) |
