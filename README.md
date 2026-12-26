> **Development has moved.** [Open the maintained project](https://github.com/duyuuu2159/duyu-offline/tree/main/apps/chordharbor). This repository preserves the original versions and history.

# ChordHarbor

[简体中文](README.zh-CN.md) · [How the model works](docs/model.md) · [Example song](examples/harbor.json) · [MIT](LICENSE)

Find a guitar chord by name **or by the frets under your fingers**, then work out how to get to the next chord. ChordHarbor is a local practice desk for standard six-string guitar. There is no sign-in, server, sample download or runtime dependency.

![The four-bar Cmaj7 Am7 Dm7 G7 example in ChordHarbor](docs/desktop.png)

**Language links.** Open `chordharbor.html?lang=zh-CN` or append `?lang=en` to the editor URL to choose the initial UI language. Without a recognised value the usual default applies. The language switch stays available.

## Play in a minute

1. Download and extract the source archive. Open **`index.html`** in a modern desktop browser, keeping `src/` beside it. Or open the standalone `chordharbor.html` built below. The instrument is silent until you press a playback control.
2. Press **Play all**. The example has a deliberately high Am7. Press **Smooth shifts** and listen again: the fifth-position Am7 becomes `x 0 2 0 1 0`. The model score falls from 164 to 95. Undo, select Am7, lock it, then smooth again to keep the high color.
3. Click the small **magnifying glass and fret code** below the neck. Enter `x02010`. Both `Am7` and `C6/A` fit those exact notes. Choose either label to replace the current bar.
4. Open **Files** to export a JSON project, a WAV practice track or a printable chord sheet. Reopen [the example JSON](examples/harbor.json) to reset the progression, or choose **Edit → Restore example**.

[Mobile layout](docs/mobile.png) · [Left-handed view with degrees](docs/left-degrees.png)

## Explore

- **Voicings.** Pick a root, quality and sounding bass. Use the arrows to move one shape, or click the counter to browse a paginated gallery. Rank is a heuristic, not a performance instruction.
- **Fretboard.** High E is at the top. Large dots play individual strings; small rings choose a nearby complete shape using that position. Orange marks the root. On narrow screens a six-fret window follows the hand. The left-handed switch mirrors both diagrams without changing pitch or the order of fret codes.
- **Progression.** One to twelve bars, four beats each. Add duplicates the selected bar, unlocked. Move it, edit it, remove it or undo. Lock preserves that shape during optimization; manually changing the root, quality or bass selects a new unlocked voicing.
- **Editor.** Enter `Cmaj7 Am7 Dm7 G7` or `C G/B Am7 Fmaj7`. Separate bars with whitespace, commas or vertical bars. Transpose by semitone before applying. Replacing bars rebuilds the shapes and clears locks; undo restores the previous selection.
- **Sound.** Set 52–168 BPM, then strum or pick. A deterministic damped-partial synthesizer renders the same notes and timing for playback and mono 24 kHz PCM16 WAV export. No microphone or external MIDI device is needed.
- **Shortcuts.** `[` / `]` changes voicing. Space on the page plays or stops; an already focused button keeps its normal Space action. Esc stops playback. Ctrl/⌘ Z undoes; add Shift to redo. Text fields keep native editing shortcuts.

### Notation and boundaries

Standard guitar tuning only, low to high **E2 A2 D3 G3 B3 E4**. Fret codes always run from string 6 to 1: `x` = mute, `0` = open. Use spaces with multi-digit frets, for example `x 10 9 9 8 10`.

A bare letter means major. Other suffixes are `m`, `7`, `maj7`, `m7`, `sus2`, `sus4`, `7sus4`, `6`, `m6`, `dim`, `aug`, `dim7` and `m7b5`. ASCII and musical accidental signs work. The root is normalized to a canonical spelling, so `C#` is displayed as D♭. Slash basses must be chord tones.

The model covers **600 chord/bass specifications** and **42,368 ranked results across those specifications**, not 42,368 unique physical fingerings. It requires every chord tone, a maximum four-fret window within frets 1–12, up to four estimated fretting groups, and at most one interior mute. It is not a biomechanics model or an exhaustive dictionary of musical practice. Omitted tones, arbitrary pedal basses, capos and alternate tunings are outside its scope.

### Privacy and storage

The application makes no network requests. Your last progression and view preferences are saved in browser storage when available; storage for local files can vary between browsers. **Keep a JSON copy** if the work matters. Import validates up to 16 KiB and replaces the song only after all bars pass. Files contain exact frets, not library indexes. The app still works without storage, and WAV export still works without Web Audio playback.

## Build and verify

Node.js 20+ is needed only for development and the optional single-file build. No install step is required for these commands:

```sh
npm test
npm run portable
# Open dist/chordharbor.html
```

For browser QA, make `playwright-core` available to Node and set `BROWSER_EXE` to an installed Chromium-family browser. The optional suite uses a temporary profile and a browser context in offline mode. It writes screenshots, three PDF sheets, a WAV, a JSON song and a machine-readable report to the output directory.

```sh
node tests/browser.cjs index.html dist/qa-source
node tests/browser.cjs dist/chordharbor.html dist/qa-portable
```

The unit suite checks every generated result, compares four searches to a separate Cartesian-product oracle, compares the optimizer with brute force, checks fret spelling and transposition, and inspects PCM output. The optional browser suite checks 22 layout widths, touch controls, the real Web Audio signal, keyboard changes, file round trips and byte-for-byte WAV agreement with Node. See [the model notes](docs/model.md) for design decisions and contributions.

## Use the engine from Node

```js
const H = require("./src/voicings.js");
console.log(H.recognize("x02010").map(b => b.spec.symbol));
// [ 'Am7', 'C6/A' ]
const bars = H.progression("Cmaj7 Am7 Dm7 G7");
bars[1] = H.recognize("575555")[0];
const route = H.smooth(bars);
console.log(H.cost(bars), H.cost(route)); // 164 95
```

[MIT license](LICENSE). Chord names, diagrams and audio are computed locally from the supplied model; no third-party songbook or recorded sample library is bundled.
