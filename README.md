# FrameFlow AE 2.6.0

[![Validate and package FrameFlow](https://github.com/NasaatR/FrameFlow-AfterEffects/actions/workflows/validate.yml/badge.svg)](https://github.com/NasaatR/FrameFlow-AfterEffects/actions/workflows/validate.yml)
![Version](https://img.shields.io/badge/version-2.6.0-171717)
![Target](https://img.shields.io/badge/After%20Effects-25.x%E2%80%9327.x%20%C2%B7%20CEP%2012-292929)
![UI](https://img.shields.io/badge/UI-Monochrome%20R%3DG%3DB%20%C2%B7%20WCAG%202.2%20AA-292929)

Compact CEP 12 timeline command panel for Adobe After Effects 25.x–27.x. This tree includes [Astra r2](ASTRA_CHANGES_R2.md) for FrameFlow 2.6.0. The AE menu shows **FrameFlow 2.6**.

**[Инструкция на русском](README_RU.md)** · **[Interactive Browser Demo](PREVIEW.html)** · [Changelog](CHANGELOG.md) · [Handoff & Architecture](HANDOFF.md) · [KBar Setup](docs/KBAR.md)

## Overview

FrameFlow keeps the native After Effects timeline as the single source of truth while giving motion designers one-click directional shifts, gap closing, interval edits, arrangement layouts, and precomp conflict inspection around the AE playhead (`CTI`). No duplicate timeline, layer list, network calls, or runtime dependencies are installed on the artist workstation.

## Interactive Preview & Visual Verification

- [PREVIEW.html](PREVIEW.html) runs a standalone, read-only demo of the real panel UI. Try the monochrome themes, the bilingual palette and step expressions.
- Run `node tools/browser-check.cjs` with Playwright and Chromium to check dock sizes, keyboard navigation, dialogs and contrast. The script writes screenshots to `artifacts/`.

## Features

- **Automatic sync** follows the active composition, selection and playhead. The count shows selected and total layers. When AE is busy, the panel keeps the last view and retries. A click uses the live AE selection. In Selected scope, an empty selection makes no changes.
- **Layers + Keys** moves In and earlier animation with Before, or Out and later animation with After. A key or layer marker exactly at the cursor belongs to After. A layer wholly on the chosen side moves as a unit. The other modes are **Layers**, **Keys** and **Selected Keys**. Use **Preview** to check the plan first.
- **Smart Shift** uses selected AE keys for one click and falls back to Layers + Keys if no keys are selected. Hover or tab to a shift arrow to see the shortcut. Hold **Alt** on Windows or **Option** on macOS and click. The diamond in the composition bar means selected keys, the stack means Layers + Keys. A blank indicator means that the target is unknown or unavailable. AE checks the selection again on every click.
- **Source limits** use matching deltas for a crossing layer’s edge, keys and markers. When the source runs out, the default uses the available whole frames and reports the limit. A layer with no available frames stays in place. Choose **Cancel all** to stop the entire edit. Select **Preview** and use the expand button in the plan header to see the same plan in a dialog. The banner counts layers with a shorter shift. Skipped layers have a separate count. Apply uses the original targets and expires after two minutes.
- **Time** includes Insert Time, Remove Time, Measure selection, Use work area length and Save step. **Arrange** offers Align In, Center or Out, Stagger and Sequence. Use the command palette for the offset counter, range from cursor, marker reference and precomp inspection.
- **Advanced options** let you sample key labels from the AE selection, protect or target those labels and inspect nested sources. Open the layer options in Workflow for the current comp, direct children or all levels.
- **Smart Step Input:** Accepts integers (`1–1000000`), arithmetic (`(24 + 6) / 2`), units (`0.5s`, `250ms`, `1m`, `18fr`), or timecode (`00:00:01:06`), commits valid expressions on `Enter` or `blur`, displays live seconds, and pairs `½ s` / `1 s` buttons, Quick Steps, and a `1–120` slider.
- **Appearance** uses neutral grays across dark, light and Follow AE themes. Disable motion in settings or use the system reduced-motion preference. Remember scope and mode is enabled on a fresh install and preserves an explicit opt-out.
- **Bilingual shortcuts** use physical key codes for English and Russian keyboards. The palette searches both languages. Press Shift+Enter to preview a shift or gap action.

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
| **Alt/Option-click an arrow** | Smart Shift for one action |

## Install & Build

**Installing Astra r2**

1. Quit After Effects. Extract `FrameFlow-AfterEffects_r2_input.zip` first. Merge `FrameFlow-AfterEffects_astra_r2.zip` into that same repository root and overwrite matching files. Keep the existing subfolders.
2. Run `install/Install-Windows.cmd` or `bash install/Install-macOS.command` (backs up prior versions and enables CEP 12 unsigned panels for the current account).
3. Open **Window → Extensions (Legacy) → FrameFlow 2.6**. Check **Report** for `2.6.0 · Astra r2`, kernel `2.6.0` and `ready`.

**Local maintainer commands (Node ≥ 20, Python 3)**

```sh
node tools/build.cjs                             # Regenerate extension/jsx/host.jsx
node tools/preview.cjs                           # Regenerate the standalone demo
node tools/check.cjs                             # Host, panel, bridge and behavior tests
node tools/es3-check.cjs                         # Check all host sources and native scripts
node tools/browser-check.cjs                     # Playwright with installed Chromium or FRAMEFLOW_CHROMIUM
python3 tools/package.py --output-dir artifacts  # Verify & package release ZIP + checksums
```

## Verification for Astra r2

| Layer | Command | Scope & Status |
| --- | --- | --- |
| **Source and behavior** | `node tools/check.cjs` | Strict ES3, browser JS syntax and simulated AE, CEP and DOM checks. See [Astra results](ASTRA_CHANGES_R2.md). |
| **Chromium layout** | `node tools/browser-check.cjs` | 40 checks passed in Chromium with Playwright and a simulated AE connection. |
| **Release package** | `python3 tools/package.py --output-dir artifacts` | Regenerates release checksums and verification metadata for a full build. |
| **Native After Effects** | [Manual checklist](docs/AE_SMOKE_TEST_RU.md) | Native Undo/Redo, host behavior and OS installation still need testing in AE. |
