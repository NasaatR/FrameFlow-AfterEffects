# Changelog

## 2.7.0

Optional cascade with fixed source clock, guarded live shift review, local timing strips, clipboard import and bilingual workflow settings.

## 2.6.0 · Astra r2

- Hover or focus a shift arrow to discover Smart Shift. Hold Alt or Option to highlight the four arrows. An optional composition indicator distinguishes selected keys from Layers + Keys.
- Expand an inline Change Plan without recalculating it. The dialog names the number of layers limited by the source separately from skips. Apply keeps the original targets and expiry.
- Recheck selected keys before applying a Smart Shift plan. An unreadable selection cannot silently broaden a Smart Shift to layers.
- Preserve unsaved settings, newer paste drafts and concurrent local defaults. Reject malformed CEP confirmations without replaying an edit. Improve bilingual keyboard handling, focus return and reduced motion.
- Keep CEP IDs and preferences v4. The AE menu reads **FrameFlow 2.6**. See [Astra r2 verification and installation](ASTRA_CHANGES_R2.md).

## 2.5.9 · Astra r1

- **Layers + Keys Crossing Shift & Mode Simplification (`src/core.jsxinc`, `src/commands/offset.jsxinc`, `src/marker-reference.jsxinc`, `extension/index.html`, `extension/js/panel.js`, `extension/js/model.js`):**
  - Remove `keysSpanCursor` / `spansKeys` edge-suppression so default `Layers + Keys` moves a crossing layer's `In` (Before) or `Out` (After) together with earlier/later keys and layer markers while keeping `Start` and the opposite edge fixed, and whole layers on the chosen side move as a unit.
  - Consolidate shift modes to 4 (`Layers + Keys`, `Layers`, `Keys`, `Selected Keys`), migrating legacy `edges` settings/requests cleanly to `Layers + Keys`.
  - Add **Alt/Option-click** (and bilingual Command Palette) **Smart Shift** (uses `Selected Keys` when keys are selected in AE, else `Layers + Keys` without altering saved mode) and **Use available frames** clamped-source shifting (moving edge + keys by the same available whole frames per layer with clean fractional-FPS reporting).
- **Self-Healing Automatic Sync (`extension/js/bridge.js`, `extension/js/panel.js`, `src/panel-host.jsxinc`):**
  - Remove permanent `connectionFailed` lockouts: keep last comp & selection count (`selected/total`) visible across transient timeouts or Footage/Project viewer focus, retry reads automatically on focus / pointer entry / visibility / idle heartbeat, and join or refresh stale/empty selection on first click (including pre-click empty-selection race in `Selected` scope).
  - Preserve write safety: only reads retry automatically; lost edit replies keep a visible timeline-check warning after reconnect; scrubbing keeps the comp token while captured plans pin CTI separately; kernel loader enforces `revision: "astra-r1"`.
- **Panel & Tooling Polish (`extension/css/panel.css`, `extension/js/panel.js`, `tools/es3-check.cjs`, `tools/preview.cjs`):**
  - Enforce pure neutral `R=G=B` monochrome CSS with zero left vertical borders, collapsible label/marker filters, `Use work area length` in `Time`, default `Remember scope and mode`, offline `½ s` / `1 s` fallback (24 fps), strict ES3 trailing-comma / `let` rejection, and `data-frameflow-demo` isolation for `PREVIEW.html`.

## 2.5.9

- **Dock UI Hierarchy & Visual Polish (`extension/css/panel.css`):**
  - Replace individual heavy-bordered Scope and Mode boxes with calm recessed segmented tracks; keep all 5 shift modes (`Layers + Keys`, `In/Out`, `Layers`, `Keys`, `Sel. Keys`) on one crisp line down to `320 px` without two-line wrapping.
  - Slim the frame stepper (`− [N] +`), slider rail, and topbar icons, and restyle Quick Step / time preset chips without inactive box outlines.
  - Frame `Before cursor` / `After cursor` shift buttons as the clear primary focal deck, calm the bottom utility row (`Close Gap`, `Preview`, `Time`, `Arrange`) into a low-profile ghost toolbar, and add responsive breathing room (`@media (min-height: 360px)`) for taller docked panels while preserving zero-scroll fit at `360×290` and `320×280`.

