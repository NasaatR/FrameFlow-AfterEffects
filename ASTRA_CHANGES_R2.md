# FrameFlow 2.6.0 · Astra r2

## Install the patch

1. Quit After Effects. Extract `FrameFlow-AfterEffects_r2_input.zip` to a clean folder.
2. Extract `FrameFlow-AfterEffects_astra_r2.zip` into the same folder, next to `package.json`. Merge folders and replace matching files. The patch contains only changed and new files. No deletions are required.
3. Run `install/Install-Windows.cmd` or `bash install/Install-macOS.command` from the merged project. The installers back up the previous extension and enable unsigned CEP 12 panels for the current account.
4. Open **Window → Extensions (Legacy) → FrameFlow 2.6**. In **Report**, confirm `2.6.0 · Astra r2`, kernel `2.6.0` and `ready`.

The supplied Round 1 input has SHA-256 `92f89ce95e0dd538f4eedcd9370abe2b9392e9d37e38138628bcbf1e38508cf9`. The patch retains `com.frameflow.ae`, `com.frameflow.ae.panel`, the AE 25.x–27.x target and settings v4 with v1–v3 migration. The existing installers read the version from the manifest.

## What artists will see

- **Smart Shift.** Hover over a shift arrow or tab to it. The composition bar shows **Alt: Smart Shift** on Windows or **Option: Smart Shift** on macOS, with Russian labels when selected. Holding the modifier highlights the arrows. Clicking with it uses the current AE selection for that action and leaves the saved mode intact.
- **Target hint.** A diamond indicates selected keys in scope. Stacked layers indicate Layers + Keys. The tooltip and accessible button names give the full target. A narrow dock uses compact icons. The hint disappears for an unknown target, an empty explicit selection or a stale connection.
- **Change Plan.** Enable Preview, click an arrow, then expand the inline plan using its header button. The dialog shows how many layers must use fewer frames. Layers with no usable frames appear separately as skipped. Apply stays visible while the details scroll. Esc returns focus to the initiating control.
- **Example.** If the requested move is +5 frames and A has two available frames while B has none, the plan shows one limited and one skipped layer. A’s edge and affected animation advance two frames together. B remains in place. The Cancel all policy still blocks the edit.

## Implementation and safeguards

- `src/core.jsxinc` and `src/panel-host.jsxinc` attach optional `hasSelectedKeys` and `hasSelectedKeysInSelection` booleans to public snapshots. They describe the whole composition and selected layers respectively. The panel chooses by scope. Neither field contributes to the composition token.
- A read examines selected layers first and shares limits of 24 layers, 32 selected properties and 512 keys on those properties. The fallback can check at most 16 individual keys. It reads no key values and never walks the property tree for a hint. An inconclusive read omits the field. A small selected subset can still provide a hint in a large composition.
- `src/commands/offset.jsxinc` resolves Smart Shift again at execution. A captured Smart Shift records the selected layer IDs, property paths and key indices, including an empty selection. A selection change before Apply cancels the write before the Undo group opens. The indicator never drives an edit.
- The inline and modal views share the captured preview and `mediaClamped` count. Expanding sends no additional host request and preserves the ID, CTI, scope, retry context and original two-minute lifetime. The modal links the limit notice to Apply for assistive technology.
- CEP checks the version and `astra-r2` kernel revision. Incomplete confirmations leave the result uncertain, trigger read recovery and never replay a write. The ES3 dispatcher checks field names and operation types and escapes UTF-16 surrogate units in JSON. The bootstrap retains error context when a host error contains truncated text.
- The panel uses neutral grayscale and full outlines. It respects both the motion switch and system reduced motion. Physical RU/EN shortcuts leave text editing, AltGr and IME composition intact. The palette uses a single keyboard focus point for its result list. Losing window focus or hiding the panel clears the live modifier.
- Local defaults detect unreadable or concurrently changed data. A failed reset keeps the current settings intact. Copies and exports distinguish unsaved values, and a delayed clipboard callback preserves a newer Paste draft.

## Verification

| Check | Result |
| --- | --- |
| Supplied input | 378 passing tests before modifications |
| `node tools/check.cjs` | 420 passed, 0 failed, 0 skipped, 0 cancelled. Node 24.24.0, regenerated host, simulated AE/CEP/DOM and panel JS syntax |
| `node tools/es3-check.cjs` | 12 of 12 passed with Acorn 8.19.0, including the bundled host, source modules and native test script |
| `node tools/browser-check.cjs` | 40 of 40 passed in Chromium 141.0.7390.0 with Playwright 1.62.1 and a simulated AE connection |
| `python3 tools/package.py --output-dir artifacts` | Full local build, manifest and path checks, macOS shell syntax, browser source hashes, ZIP contents and SHA-256 inventory |

The 42 added automated tests cover host hints, captured selections, malformed or late replies, limited media, keyboard handling, defaults and clipboard races. The seven added browser checks cover both languages, Dark, Light and Follow AE, pointer and keyboard interaction, reduced motion, modal focus and a 2,000-layer fixture. Browser checks use 320 × 280 and 360 × 290 docks, with additional widths for the Option label and long counters.

[Verification report](VERIFICATION.json) · [Test log](docs/verification.log) · [Merged-tree checksums](CHECKSUMS.sha256) · [Native AE checklist](docs/AE_SMOKE_TEST_RU.md)

The browser executable can be supplied through `FRAMEFLOW_CHROMIUM`. Checksums cover the complete merged project. The local full build serves as a verification reference. The delivered ZIP is the overlay described above.

**Native checks still open.** No Adobe host or Windows/macOS desktop was connected. Verify AE 25–27 docking and display scaling, native modifier delivery, selection APIs, source handles, Undo/Redo, clipboard permissions and installer behavior on a project copy. The native JSX smoke test was parsed only.
