# FrameFlow AE 2.5

A compact CEP 12 panel for timing commands around the After Effects playhead.

**[Инструкция на русском](README_RU.md)** · [Changelog](CHANGELOG.md)

The 2.5.2 installable archive is distributed separately. Quit After Effects, extract the complete ZIP and run `install/Install-Windows.cmd` or `install/Install-macOS.command`. Launch AE and open **Window → Extensions (Legacy) → FrameFlow 2.5**. Target: AE 25.x–27.x / CEP 12. The installer backs up the previous extension and enables unsigned CEP 12 panels for the current account. This is a source distribution, not a signed ZXP or GitHub Release. Installed users need no Node, Python, server or network access from the panel.

## Workflow

The panel starts in **Auto / Layers and Keys**, including after upgrading. Auto uses the selected AE layers, or all composition layers when none are selected. Explicit Selected never expands scope. Enable “Remember scope and mode” in settings to retain a different startup context. Frame step, presets and appearance remain saved independently.

Choose frames with presets, stepper, Shift, wheel, slider or half/one-second shortcuts. Use **Before − / Before + / After − / After +**. Minus moves earlier; plus moves later. In Layers and Keys, layers entirely on that side move together with their keys; on a crossing layer with keys on both sides, only the keys on the chosen side move. Other crossing layers retain the edge offset. A key at the cursor belongs to After. The offset request reads the current cursor and selection in AE. The host checks the captured targets before writing. Close Gap uses the same scope independently of step and mode. Turn on **Preview**, then press a direction or **Close Gap** to build a plan in the panel. Click **Preview** again to return to direct edits. Expand **Details** for per-target changes and preflight reasons. **Apply Plan** rechecks and applies the captured plan within two minutes. **Esc** dismisses the plan. Undo/Redo is native to AE.

**Key conflicts:** if an offset would collide or reorder keys, the blocked plan shows both key times. Choose **Preview without conflicting layers**, then **Apply Plan** to move the remaining eligible targets by the original step. This is a one-time choice.

**Footage and precomp source limits:** by default, a crossing layer requiring unavailable source frames stays completely unchanged, including all its keys. Other valid targets proceed. The status, preview, report and event history show the number of layers without source handles. Select “Cancel everything” in settings for the previous all-or-nothing media policy. Relevant locks, unsupported partial-key targets, collisions and runtime verification failures still block or recover the operation. The panel does not extend footage with invented frames.

The default 360 × 290 panel places scope, shift mode, the four direction buttons, Close Gap and Preview directly on the panel. **Time** and **Arrange** open compact button groups below the toolbar. Dark, Light and Follow AE use a monochrome palette.

**In/Out** opens a preview before changing any edge. On a layer crossing the cursor, Before moves In and earlier keys, and After moves Out and later keys. Other in-scope layers use the ordinary offset rules. The plan blocks a trim that would hide a visible key. Use **Time → Save current step to Quick Steps** to save the current value.

### Offset options and timing tools

- **Settings → Workflow → Filters, labels & precomps** controls nesting depth, key labels and skip rules. At depth 0, offsets use the current composition. Depth 1 edits direct sources of precomp instances crossing the cursor. Depth −1 follows all levels. **Inspect precomps** (in **Time** or Offset Options) runs a read-only analysis of precomp instances, shared sources, external uses, FPS mismatches, Stretch, Time Remap, proxies, locked layers, and protected regions, and lets you pick the depth in scope. The preview names each target composition. Shared sources are edited once when every instance has the same mapping within scope. External uses, incompatible timing and affected protected regions block the plan.
- Protected regions are checked on source compositions and layer instances. **Settings → Workflow → Filters, labels & precomps → Skip during offset** can keep a layer when trimming it would clip a protected region. Nested source edits still check protected time and shared instances before writing.
- **Protect labels** pins keys with the selected label IDs. **Only these labels** moves matching keys. A whole-layer move is skipped if it would carry a protected key. Layers + Keys can move the eligible keys without shifting the layer. AE controls label colors. Read the actual label IDs from selected keys or choose the slots directly.
- **Time → Marker reference** uses a fixed guide layer. Each guide marker adds one step to targets on the chosen side. A target two markers away moves by two steps. The guide layer stays fixed. Clear the session reference to resume cursor-based offsets. Marker references also work with nested offsets. FrameFlow maps the guide boundaries into each nested source while preserving the guide layer and the crossing instance bounds.
- **Time** also offers a signed session counter, selected key or layer measurements, and a range from the cursor you can use as a step or apply to the AE work area. The step field accepts arithmetic such as `2*12+5`. Use [KBar](docs/KBAR.md) or Shift-click a direction for a one-time step.

## Insert / Remove Time

Open **Time → Insert Time / Remove Time**, using the current frame step and scope. A policy dialog and checked preview always precede Apply. Composition duration remains unchanged. These commands never delete layers or keys.