## 2.5.8

- **Flicker-Free Background Sync (`extension/js/panel.js`):** Separate silent background polling and `focus` refreshes (`backgroundRead()`) from foreground `busy` state so periodic AE sync no longer toggles `aria-busy`, pulses `#status-icon`, or disables all controls (`opacity: 0.38`) every 1.8–3 s.
- **Click-During-Sync Handoff & Error Recovery (`extension/js/panel.js`):** Foreground actions clicked while a background read is in flight now wait seamlessly for the in-flight single-flight read instead of being swallowed on focus or colliding in RPC, and silent sync clears stale error status automatically once a composition becomes active again.
- **Regression Coverage (`tests/ui-dom.cjs`, `tools/browser-check.cjs`):** Add automated DOM/RPC tests for flicker-free background sync, click-during-sync handoff, and error recovery, plus a Chromium `MutationObserver` check confirming zero DOM mutations during unchanged background sync.

## 2.5.7

- **I18n Parity & Diagnostics (`extension/js/i18n.js`):** Add missing EN/RU translations for `Key labels: choose unique numbers from 0 to 16.` (preventing partial-Cyrillic text in English mode), `Interval operations require a preview before applying.`, and `Key labels updated.`.
- **Test Determinism & Browser Error Gating (`tests/ui-dom.cjs`, `tests/frontend.cjs`, `tools/browser-check.cjs`):** Replace fixed `250–300 ms` `setTimeout` waits racing the `220 ms` `persist()` debounce with deterministic `h.until(...)` checks, capture `console.error` alongside `pageerror` in headless Chromium, and add EN/RU i18n parity regression coverage (`327` unit/DOM/host tests + `31` Chromium checks).
- **Documentation & Release Lock:** Final polish across `README.md` (badges, `PREVIEW.html` interactive demo notes, Settings snapshot copy/paste workflow, and Verified Checks table), `README_RU.md`, `HANDOFF.md`, `ROADMAP_RU.md`, `docs/STATUS.md`, and `docs/AE_SMOKE_TEST_RU.md`, packaged as verified `FrameFlow_AE_2.5.7.zip`.

## 2.5.6

- **Quick Command Palette (`Ctrl/Cmd+K` or `/`) & Layout-Independent Shortcuts (`extension/js/panel.js`, `extension/css/panel.css`, `extension/index.html`):**
  - Bind all panel shortcuts (`R`, `P`, `G`, `T`, `A`, `M`, `S`, `[`, `]`, `1–8`, `,`, `?`) via physical `KeyboardEvent.code` (with `e.key` fallback), keeping every hotkey functional under both English and Russian keyboard layouts, and expose `aria-keyshortcuts` on primary controls.
  - Add an in-dialog **Quick Command Palette** (`Ctrl/Cmd+K` or `/`) indexing all `FFCommands` actions (including catalogue extensions), Time tools, Quick Steps, `½ s` / `1 s`, Mode/Scope cyclers, Offset Options, Settings tabs, Refresh, Report, and Help with bilingual (`EN` + `RU`) out-of-order fuzzy matching, session frecency ranking, `Shift+Enter` previewing for shifts/gap, full ARIA combobox/listbox navigation, clean focus restoration, and `320×280` reflow safety at `48 px` text.
- **Snapshot Pre-Flight Diff (`Merge` / `Replace`), Modified Tracking & Enriched Report (`extension/js/model.js`, `extension/js/panel.js`):**
  - Add `FFModel.diffSettings()` and upgrade `FFModel.parseImportedSettings()` to accept partial settings snapshots and `v1–v4` payloads with explicit **`Merge changed` / `Replace all`** mode selection (auto-selecting `Merge` for partial overrides without clobbering unrelated preferences).
  - Add live pre-flight diff previews (`#appearance-paste-preview`, `#settings-paste-preview`) with schema-migration notices, `Escape` invalid-JSON draft recovery without closing Settings, live modified-override counts on section Reset buttons and `#defaults-status`, and layer/defaults/filter context in the English/Russian **Report**.
