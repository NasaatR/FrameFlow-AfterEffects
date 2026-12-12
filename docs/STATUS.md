# FrameFlow status

## 2.6.0 · Astra r2

This patch builds on the supplied 2.5.9 Round 1 archive. The host adds bounded selection hints to public snapshots and validates captured Smart Shift selections before Apply. The panel adds a live shortcut cue and a full Change Plan view with a separate source-limit summary. See [release notes](../ASTRA_CHANGES_R2.md) and [verification evidence](../VERIFICATION.json). The automated checks include a simulated AE transport and real Chromium layout. Native installation, Undo/Redo, display scaling and AE input behavior remain [manual checks](AE_SMOKE_TEST_RU.md).

## 2.5.7

Completes the Wave 5 final polish, test-determinism, and release-lock pass. Adds the missing EN/RU translations in `extension/js/i18n.js` for `labelIds` validation (`Key labels: choose unique numbers from 0 to 16.`), `Interval operations require a preview before applying.`, and `Key labels updated.`, eliminates `setTimeout` debounce timing races in `tests/ui-dom.cjs`, adds `console.error` failure gating in `tools/browser-check.cjs`, and refines `README.md` (`PREVIEW.html` browser demo link, badges, Settings snapshot copy/paste workflow, and Verified Checks table). Automated checks cover 327 unit/host/DOM tests, strict ES3, and 31 Chromium checks; real native AE 25–27, Undo/Redo, actual clipboard, and OS installer runs remain open.

## 2.5.6

Completes the Wave 4 power-workflow and snapshot-ergonomics pass. Binds all panel shortcuts (`R`, `P`, `G`, `T`, `A`, `M`, `S`, `[`, `]`, `1–8`, `,`, `?`) via physical `KeyboardEvent.code` with `e.key` fallbacks so shortcuts work identically across English and Russian keyboard layouts, adds `aria-keyshortcuts` metadata to primary buttons, and introduces a zero-bloat modal **Quick Command Palette** (`Ctrl/Cmd+K` or `/`) indexing all `FFCommands` actions (including catalogue extensions), Time tools, Quick Steps, `½ s` / `1 s`, Mode/Scope cyclers, Offset Options, Settings tabs, Refresh, Report, and Help with bilingual (`EN` + `RU`) fuzzy search, session frecency ranking, `Shift+Enter` shift/gap previewing, and `320×280` reflow at `48 px` text. Upgrades snapshot imports with `FFModel.diffSettings()`, partial settings support, explicit **`Merge changed` / `Replace all`** mode selection, live pre-flight diff previews (`#appearance-paste-preview`, `#settings-paste-preview`) with `Escape` invalid-draft recovery, modified-from-defaults counts on section Reset buttons and `#defaults-status`, and layer/defaults/filter context in **Report**. Automated checks cover 326 unit/host/DOM tests, strict ES3, and 31 Chromium checks; real native AE 25–27, Undo/Redo, actual clipboard, and OS installer runs remain open.

## 2.5.5

Completes the performance, memory/listener-lifecycle, and WCAG 2.2 AA accessibility/reflow pass. Eliminates the Settings `pointerdown` listener leak by managing dismissal from a single document listener cleaned up on unload, skips hidden-panel poll reschedules when `document.hidden` is true, replaces `M.selected(state).length` array allocations in `render()`/`available()` with `countSelected()`, adds `aria-hidden`/`inert` background isolation for modal dialogs, upgrades Settings navigation to WAI-ARIA `tablist`/`tab`/`tabpanel` with roving `tabindex` and arrow activation, moves focus into `#accent-popover` on open and back to `#accent-swatch-btn` on close, makes read-only scrollable dialog bodies (`How FrameFlow Works`, `Change Plan`) keyboard-focusable (`tabindex="0"`, `role="region"`), aligns `h1`→`h2`→`h3` headings and `role="group"`/`aria-describedby` semantics, adds neutral `--control-border` (`≥ 3:1` non-text contrast) and `#595959` Light `--muted` (`≥ 4.5:1` on hover), raises compact control/slider targets to `≥ 24 px`, and protects `#accent-popover` reflow at `320×280` with `48 px` text. Automated checks cover 324 unit/host/DOM/lifecycle tests, strict ES3, and 30 Chromium checks; real native AE 25–27, Undo/Redo, actual clipboard, and OS installer runs remain open.

## 2.5.4

Adds **Align Center to Cursor** (`alignCenter`) in Arrange, upgrades Stagger/Sequence and Shift-prompt inputs with comp-FPS smart unit/math parsing (`1m`, `0.5s`, `250ms`, `12/2`) + quick-step chips + live seconds readout, adds **HEX / RGB / HSL / Tone** format switching and non-gray monochrome hints in the accent popover, adds keyboard workflow accelerators (`1–8`, `[`/`]`, `M`, `S`), syncs custom defaults immediately on `#save-defaults`, reverts invalid input drafts on `Escape` without closing dialogs, commits valid main frame expressions on `blur`, and hardens `320×280` layout against extreme physical settings (`48 px` font, `64 px` spacing). Automated checks cover 323 unit/host/DOM tests, strict ES3, and 29 Chromium checks; real native AE 25–27, Undo/Redo, actual clipboard, and OS installer runs remain open.

