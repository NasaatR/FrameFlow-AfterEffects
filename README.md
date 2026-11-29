# FrameFlow AE 2.5

Compact CEP 12 timeline command panel for Adobe After Effects 25.x–27.x.

**[Инструкция на русском](README_RU.md)** · [Changelog](CHANGELOG.md) · [Handoff & Architecture](HANDOFF.md) · [KBar Setup](docs/KBAR.md)

## Purpose

FrameFlow keeps the native After Effects timeline as the single source of truth while giving motion designers one-click directional shifts, gap closing, interval edits, arrangement layouts, and precomp conflict inspection around the AE playhead (`CTI`). No duplicate timeline, layer list, network calls, or runtime dependencies are installed on the artist workstation.

## Features

- **Core Timing (`Auto` / `Selected` / `All`):** Five modes (`Layers + Keys`, `In/Out + Keys`, `Whole Layers`, `All Keys`, `Selected Keys`) with **Before − / +** and **After − / +** actions. A key exactly at the cursor belongs to **After**. Optional **Preview** mode builds an in-panel plan with expandable target details and a two-minute staleness guard.
- **Safety & Conflict Recovery:** Strict preflight checks locked targets, key collisions/order flips (offering a one-time *Preview without conflicting layers*), exhausted media/precomp handles (*Keep This Layer* by default or *Cancel All*), and source/instance Protected Regions. Native Undo/Redo wraps writes in a single AE Undo group.
- **Time & Arrange Tools:** Inline **Time** (`Insert Time`, `Remove Time`, `Marker reference`, `Inspect precomps`, `Measure selection`, `Range from cursor`, `Offset counter`, `Save current step`) and **Arrange** (`Align In/Out to Cursor`, `Stagger`, `Sequence` with `≥ 0` gap and deterministic stack/time ordering).
- **Nested Analysis & Key Labels:** Read-only hierarchy analyzer (`Inspect precomps`) detects shared sources, external uses, FPS mismatches, Stretch, Time Remap, active proxies, locked layers, and protected regions across depths (`0`, `1`, `−1`). Label filters protect or target AE label IDs `0–16`.
- **Smart Step Input:** Accepts integers (`1–1000000`), arithmetic (`(24 + 6) / 2`), seconds/milliseconds (`0.5s`, `250ms`), or timecode (`00:00:01:06`), paired with a live seconds readout, `½ s` / `1 s` shortcuts, quick-step presets, and a `1–120` slider with double-click reset.
- **Monochrome Controls & CEP 12 Theme Sync:** Strict `R=G=B` monochrome palette across Dark, Light, and live **Follow AE** (`ThemeColorChanged`), with semantic `role="switch"` toggles, multi-select filter checkboxes, unbounded numeric sizing inputs beyond convenient slider rails, a themed accent tone popover picker, and double-click reset on every slider.

## Settings Snapshot & Shortcuts

- **Copy / Paste & Defaults (`Settings → Data`):**
  - **Copy appearance / Paste appearance:** Exports or applies a clean, allowlisted `FrameFlow appearance` (`v1`) JSON snapshot without altering timing preferences.
  - **Copy settings / Paste settings / Export / Import:** Copies or imports a clean `FrameFlow settings` (`v4`) JSON snapshot with explicit units (`px`, `ms`, `frames`), save state, and zero paths or secrets.
  - **Save as defaults / Restore factory defaults:** Promotes current or pasted settings to local defaults (`frameflow.customDefaults.v1`) so slider double-click and scoped resets (`Appearance`, `Workflow`, `Quick Steps`) inherit your defaults, with one-click factory restore and `Export defaults`.
- **Keyboard & Mouse Shortcuts:**
  - `P` toggle **Preview** · `G` **Close Gap** · `T` **Time** tools · `A` **Arrange** tools · `R` refresh · `,` **Settings** · `?` **Help** · `Esc` closes active popover / dialog / inline plan
  - **Step input:** `Enter` evaluates arithmetic or time (`0.5s`, `250ms`) · `ArrowUp`/`ArrowDown` or mouse wheel steps by `1` (`Shift`: `10`) · `Esc` reverts invalid draft
  - **Any slider:** Double-click track/thumb (or click its adjacent reset button) to restore default; double-click inside numeric boxes keeps normal text selection
  - **Direction buttons:** `Shift`-click prompts for a one-time previewed step without changing saved settings

## Install / Dev

**Install in After Effects:**
1. Quit After Effects and extract the full `FrameFlow_AE_2.5.3.zip` archive.
2. Run `install/Install-Windows.cmd` or `install/Install-macOS.command` (backs up prior versions and enables CEP 12 unsigned panels for the current user).
3. Launch AE and open **Window → Extensions (Legacy) → FrameFlow 2.5**. Verify panel `2.5.3`, kernel `2.5.3`, and `ready` in **Report**.

**Local Maintainer Commands (Node ≥ 20, Python 3):**
```sh
node tools/build.cjs          # Compile ES3 host (extension/jsx/host.jsx)
node tools/check.cjs          # Run Acorn ES3 gate + unit/host/DOM suite
node tools/preview.cjs        # Rebuild standalone demo PREVIEW.html
python3 tools/package.py --output-dir artifacts  # Verify & package release ZIP
```

## Verified Checks

- **Automated source & simulated runtime (`node tools/check.cjs`):** Strict Acorn ES3 + reserved-identifier check on `extension/jsx/host.jsx`, `src/*.jsxinc`, and `src/commands/*.jsxinc`; pure timing math, host/nested/label/interval simulations, and simulated DOM lifecycle (`320` tests).
- **Browser UI & layout (`tools/browser-check.cjs`):** Headless Chromium checks (`28` checks) against simulated AE/CEP transport across `320×280`, `360×290`, `650×290`, and `820×560` viewports, EN/RU localization, `R=G=B` contrast/tokens, double-click slider resets, unbounded inputs, switches, accent popover, and settings snapshot promote/restore flows.
- **Packaging (`tools/package.py`):** Manifest version/range (`AEFT [25.0,27.99.99]`, `CSXS 12.0`), checksum integrity (`CHECKSUMS.sha256`), and installable ZIP round-trip check. See [VERIFICATION.json](VERIFICATION.json).
- **Open native host checks:** Live execution inside After Effects 25–27 on Windows/macOS, native Undo/Redo, OS clipboard integration, and OS installers require manual host verification via [docs/AE_SMOKE_TEST_RU.md](docs/AE_SMOKE_TEST_RU.md).