- **Tests & Docs:** Expand automated tests to `326` unit/DOM/host checks (`node tools/check.cjs`) and `31` Chromium checks (`tools/browser-check.cjs`), and refresh `README.md`, `README_RU.md`, `HANDOFF.md`, `ROADMAP_RU.md`, and `docs/STATUS.md`.

## 2.5.5

- **Performance & Listener Lifecycle (`extension/js/panel.js`):** Fix a DOM `pointerdown` listener leak when reopening Settings or switching languages by moving outside-click popover dismissal to one lifecycle-managed document listener, stop polling wakeups when `document.hidden` is true (`visibilitychange` restarts polling on resume), and replace `M.selected(state).length` array allocations in `render()`/`available()` with a zero-allocation `countSelected()` helper.
- **WCAG 2.2 AA Accessibility & Keyboard Flow:**
  - Upgrade `#settings-nav` / `[data-settings-page]` to full WAI-ARIA APG `role="tablist"` / `role="tab"` (`aria-selected`, roving `tabindex`) / `role="tabpanel"` with automatic arrow-key activation and add arrow-key navigation to `#presets`.
  - Isolate background `#app` via `aria-hidden` and `inert` when `#overlay` opens, move focus cleanly into `#accent-popover` on open and back to `#accent-swatch-btn` on close, and make read-only scrollable dialog bodies (Help, Change Plan) keyboard-focusable (`tabindex="0"`, `role="region"`) so `PageDown`/`ArrowDown` scroll works at `320×280`.
  - Add sequential `<h1 class="brand-title">` → `<h2>` heading hierarchy, `role="group"` / `aria-labelledby` / `aria-describedby` wiring, and `role="img"` on `#appearance-sample`.
- **Contrast, Target Size & Reflow (`extension/css/panel.css`):** Introduce neutral `R=G=B` `--control-border` tokens (`#737373` dark / `#7d7d7d` light) for `≥ 3:1` interactive border contrast, tune Light `--muted` to `#595959` (`≥ 4.5:1` even on `--hover`), ensure `≥ 24 px` minimum interactive target height on compact controls and range sliders, and harden `.popover-head` and inline-plan wrapping at `48 px` text on `320×280`.
- **Docs:** Refresh `README.md` and `README_RU.md` with scannable Settings Snapshot & Shortcuts tables.

## 2.5.4

- Add **Align Center to Cursor** (`alignCenter`) in `Arrange` (`src/core.jsxinc` + `extension/js/commands.js`) to center whole layers and all native keys on the AE CTI inside the same preview-required Undo contract.
- Upgrade **Stagger** and **Sequence** (`showArrange`) with smart time/math input (`0.5s`, `250ms`, `1m`, `12/2`, `0` for Sequence), live seconds readout, quick-step preset chips, `ArrowUp`/`ArrowDown` stepping, and blur/Enter commit; also pass the active composition FPS (`compFd()`) to `Shift`-click one-shot step prompts and support `m`/`min`/`мин` minutes in `FFModel.parseFrameStep`.
- Add **HEX / RGB / HSL / Tone** format switching and non-gray monochrome cue inside the Accent popover picker (`#accent-popover`), supporting `#RGB`, `#RRGGBB`, `rgb(...)`, `hsl(...)`, `%`, and `118–255` tones while preserving partial typing and invalid `Escape` recovery.
- Add panel keyboard workflow accelerators (`1–8` Quick Step slots, `[` / `]` step `±1` / `Shift ±10`, `M` cycle Shift Mode, `S` cycle Layer Scope) and swatch-grid arrow navigation.
- Harden Settings & responsive edge cases: protect `320×280` layouts against extreme physical values (`fontSize: 48`, `rowHeight: 160`, `spacing: 64`, `radius: 48`), revert invalid drafts on `Escape` without dismissing open dialogs, keep per-slider Reset buttons usable on invalid input, auto-commit valid main frame expressions on `blur`, propagate custom defaults immediately on `#save-defaults`, and add `touch-action: manipulation` on sliders.

