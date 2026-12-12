# FrameFlow handoff for Google Antigravity

## Starting point

- **Source** · `NasaatR/FrameFlow-AfterEffects`, public, branch `main`. Open a checkout of `main` in Antigravity and give the agent [AGENTS.md](AGENTS.md) and this file as context. Confirm the current remote head before editing. [GitHub repository](https://github.com/NasaatR/FrameFlow-AfterEffects)
- **Product** · FrameFlow **2.6.0**, displayed as **FrameFlow 2.6** in AE. The manifest targets AE 25.x–27.x with CEP 12 on Windows and macOS.
- **Astra r2** · See [the patch notes](ASTRA_CHANGES_R2.md) for the current behavior. Use `FrameFlow-AfterEffects_r2_input.zip` as the baseline for this patch. The loader checks both `2.6.0` and `astra-r2` on the first read. Preserve the v4 preference schema and both CEP IDs.
- **Evidence** · See [the r2 checks](ASTRA_CHANGES_R2.md#verification). Source and simulation checks run separately from browser layout and live After Effects checks.

## Architecture at a glance

| Area | Where to start |
| --- | --- |
| Dock and settings | [`extension/index.html`](extension/index.html), [`panel.js`](extension/js/panel.js), [`model.js`](extension/js/model.js), [`i18n.js`](extension/js/i18n.js) and [`panel.css`](extension/css/panel.css). The UI owns drafts and presentation. The settings model owns defaults and migration. |
| Command surface | [`commands.js`](extension/js/commands.js) owns IDs, placement, English/Russian labels, inputs and preview policy. [`ui.js`](extension/js/ui.js) provides shared components. Follow the [recipe for a new button or operation](docs/EXTENDING.md). |
| CEP/AE boundary | [`bridge.js`](extension/js/bridge.js) loads the host and coordinates versioned single-flight requests. [`src/panel-host.jsxinc`](src/panel-host.jsxinc) resolves current AE targets, validates requests and owns the captured plan and Apply lifecycle. |
| Timing and host operations | [`src/core.jsxinc`](src/core.jsxinc) owns timing, write/readback and recovery. [`src/commands/`](src/commands/) provides plan-only handlers. [`nested-offset.jsxinc`](src/nested-offset.jsxinc), [`marker-reference.jsxinc`](src/marker-reference.jsxinc) and [`time-tools.jsxinc`](src/time-tools.jsxinc) handle specialized workflows. |
| Build and verification | [`tools/`](tools/), [`tests/`](tests/) and the [push/PR workflow](.github/workflows/validate.yml). The build generates `extension/jsx/host.jsx` and the preview tool generates `PREVIEW.html`. The browser demo simulates AE transport. |

## Implemented workflows

- **Core timing** · Before and After resolve the live AE cursor and selection. Layers + Keys moves the corresponding edge of a crossing layer with its keys and layer markers. Layers, Keys and Selected Keys remain independent. Alt/Option invokes Smart Shift. Previews pin their CTI separately from the composition token. The default source policy uses available whole frames and keeps zero-handle layers intact.
- **Time and Arrange** · Insert/Remove Time with Keep or supported animation retiming, plus Align In/Out, Stagger and Sequence. Plans require explicit Apply. Other tools include measurements, arithmetic frame steps, a session counter and work-area range preview.
- **Advanced timing** · Scoped nested offsets and a hierarchy/depth picker, cumulative marker-reference offsets including nested sources, label and skip filters, protected-region checks and KBar actions. The native AE timeline remains the working surface. [Full command behavior](README.md) · [KBar arguments](docs/KBAR.md) · [Time Offset reference comparison](docs/TIME_OFFSET_COMPARISON.md)

## Smart Shift and preview invariants

- `publicState` adds optional booleans after calculating the token. `hasSelectedKeys` covers the whole composition. `hasSelectedKeysInSelection` covers selected layers when that scope differs. Treat an absent value as unknown. Do not start a dedicated RPC for hover or modifiers.
- Smart Shift resolves the actual selection on click. Captured Smart Shift plans record selected properties and indices, including an empty selection. Apply rechecks the signature before opening Undo. Do not use the advisory indicator as the command mode.
- Expand a shift plan by passing the captured response to the dialog renderer. Preserve the ID, CTI, scope, conflict retry context and original two-minute lifetime. `mediaClamped` counts shorter shifts and `mediaSkipped` counts layers left untouched.

## Open validation and development

1. **First task in real AE** · Verify the 2.6.0 package in AE 27.0x78 on Windows 11 using a project copy. Start with a cold launch, dock at 320 × 280 and 360 × 290, exercise `Ctrl/Cmd+K` / `/` Command Palette, RU-layout shortcuts, the settings tabs, Paste Merge/Diff preview, double-click slider resets, accent formats, Copy/Paste/Promote defaults, English/Russian, Arrange Align Center / Stagger smart units, Time → Inspect precomps, copy Report, and test After −5 both directly and with Preview → Apply → Undo/Redo. Record versions and observed results before starting new feature work. Verify macOS installation and AE 25/26 separately when available.
2. **Known edge cases to replay** · AE 27.0x78 previously rounded a written subframe time and clamped a 20 s precomp at its source end. Simulations cover the bounded readback tolerance and the Use available frames / Cancel all policies. Retest the original scenes with the 2.6.0 package, including negative offsets, key-order conflicts, an unchanged conflicting layer after a skip plan, Close Gap with composition markers, and Time Zoning (`setZone`). Verify marker references across stretched/nested sources, matching versus incompatible shared-source instances, and protected regions. [Exact fixtures and expected results](docs/AE_SMOKE_TEST_RU.md) · [Historical symptoms and fixes](docs/STATUS.md)
3. **Next feature milestone** · After real-host validation of 2.6.0 and the read-only nested conflict report, evaluate composite commands (single combined plan + single Undo group) and generic parameter-form registration. Broader recursive retiming beyond verified compatible sources remains a separate gated stage. [Roadmap](ROADMAP_RU.md) · [Extension boundaries](docs/EXTENDING.md)

## Build, install and smoke test

In a clean checkout, use Node 20+ (CI uses 24), Python 3 and Bash. The test runner can use Node's bundled Acorn. The panel itself runs offline and needs no developer tools after installation.

```sh
node tools/build.cjs
node tools/preview.cjs
node tools/check.cjs
node tools/es3-check.cjs
node tools/browser-check.cjs
python3 tools/package.py --output-dir artifacts
```

The package command builds a full local archive and refreshes the preview, verification reports and checksums for that build. Retain the matching checksum for each archive. [CI browser setup](.github/workflows/validate.yml)

1. Quit AE, extract `FrameFlow-AfterEffects_r2_input.zip` and merge `FrameFlow-AfterEffects_astra_r2.zip` into the same folder. Run `install/Install-Windows.cmd` or `bash install/Install-macOS.command` from the merged tree. These scripts back up the previous extension and enable unsigned CEP 12 panels for the current account.
2. Open **Window → Extensions (Legacy) → FrameFlow 2.6**. Check **Report** for `2.6.0 · Astra r2`, kernel `2.6.0` and `ready`.
3. On a project copy at 24 fps, place Opacity keys at frames 120, 150 and 168 on a layer spanning the cursor at 141. Run **Layers + Keys → After −5**. Expect 120, 145 and 163, an Out point five frames earlier and unchanged Start, In and key values. Verify Preview, Undo and Redo. Run `tests/native/After-minus-five.jsx` in AE for an automated check of the temporary comp.