- **Keep** (default): leave crossing layers and all their keys entirely unchanged. Later layers move with all native keys, audio and media by the requested interval.
- **Retime Animation**: for supported crossing animation, adjust Out and move keys after the insertion point / removed interval. Video, audio, precomp, Time Remap and reverse-Stretch crossings need a manual split in AE or Keep.
- Removal uses **[cursor, cursor + frames)**. A key inside that interval, a layer boundary inside it or an overlapping duration marker blocks the applicable operation before writing. A key at the exclusive end may move to the cursor. No automatic layer splitting is performed.
- Composition markers participate only when enabled in Settings. Protected regions, collisions, relevant locks and unsupported partial properties retain strict preflight. Cached plans recheck bounds, scope, keyed-property structure and native values before applying.

## Align / Stagger / Sequence

Open **Arrange**, choose an operation, then **Preview Changes → Apply Plan**. Arrange always moves whole layers with all native keys, regardless of the shift mode. It uses the same Auto / Selected / All scope. Composition markers and composition duration stay unchanged.

- **Align In / Out to Cursor:** move each layer so its visible In or Out meets the AE cursor.
- **Stagger:** space layer starts by a positive whole-frame step; keep each duration intact.
- **Sequence:** place each layer after the previous Out with a nonnegative gap. Zero joins layers end to end.
- **Order:** Top → Bottom, Bottom → Top or Start Time (ties use layer index). Stagger/Sequence start at the cursor or keep the first layer at its original In. This is not selection click order.

The preview lists each layer's actual signed shift and In-point change in the chosen order. Layers outside composition bounds are counted; they are not trimmed. No nested source composition is edited. A changed target, order, scope, key set, key value or timing context rejects the captured plan. Locked moving targets block all writes. No-op layers avoid property scans and new Undo history; runtime failures use the existing bounded recovery. External expressions and actual native behavior still need an AE smoke test.

## Extending the panel

The 11 existing actions use one validated catalogue, shared button components and separately registered AE plan modules. Add a descriptor to expose an existing capability; add a plan module for a new operation. The build resolves modules and checks handler/UI links, while the host preserves the common preview/apply and recovery lifecycle. See [the extension recipe](docs/EXTENDING.md) and [agent navigation](AGENTS.md). Composite actions and read-only inspection extensions are planned separately.

## Settings and diagnostics

**English is the default language**, including upgrades without a saved language choice. Choose English / Русский in **Settings → Data**. Interface and diagnostics update immediately. Artist-authored composition and layer names remain unchanged. Preferences v1/v2/v3 migrate to v4. Existing step, presets, zero/false and customized appearance survive. Previous default density becomes compact. Context starts Auto / Layers and Keys unless explicitly opted into remembering it. Import retains the imported context in the current session; the startup rule applies on the next open. Unknown, corrupt or concurrently changed storage stays protected. **Appearance** offers density presets, a live example and exact sizes in pixels. **Workflow** groups timing rules and sync preferences. **Quick Steps** edits frame presets. **Data** exports/imports full JSON settings and copies/pastes or imports a scoped appearance JSON. The previous accent is displayed as its neutral tone.

“Report” opens and copies diagnostics on click, with Clipboard API fallback and selected text if both methods fail. Transport failures pause polling until Refresh; uncertain writes are never automatically replayed.

## Development and validation

`src/core.jsxinc` contains timing and bounded recovery. `src/panel-host.jsxinc` is the data-only AE/RPC adapter. `extension/js/bridge.js` retains explicit global registration and single-flight transport. `extension/js/panel.js` implements the controls and acknowledged settings writes.

- `node tools/build.cjs`: generate the complete ES3 host.
- `node tools/check.cjs`: strict ES3, pure timing and simulated AE/CEP/DOM regressions.
- `node tools/preview.cjs`: regenerate the standalone read-only UI demo.
- `python3 tools/package.py`: checks, preview, local paths, shell syntax and checksum-verified ZIP in `artifacts/`.

Maintainer tools need Node >=20 with Acorn 8.17.0 or bundled Acorn through `--expose-internals`, Python 3 and Bash. Read-only CI runs on main pushes and PRs, checks Chromium layout/interactions with a simulated AE transport, runs packaging and uploads a separate checked build plus browser screenshots. Browser tooling uses isolated Playwright 1.62.1 and is not part of the installed panel. Issued ZIPs remain unchanged under `downloads/`.

The user confirmed the After −5 and conflict-preview workflows in 2.4.13 on AE 27.0x78. The 2.4.2 manifest excluded After Effects 2027 (27.0). The updated range is checked during packaging. The finite-media and precomp failures are reproduced in the regression suite. **2.5.2 host behavior, native Undo/Redo, clipboard and docking require an actual AE smoke test.** DOM tests simulate wiring. The package records which browser checks were run and ties any Chromium results to the exercised source files. See [verification](VERIFICATION.json) and [smoke test](docs/AE_SMOKE_TEST_RU.md).


## Roadmap and updates

See [the updated roadmap](ROADMAP_RU.md): 2.4.2 introduced command/module extension contracts after Align / Stagger / Sequence on top of the compact bilingual UI and interval commands. Next is read-only nested-composition analysis; recursive retiming remains a separate, unimplemented stage. The duplicate timeline stays removed. Updates go directly to main as authorized by the project owner, preserving history with an expected-head fast-forward. There is no manual branch merge required for routine updates.

After updating, verify matching panel/kernel versions and `ready` in the report.