## 2.5.3

- Add race-protected **double-click slider reset** (`dblclick` on track/thumb without hijacking numeric text selection) plus accessible single-parameter Reset buttons across all sliders (`#frame-slider`, `#zone-slider`, `fontSize`, `rowHeight`, `spacing`, `radius`, `poll`, `accent`, and accent popover slider).
- Pair Appearance & Sync sliders with **unbounded physical numeric ranges** beyond convenient slider rails (`fontSize` `8–48 px`, `rowHeight` `20–160 px`, `spacing` `0–64 px`, `radius` `0–48 px`, `poll` `250–60000 ms`), dynamically extending the rail and showing an extended `+` indicator without clamping valid typed values.
- Audit and align **control semantics**: instant toggles (`High contrast`, `Panel animation`, `Remember scope and mode`, `Move composition markers`, `Refresh automatically`) use accessible `role="switch"` monochrome switches, multi-select skip filters keep checkboxes, Density presets highlight the active match (`Compact` / `Balanced` / `Large`) or display a `Custom` pill, and Offset Options adds quick depth chips (`0`, `1`, `−1`) and `Clear labels`.
- Upgrade **Accent tone** to a compact swatch button + editable hex/tone input (`#RRGGBB`, `#RGB`, or `118–255`) + Reset + themed `R=G=B` monochrome popover picker with WCAG contrast readout and layered `Escape` focus return; fix `.pick-list` selected row styling for CEP 12 (Chromium 99) and listen live to `ThemeColorChanged` in Follow AE mode.
- Add one-click **Copy settings**, **Paste settings**, **Save current/pasted as local defaults**, **Export defaults**, **Restore factory defaults**, and scoped resets for **Workflow** and **Quick Steps**.
- Upgrade the frame step input to parse time units (`0.5s`, `250ms`, `18fr`, `00:00:01:06`) alongside arithmetic, display live seconds (`#step-duration`), step with `ArrowUp`/`ArrowDown`, and add panel keyboard shortcuts (`P` Preview, `G` Close Gap, `T` Time, `A` Arrange, `,` Settings).

## 2.5.2

- Expand read-only nested-composition analysis (`Inspect precomps` in Time and Offset Options) to report source/instance counts, shared sources, external uses (`usedIn`), shared timing/depth conflicts, FPS mismatches, positive/reverse Stretch, Time Remap, active proxies, locked precomp layers, and source/instance protected regions without writing to AE.
- Fix host timestamp formatting to emit locale-independent UTC ISO-8601 (`YYYY-MM-DDTHH:MM:SSZ`), preventing non-English OS timezone strings from leaking into English reports.
- Revalidate composition markers before applying a captured Close Gap plan, skip separated Position leaders in `measureTime`, apply bounded subframe readback tolerance in `setZone`, guard temporal ease verification on discrete properties, and verify full mapped marker arrays on shared nested sources.
- Fix invalid `@keyframes appear` CSS rule so the Panel animation setting works (while respecting `prefers-reduced-motion`), keep active button text crisp at `--text` in Dark and Light themes, stop disabled buttons from flashing on hover, hide the Demo button once demo mode is active, keep the arithmetic tooltip on the frame input across renders/language switches, fix singular/plural plan summaries, and set `text/plain` MIME type when saving TXT reports.
- Add scoped **Paste appearance** directly in Settings → Data alongside file import, and complete Russian diagnostics for nested, marker-reference and time-tool messages.
- Harden Windows and macOS installers (full runtime file hash/existence checks, dynamic manifest metadata on macOS, `-LiteralPath`/`-Force`/`-Encoding UTF8` on Windows, staging cleanup on failure), enforce single-version validation across all runtime files, add `.gitattributes` for clean LF/CRLF handling, and fix POSIX path handling in `tools/package.py` on Windows.

