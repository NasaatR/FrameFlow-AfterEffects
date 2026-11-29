# FrameFlow handoff for Google Antigravity

## Starting point

- **Source** · `NasaatR/FrameFlow-AfterEffects`, public, branch `main`. Open a checkout of `main` in Antigravity and give the agent [AGENTS.md](AGENTS.md) and this file as context. Confirm the current remote head before editing. [GitHub repository](https://github.com/NasaatR/FrameFlow-AfterEffects)
- **Product** · FrameFlow **2.5.1**, displayed as **FrameFlow 2.5** in AE. The manifest targets AE 25.x–27.x with CEP 12 on Windows and macOS. The handoff was prepared against the latest runtime commit below and adds documentation only.
- **Latest runtime changes** · `65cbe33` carried the release numbering to 2.5.0. `adccf09` introduced the 2.5.1 monochrome button dock, inline Time/Arrange groups, the Preview switch and four settings tabs. `29098eb` tightened spacing in docks up to 310 px high. The latest editable runtime sources from the available workspace match the GitHub baseline. [Runtime baseline](https://github.com/NasaatR/FrameFlow-AfterEffects/commit/29098ebc75a681034bc70a89a34eef96e3e995a1) · [Changelog](CHANGELOG.md)
- **Evidence** · The baseline records 306 automated tests and 26 Chromium checks with simulated AE transport. Its push CI passed the browser checks, packaging, generated-source check and artifact upload. The installed 2.5.1 panel, OS installers, actual clipboard, native docking and Undo/Redo still need real-host verification. Historical user confirmation covers After −5 and the one-time conflict-preview workflow in 2.4.13 on AE 27.0x78. [Verification snapshot](VERIFICATION.json) · [Baseline Actions run](https://github.com/NasaatR/FrameFlow-AfterEffects/actions/runs/46147066833) · [Version history and reports](docs/STATUS.md)

## Architecture at a glance

| Area | Where to start |
| --- | --- |
| Dock and settings | [`extension/index.html`](extension/index.html), [`panel.js`](extension/js/panel.js), [`model.js`](extension/js/model.js), [`i18n.js`](extension/js/i18n.js) and [`panel.css`](extension/css/panel.css). The UI owns drafts and presentation. The settings model owns defaults and migration. |
| Command surface | [`commands.js`](extension/js/commands.js) owns IDs, placement, English/Russian labels, inputs and preview policy. [`ui.js`](extension/js/ui.js) provides shared components. Follow the [recipe for a new button or operation](docs/EXTENDING.md). |
| CEP/AE boundary | [`bridge.js`](extension/js/bridge.js) loads the host and coordinates versioned single-flight requests. [`src/panel-host.jsxinc`](src/panel-host.jsxinc) resolves current AE targets, validates requests and owns the captured plan and Apply lifecycle. |
| Timing and host operations | [`src/core.jsxinc`](src/core.jsxinc) owns timing, write/readback and recovery. [`src/commands/`](src/commands/) provides plan-only handlers. [`nested-offset.jsxinc`](src/nested-offset.jsxinc), [`marker-reference.jsxinc`](src/marker-reference.jsxinc) and [`time-tools.jsxinc`](src/time-tools.jsxinc) handle specialized workflows. |
| Build and verification | [`tools/`](tools/), [`tests/`](tests/) and the [push/PR workflow](.github/workflows/validate.yml). The build generates `extension/jsx/host.jsx` and the preview tool generates `PREVIEW.html`. The browser demo simulates AE transport. |

## Implemented workflows

- **Core timing** · Four Before/After shifts around the live AE cursor, Auto/Selected/All and five shift modes, quick steps and Close Gap. Preview and Apply use captured targets. In/Out + Keys explicitly changes an edge. Key collisions can offer a one-time plan excluding conflicting layers. Exhausted footage or precomp handles keep the entire layer by default. Settings can stop the whole action instead.
- **Time and Arrange** · Insert/Remove Time with Keep or supported animation retiming, plus Align In/Out, Stagger and Sequence. Plans require explicit Apply. Other tools include measurements, arithmetic frame steps, a session counter and work-area range preview.
- **Advanced timing** · Scoped nested offsets and a hierarchy/depth picker, cumulative marker-reference offsets including nested sources, label and skip filters, protected-region checks and KBar actions. The native AE timeline remains the working surface. [Full command behavior](README.md) · [KBar arguments](docs/KBAR.md) · [Time Offset reference comparison](docs/TIME_OFFSET_COMPARISON.md)

## Open validation and development

1. **First task in Antigravity** · Verify the 2.5.1 package in AE 27.0x78 on Windows 11 using a project copy. Start with a cold launch, dock at 320 × 280 and 360 × 290, exercise the settings tabs and English/Russian, copy Report, and test After −5 both directly and with Preview → Apply → Undo/Redo. Record versions and observed results before starting feature work. Verify macOS installation and AE 25/26 separately when available.
2. **Known edge cases to replay** · AE 27.0x78 previously rounded a written subframe time and clamped a 20 s precomp at its source end. Simulations cover the bounded readback tolerance and the Keep This Layer / Cancel All policies. Retest the original scenes with the current package, including negative offsets, key-order conflicts and an unchanged conflicting layer after a skip plan. Verify marker references across stretched/nested sources, matching versus incompatible shared-source instances, and protected regions. These are historical repros and open checks for 2.5.1. [Exact fixtures and expected results](docs/AE_SMOKE_TEST_RU.md) · [Historical symptoms and fixes](docs/STATUS.md)
3. **Next feature milestone** · Expand read-only nested-composition analysis to cover source/instance relationships and conflicts involving shared sources, FPS, Stretch, Remap and Protected Regions. The existing hierarchy picker and nested offsets are already implemented. Broader recursive retiming is a separate planned stage. Composite commands and generic form registration remain open. [Roadmap](ROADMAP_RU.md) · [Extension boundaries](docs/EXTENDING.md)

## Build, install and smoke test

In a clean checkout, use Node 20+ (CI uses 24), Python 3 and Bash. The test runner can use Node's bundled Acorn. The panel itself runs offline and needs no developer tools after installation.

```sh
node tools/check.cjs
python3 tools/package.py --output-dir artifacts
```

The package command reruns the checks and writes `artifacts/FrameFlow_AE_2.5.1.zip` with its `.sha256` file. It refreshes `PREVIEW.html`, `VERIFICATION.json`, `CHECKSUMS.sha256` and `docs/verification.log` in the checkout. The tracked verification and checksums describe the prior checked package snapshot. Use the checksum from the same build as the ZIP. For Chromium layout evidence, follow [the isolated Playwright setup in CI](.github/workflows/validate.yml). The baseline checked ZIP is in the Actions artifact `FrameFlow-AE-checked-build` while retained. The repo has no tagged 2.5.1 GitHub Release. Keep an issued archive intact and use a fresh build only for local testing until the next release.

1. Check the ZIP hash, quit AE, and extract the full archive. Run `install/Install-Windows.cmd` or `install/Install-macOS.command`. The installer backs up the earlier extension and enables unsigned CEP 12 extensions for the current account. [Install instructions](README_RU.md) · [macOS restore](install/RESTORE_MACOS_RU.md)
2. Open **Window → Extensions (Legacy) → FrameFlow 2.5**. Open a composition and check **Report** for panel `2.5.1`, kernel `2.5.1` and `ready`.
3. On a project copy at 24 fps, place Opacity keys at frames 120, 150 and 168, put the cursor at 141, and run **Layers + Keys → After −5**. Expect 120, 145 and 163 with the original key values and Start/In/Out. Check the same result with Preview and native Undo/Redo. To exercise the packaged kernel directly, use **File → Scripts → Run Script File** and select `tests/native/After-minus-five.jsx` from the unpacked ZIP. Check CEP, clipboard and Undo/Redo through the actual panel. [Full AE smoke test](docs/AE_SMOKE_TEST_RU.md)