## 2.5.3

Upgrades UI controls, settings lifecycle, and workflow shortcuts while preserving strict `R=G=B` monochrome (CEP 12 / Chromium 99 safe) and all existing AE host contracts. Adds race-protected double-click slider resets + accessible reset buttons across every slider, unbounded beyond-rail physical numeric inputs with dynamic rail extension, `role="switch"` instant switches vs multi-select checkboxes, a compact neutral accent swatch + hex/tone input + themed monochrome popover picker, Density `Custom` and active preset indicators, live CEP `ThemeColorChanged` sync, Chromium 99 `.is-selected` pick-list styling, full Copy/Paste/Promote-to-Defaults + scoped Workflow/Quick Steps resets, smart time expressions (`0.5s`, `250ms`, timecode) with live `#step-duration`, and panel shortcuts (`P`, `G`, `T`, `A`, `,`). Automated checks cover 320 unit/host/DOM tests, strict ES3, and 28 Chromium checks; real native AE 25–27, Undo/Redo, actual clipboard, and OS installer runs remain open.

## 2.5.2

Expands read-only nested-composition analysis to cover shared sources, external uses, timing conflicts, FPS mismatches, Stretch, Time Remap, proxies, locked layers and source/instance protected regions (accessible from Time → Inspect precomps and Offset Options) without modifying AE. Fixes host UTC report timestamps on non-English OS locales, Close Gap composition-marker staleness checks, `setZone` subframe readback tolerance, `measureTime` separated leaders, shared nested marker-array checks, broken dialog animation CSS, active/disabled button contrast states, arithmetic step tooltips, inline pluralization, TXT download MIME type, and cross-platform Windows packaging/installer edge cases. Adds scoped Paste appearance in Settings → Data and completes Russian host diagnostic translations. Automated checks cover 315 unit/host/DOM tests, strict ES3, and 27 Chromium checks; real native AE 25–27, Undo/Redo, actual clipboard, and OS installer runs remain open.

## 2.5.1

The 2.5 interface update follows the already issued 2.5.0 version rollover. The dock exposes scope and shift mode buttons, inline command groups, and a monochrome Settings screen. Existing settings v4 and CEP identities carry forward. New native AE testing is still pending.

## 2.5.0

FrameFlow resumes single-digit minor/patch numbering after the issued 2.4.14. The AE menu shows FrameFlow 2.5. The bundle and panel IDs are unchanged. Verify the installed panel and kernel both report 2.5.0 in native AE.

## 2.4.14

The user confirmed that 2.4.13 performed After −5 in AE 27.0x78 and applied a preview omitting a conflicting layer. The new version reduces CEP calls for offsets and captured plans and keeps offset, key-conflict and gap previews in the panel. Recheck the new version in AE.

## 2.4.13

The browser check positions both layers across the cursor independently of earlier arrangement tests. The one-time key-conflict preview remains the same.

## 2.4.12

A Before +5 at frame 53 in a 24 fps composition hit two key-order conflicts. The default strict operation stopped before writing. A fresh preview can omit conflicting layers for this operation, preserving their bounds, keys and markers. The report identifies both original and proposed key times. Other blockers continue to block. Native validation remains pending.

## 2.4.11

AE 27.0x78 kept an unremapped 20 s precomp instance’s Out at 20 s when the plan requested 20 s + 5 frames at 24 fps. Finite precomp handles now use the same skip or stop policy as finite footage. Covered by a clamp-simulating test and both policy branches. Native validation on the reported composition is pending.

## 2.4.10

AE 27.0x78 reported a 3.255 µs time difference after a five-frame offset at 24 fps, causing a false apply failure and false rollback errors. Post-write time checks now allow up to 50 µs, capped at 1/1024 of the target composition frame, on changed fields. Preflight still compares captured times strictly. Tests reproduce the reported fractional layer and marker shift, successful rollback under quantization, and a real frame-scale mismatch. Confirm on the original AE project.

## 2.4.9

Follow-up on Time Offset 1.4.4–1.8.1. Adds explicit edge-and-key shifts, direct step favorites, and protection for copied instance markers. The user’s default offset rule still moves only later keys for After when the playhead sits between keys. Native AE 27 tests remain open.

## 2.4.8

Closes the marker-reference and nested-source combination gap and adds a read-only hierarchy picker. The reference review used embedded UI strings from Time Offset 1.4 and the author's public version history. See [workflow comparison](TIME_OFFSET_COMPARISON.md). Native AE 27 tests are open.