## 2.5.1

- Put scope and five shift modes on compact buttons. Time and Arrange open inline button groups.
- Add a Preview switch for shifts and Close Gap. Keep required previews and checked Apply behavior.
- Use neutral tones in Dark, Light and Follow AE, including when loading older colored accent preferences.
- Rebuild Settings with Appearance, Workflow, Quick Steps and Data tabs, live appearance controls, numeric sizing, and scoped appearance copy/import.

## 2.5.0

- Carry the legacy 2.4 series to 2.5. The build checks single-digit minor and patch fields and matching panel, host and manifest versions. CEP bundle and panel IDs stay the same.

## 2.4.14

- Send ordinary offsets to AE in one CEP request. The host reads the current cursor, selection and marker reference in that request.
- Show offset and Close Gap previews in the panel. Expand Details to render the target list and preflight reasons.
- Apply a captured plan or request a one-time preview without conflicting layers in a single host call with the original context check.
- Format the technical report once for direct writes.

## 2.4.13

- Isolate the browser test for the blocked key-conflict dialog from earlier arrangement edits.

## 2.4.12

- Show the property and before/after times of both keys when an offset would collide or change key order.
- Offer a fresh, one-time preview without conflicting layers when other targets can still move. Apply verifies the same plan and leaves each omitted layer intact.

## 2.4.11

- Check the available source span of precomps before extending their In or Out. The existing source limit policy keeps exhausted instances and their keys in place, or blocks before the first write.
- Revalidate source handles before applying a captured plan, including targets inside nested compositions.

## 2.4.10

- Accept bounded subframe rounding after AE writes a moved time, including native layer markers. Keep preview revalidation, untouched times and key attributes strict.
- Use the same readback precision during rollback. Flag potentially partial changes when recovery cannot be confirmed.

## 2.4.9

- Add In/Out + Keys as a previewed offset mode. On crossing layers, move the relevant layer edge and keys on the chosen side. Preflight rejects trims that would hide previously visible keys.
- Save the current frame step directly to Quick Steps from the Time menu or Settings.
- Read protected regions on both the source and its instance. Optionally keep affected layers intact and continue with eligible layers.
- Check only the nearest keyframe endpoint needed to rule out out-of-scope properties.

## 2.4.8

- Combine marker-reference offsets with nested source retiming. Map marker boundaries and signed steps through the instance Stretch, and verify guide times and shared source usage before applying.
- Inspect precomposition hierarchy within the current scope and pick a depth without writing to the project.
- Load label filter slots from selected AE keyframes. The marker reference picker lists layers with markers and keeps Clear available for stale selections.

## 2.4.7

- Add direction-aware offsets inside nested compositions with depth control and a required preview. Show composition and layer names in the plan.
- Add key-label protection, an inverse label filter, selected-key labeling and explicit policies for locked layers, disabled layers and unsupported properties.
- Add offsets from a layer’s markers, a signed session frame counter, distance measurement and a frame-step calculator. Expose the four directions and their nested variants to KBar.
- Reject offset trims that would cut a protected region in a precomposition source. Recheck the region immediately before applying a captured plan.

## 2.4.6

- Resolve separated Position axes through their leader, show the affected axis in previews, and traverse overlapping property groups once per scan.
- Preserve discrete keyframes without calling unsupported temporal Bezier controls. Shift button tooltips spell out the direction of movement.

## 2.4.5

- Between keyframes on a crossing layer, Layers + Keys offsets only the requested side’s keys. The layer keeps its timing and stationary keys stay native.
- Report moved keys and retain the operation phase and target in failure history.

## 2.4.4

- Recover composition reads when After Effects invalidates cached project or composition references. Resolve the active project once per read and track its root folder.
- Discard pending previews on a failed read or target change. Check the current composition again before applying edits.

## 2.4.3

