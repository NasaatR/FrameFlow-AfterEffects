# FrameFlow After Effects · Astra r1

This update applies to Nasaat’s FrameFlow 2.5.9 for CEP 12. It keeps both extension IDs, the existing preference format and the AE menu title. **Report** identifies the updated panel as **2.5.9 · Astra r1**. The first read reloads an older host even if its version number matches.

## Install the patch

1. Quit After Effects. Extract the original `FrameFlow-AfterEffects.zip` to a new folder. The repository root contains `extension/`, `src/`, `tests/` and `install/`.
2. Extract `FrameFlow-AfterEffects_astra_r1.zip` into that root. Merge the folders, replace matching files and keep all other files. The patch contains only changed and new files. It includes the rebuilt `extension/jsx/host.jsx` and the read-only browser demo `PREVIEW.html`.
3. Run the existing `install/Install-Windows.cmd` or `install/Install-macOS.command` from the merged folder. These installers back up the previous panel and enable unsigned CEP panels for the current account.
4. Open **Window → Extensions (Legacy) → FrameFlow 2.5**. Check **Report** for the Astra r1 identifier, loader status `ready` and core version `2.5.9`.

The SHA-256 of the original archive is `dcf5ec6509edf6fe87216cd202d5e647dcc7c6d9bb7abceee24d63e903bcac88`.

## Shifting around the playhead

| Mode | On a layer that spans the playhead |
| --- | --- |
| Layers + Keys | Before moves In, earlier keys and earlier layer markers. After moves Out, later keys and later layer markers. Start and the opposite edge stay fixed. |
| Layers | Uses the layer’s In point to determine its side and moves the whole layer with its animation. |
| Keys | Moves eligible keys on the chosen side. Both edges stay fixed. |
| Selected Keys | Restricts the key move to selected AE keys on that side. Both edges stay fixed. |

A key or layer marker exactly at the playhead belongs to After. In Layers + Keys, a layer entirely on the chosen side moves as a unit. The former In/Out setting and old `edges` requests map to Layers + Keys. Normal shifts run immediately. Preview is optional for them. Nested and marker-reference work, interval edits and arrangements retain a review step.

**Alt/Option-click an arrow** for Smart Shift. It uses Selected Keys when AE has selected keys in scope, even if they are all on the opposite side. With no keys selected it uses Layers + Keys. The saved mode stays unchanged. Search for “Smart Shift” or “Умный сдвиг” with Ctrl/Cmd+K. Shift-click still opens a one-time step preview.

### Media and write safety

- With **Use available frames**, a five-frame extension with two whole frames of available footage moves the edge, affected keys and layer markers by two frames. Each other layer keeps its own requested step. The status, preview and report identify source limits. With no usable frames the limited layer stays intact. **Cancel all** stops the complete operation before any write.
- Clamping applies to ordinary, positive-stretch finite footage and precomp offsets. Time remapping, reverse stretch and cumulative marker timing do not use that linear calculation. A traversed precomp instance keeps its own boundary to avoid applying the same offset twice. Composition markers remain opt-in.
- Bounds are read back before writing the layer’s keys and verified again afterward. An ignored or unexpected change triggers recovery of touched targets inside the same Undo group. If recovery cannot be confirmed, inspect the timeline and Report before repeating. Preflight also checks for key-order conflicts, protected trims, hidden keys and layers shorter than one frame.

## Automatic synchronization

The panel keeps the last composition and selection count visible while AE is busy or another viewer is active. It checks again on pointer entry, focus, visibility changes and the idle heartbeat. Hidden panels pause polling. The idle preference controls routine polling. Recovery stays enabled.

A click can join an in-flight read, including the first one after launch. A stale or empty selection triggers a fresh check. Live shifts resolve the active comp, selection and cursor in AE. **Selected** with zero layers never expands the scope. No edit targets a cached inactive comp.

Only metadata reads retry automatically. A lost edit reply leaves a visible warning even after reconnection. Check the timeline before repeating. Scrubbing updates the playhead without replacing the composition token. Applying a preview still requires the captured cursor and unchanged targets.

## Panel changes

- **Time** keeps Insert, Remove, Measure selection, Use work area length and Save step. The work-area command reads the current duration and sets the step without editing the timeline. **Arrange** keeps Align, Stagger and Sequence.
- Ctrl/Cmd+K finds the offset counter, marker reference, range from cursor and precomp inspection. Label filters sample real keys selected in AE. The common depth choices are current comp, direct children and all levels.
- The panel uses neutral grayscale, compact settings, physical-key shortcuts on EN/RU layouts, double-click slider resets and reduced-motion support. Remember scope and mode defaults on and respects an explicit opt-out. The ½ s and 1 s controls use the composition rate and fall back to 24 fps before the first read.

## Verification

- `node tools/check.cjs` rebuilt the host and passed 376 tests with zero failures, skips or cancellations under Node 24.24.0. Coverage includes simulated AE and CEP, cold start, timeouts, lost replies, inactive viewers, stale selection, all four directions, edge and marker alignment, limited sources, rollback, nested offsets, previews and the offline demo running with a simulated CEP host present.
- Strict ES3 parsing passed for all 12 JSX and JSXINC files including the generated host and native test. The gate rejects trailing commas, reserved declarations, modern syntax and unsupported runtime helpers. The generated bootstrap payload is also covered. Browser JavaScript syntax passed. `node tools/preview.cjs` rebuilt the offline demo.
- Chromium layout checks could not start because the Playwright browser executable was absent. Native After Effects, platform installers and native Undo/Redo were unavailable in the sandbox. The DOM and host simulations do not establish native compatibility.
- For a native smoke test, open a project copy and run `tests/native/After-minus-five.jsx` from **File → Scripts → Run Script File**. At 24 fps and CTI 141, After −5 should take keys 120, 150 and 168 to 120, 145 and 163. Out moves five frames earlier. In, Start and key values stay fixed. See [the full checklist](docs/AE_SMOKE_TEST_RU.md) for recovery, source handles and Undo/Redo.

The original release’s checksum file, verification JSON and log describe that supplied build. A full package build regenerates them. Use the results above for this patch.

## Deleted files

None. No file removal is required.