## 2.4.7

The reproduced case uses a 24 fps timeline, cursor at frame 141 and After −5. The expected result on a crossing animated layer is that only later keys move five frames earlier. Nested previews, marker-reference timing, key-label options, session timing tools and KBar are covered by the packaged verification suite. After Effects 27.0x78, native Undo/Redo, installed KBar and both OS installers still require a workstation check.

## 2.4.6

Compared the Time OFFSET 1.4 controls and timing features with FrameFlow. Added separated-axis resolution and capability-based discrete-key handling. New automated cases cover 2D, 3D, overlapping discovery, and key labels. Native AE validation remains pending.

## 2.4.5

The user confirmed composition reads in 2.4.4 on AE 27.0x78. Offset now preserves crossing-layer bounds between keys. Regression coverage uses frame 141 at 24 fps and a five-frame shift. Native validation of this new behavior remains pending.

## 2.4.4

Baseline: 844317f52f2acc2d1d2315134019852444e04f0e. On AE 27.0x78, FrameFlow 2.4.3 loaded successfully but repeated reads failed with `Object is invalid` at the cached native identity comparison. Track the current project's root item and composition, validate cached references before comparison, and clear the pending preview when a read fails or the referenced target changes. Mutations use the composition resolved during the current request. Host simulations cover wrapper replacement, invalid references, and recovery after no active composition. The affected After Effects build still requires a native smoke test.

## 2.4.3

Baseline: 93e2c166017018464f1520bcfb90614e9163af82. The 2.4.2 manifest excluded After Effects 2027 (27.0). The CEP host range now admits 25.x through 27.x with the same bundle, extension ID and menu. Windows installation displays manifest metadata, verifies critical installed files and records the actual installed version for rollback. The package validates manifest coverage. Run the cold-launch check in AE 27.0 to confirm menu visibility and the host handshake.

## 2.4.2

Baseline main: 36dc13bf04f2b666add606179a376bf242d3ef46, NasaatR/FrameFlow-AfterEffects. User requested an updated plan and a practical extensible foundation for future buttons/functions with consistent design. Direct expected-head fast-forward updates to main and versioned checked packages remain authorized. Work uses a separate copy of the checked 2.4.0 package; prior workspace edits and issued archives are preserved.

The command catalogue owns all 11 existing UI actions, labels, placement, argument/context mappings and preview policy. Shared FFUI components render toolbar buttons, menu groups and menu items. Existing fixed shifts keep their compact markup. Eligibility shares one render snapshot; invalid frame drafts disable frame-based commands while frame-independent Plan actions remain available. Settings schema and native timing algorithms are unchanged.

Plan handlers now live in src/commands/*.jsxinc. Deterministic build-time inclusion registers them in the private CEP scope. The dispatcher retains common preview/apply, staleness checks, reports, one-shot RPC, Undo/readback and bounded recovery. Host validation remains independent of UI metadata. Missing/duplicate handlers, unresolved insertion markers and UI ID/icon conflicts fail the build. Strict ES3 covers modules plus the exact generated host.

Extension contracts and a complete recipe are in docs/EXTENDING.md; AGENTS.md provides project navigation. Tests demonstrate adding a button/group without panel edits and a native plan module without dispatcher edits, including locked/stale/no-replay behavior. Composite commands, generic parameter-form registration and read-only inspection commands are planned; no arbitrary runtime plugin/script loader is introduced. Next feature stage remains read-only nested-composition analysis.

Exact executed checks/source hashes belong to generated VERIFICATION.json. Browser tests use a simulated AE transport, including a separate test-only extended catalogue fixture. Review is self-review. Actual AE execution, native Undo/Redo, installer execution and performance on artist projects remain unverified.

## Current authorization and optimization

On 2026-10-29 the user explicitly confirmed continuing authorization to update main directly in NasaatR/FrameFlow-AfterEffects, resolving the previous automatic-review boundary. Recheck main and use an expected SHA without force; do not request routine branch/PR approval again.

2.4.2 retains the command/module foundation from the prepared 2.4.1 package, whose issued bytes remain unchanged. Frame/context edits no longer reapply appearance; repeated preference values do not cause new storage writes. Command/group indexes are prepared once, shared text/attribute updates avoid identical writes and scope/mode DOM nodes remain stable. A dialog revision prevents a dismissed/replaced preview from reopening over a newer dialog; this does not cancel an AE host call or retry a mutation.

A DOM-fixture comparison of 20 frame edits observed 140 CSS property writes and 40 dropdown HTML replacements in 2.4.1, versus zero and zero in 2.4.2. This measures simulated DOM work, not real AE speed or frame rate. Source/ES3 and 229 tests currently pass; exact final browser/CI evidence belongs to VERIFICATION.json and the resulting SHA workflow. UI tests now wait for readiness instead of relying on a 100 ms startup delay.