- Admit After Effects 2027 (27.x) in the CEP manifest. Keep the existing extension IDs, menu entry, settings and timing commands.
- Read the actual package version, host range and menu label in the Windows installer, verify critical installed files and use the recorded installation version for rollback.
- Align installation instructions and validate AE 25–27 coverage in the packager. Actual AE 27.0 loading remains a host smoke test.

## 2.4.2

- Publish the extensible command/module foundation after explicit authorization to continue direct main updates. Preserve the issued prepared 2.4.1 archive.
- Avoid appearance recalculation during frame/context edits and redundant preference writes. Prepare command indexes once; preserve scope/mode DOM nodes and skip identical text/attribute writes.
- Respect dismissed/replaced preview dialogs when slow read-only results arrive. Host calls are not cancelled or replayed by this UI behavior.
- Add regression/browser checks for retained DOM nodes, avoided style writes, coalesced saves and delayed previews. Wait for UI readiness in the DOM harness instead of a fixed startup delay.

## 2.4.1 — prepared preview (issued bytes preserved)

- Move all 11 timing commands into a validated catalogue; generate toolbar/menu surfaces and localized labels through shared UI components. Preserve compact controls, themes, preferences and native timing semantics.
- Split plan preparation into build-time AE modules with one common registration/preview/apply lifecycle. Validate handler links, duplicate operations, UI ID conflicts and icons; keep strict final ES3, stale-target protection and no-replay RPC.
- Add project navigation and an extension recipe for future agents. Document composite actions, inspection contracts and generic forms as planned extensions rather than implemented features.
- Keep frame-independent Plan actions available during invalid frame drafts, skip unavailable menu items in keyboard traversal and reuse one eligibility snapshot per render. Repair the standalone demo title to follow the package version.
- Add module/catalogue extension regressions and a separate Chromium fixture proving new buttons/groups inherit layout and behavior without panel edits. Native AE acceptance remains separate.

## 2.4.0

- Add Align In/Out to Cursor, Stagger and Sequence with mandatory captured-plan preview, explicit stack/time order and cursor/first-layer anchors. Sequence accepts a zero-frame gap. Preserve subframes, durations, native animation, selection and composition markers.
- Reuse native whole-layer translation and bounded recovery; validate all targets before writing, including scope, ordering, source/stretch/timing and keyed-property changes. Keep one-shot application and no-replay transport.
- Show per-target signed shifts, chosen order and composition-boundary counts. Cap browser details without truncating the native plan. Skip property scans and Undo groups for unchanged layouts.
- Reset dialog scrolling on open and keep preview/apply actions in a separate visible footer, including keyboard focus traversal.
- Keep the compact bilingual panel; add Arrange to the existing action strip, with wrapping at narrow widths and large type. Expand regression/browser coverage and refresh the roadmap and stale status document.
- Real AE execution, Undo/Redo, installers and performance on artist projects remain separately unverified.

## 2.3.0

- Compact the panel to 360 × 290: Auto scope dropdown, smaller mode dropdown and arrow/count buttons. Remove duplicate direction/step labels, scope hint, CTI readout and preview-first toggle; preview any command through Plan.
- Default to English and add immediate persisted English/Russian switching, including own diagnostics, while preserving artist names. Migrate v1–v3 preferences to v4.
- Add Insert/Remove Time with mandatory checked preview and explicit Keep / Retime Animation crossing policy. Preserve composition duration and never delete layers or keys. Require a manual AE split for unsupported footage/audio/precomp/Remap crossings.
- Guard removed-interval keys/boundaries, duration markers, source limits, native keyed-property structure and stale plans. Preserve strict checks, no-replay transport and bounded recovery. Shift later native layers only once.
- Cover intervals, fractional timing, markers, language migration, compact menus and both languages in regression/browser checks. Native AE/Undo/Redo acceptance remains separate.

## 2.2.0

- Reorganize timing controls and label Earlier/Later directions with arrows, frame counts and words; align themes, spacing, settings and text-size behavior.
- Add bounded human-readable preview details: target layers, native-plan bounds, key counts, media skips and blockers. Keep diagnostics separate.
- Add preview-first for offset and gap removal, and apply a single cached native plan with a two-minute lifetime. Reject stale metadata/keys, expired/replaced plans and repeated application; keep no-replay transport and Undo/recovery.
- Add real Chromium layout/interaction CI through an isolated pinned browser dependency and include matching source hashes in build evidence. This still uses a simulated AE transport.
- Update the roadmap around the compact command panel, deferring interval operations and nested-comp analysis to their own stages.
- Publish routine updates directly to main with expected-head fast-forward, preserving prior downloads. Allow closing only the panel for update, with AE restart as a recovery step.


## 2.1.1

- Keep a finite-media crossing layer and all its keys unchanged when its source handles are exhausted; move other valid targets and report the count. Optional stop-all media policy; other strict checks remain atomic.
- Start Auto / Layers and Keys on every open by default, including upgrades. Add explicit opt-in to remember a different scope/mode; preserve timing and appearance.
- Compact the default panel to 420 × 360, reduce controls and spacing, combine composition/CTI and shorten inline descriptions. Keep full details in menu/help.
- Migrate settings to v3, compact previous default density and retain customized density/zero/false values.
- Include media-limit counts in preview, visible warning status, diagnostics and history; round diagnostic FPS.
- Reproduce the supplied ten-layer / five-frame / 24 fps case in both directions; verify media-only no-op, stop-all, relevant lock and unsupported-key blockers, preview and recovery after an injected write failure.

User confirmed 2.1.0 startup and Close Gap in AE 25.6.4x3. New 2.1.1 changes require an actual AE smoke test.

## 2.1.0

- Remove the duplicate timeline, layer list, drag editing, trim/split inspector and keyboard commands that moved the whole region.
- Always expose Before − / Before + / After − / After + in every mode. Restore Auto scope throughout the UI, offset adapter and Close Gap.
- Read current AE state before each action while preserving host stale-state and no-replay protections.
- Add persistent frame presets, stepper/Shift/wheel, quick slider and rounded half/one-second shortcuts, plus clear mode descriptions and scope feedback.
- Migrate v1 preferences to v2 without resetting explicit scope/mode/appearance. Preserve invalid input drafts and zero/false values.
- Exclude locked layers that have no targets on the requested side; keep strict failure for relevant locked targets and key collisions.

2.0.2 connection was confirmed by the user in AE 25.6.4. New 2.1 behavior still requires a real host smoke test.

## 2.0.2

- Explicitly export the completed host to `$.global.FrameFlowCEP` and dispatch RPC through the same qualified namespace, fixing the reproduced handshake failure with function-scoped `$.evalFile`.
- Capture AE/build/OS before loading and retain them on startup failure. Separate file loading from registration/version/dispatch verification.
- Preserve numeric engine script IDs separately from source filenames; report observed namespace and expected/actual host versions.
- Make scoped file evaluation the default host fixture, with detached-global, shadowing, construction-failure and end-to-end UI regressions.
- Add a reproducible package command, checked GitHub download, and read-only PR validation/build workflow.

Actual AE 25.6.4 execution remains to be confirmed.

## 2.0.1

- Replace implicit CEP ScriptPath startup with a version-checked, read-only host bootstrap using the installed extension path and `$.evalFile`.
- Generate plain ES3 host code without `#target`; test complete installed bytes without stripping directives.
- Surface bootstrap stage, original error message, source line and filename; retain AE environment diagnostics independently of active composition data.
- Pause automatic polling and focus retries after connection failures; allow explicit Refresh and prevent automatic edit replay.
- Distinguish read/bootstrap timeouts from uncertain writes. Reuse loaded matching hosts and retain RPC replay protection.
- Copy the report when the user opens it. Prefer synchronous CEP-compatible copy, fall back to Clipboard API, and report blocked copying accurately.
- Preserve extension ID, installation location, settings, timeline behavior and timing/editing algorithms from 2.0.0.

Host execution in real After Effects remains unverified; local checks use simulated AE/CEP/DOM.

