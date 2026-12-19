# ChordHarbor model and extension notes

## Invariants

- A specification is a canonical root pitch class (C = 0), a quality ID and a chord-tone bass. Spelling uses diatonic distance, not just a table of pitch classes. For example `Cdim7` is C–E♭–G♭–B♭♭ and `F#aug/D` normalizes to `F#aug/C##`. Root spellings are canonicalized; inversions do not change the quality.
- Strings are always stored low to high, in MIDI pitches `[40,45,50,55,59,64]`. A shape is six integers: −1 for a mute, 0 for open, 1 through 12 for a pressed fret. Mirroring is a drawing transform, never an array reversal.
- A bar is a specification, one ranked shape from its search, and a lock flag. Cached specifications, shapes and fret arrays are immutable. A replacement song is validated in full before any UI change. Undo stores up to 64 in-memory snapshots; browser persistence stores only the latest song and preferences.

## Enumeration and recognition

For each string, enumerate mute and every fret whose pitch class belongs to the chord. Walk the Cartesian product depth-first, pruning a branch if it already spans more than four frets or cannot cover every missing pitch class with its remaining strings. A pitch-class bit mask enforces completeness. Check the actual minimum MIDI pitch for the bass: a higher-numbered fret on a low string may sound above its neighbor.

Limit interior skipped strings to one. Equal-fret notes can share a finger when everything between them is fretted at that height or higher. Open, muted, and lower notes interrupt that possible barre. Count these groups and reject results requiring more than four. This is a practical filter, not a promise of reachability or a finger-number assignment. Open strings do not constrain the fret window.

For reverse lookup, collect pitch classes and the sounding bass from the supplied physical shape. Compare every possible root and quality with that pitch-class set, then confirm the exact six-fret code in the appropriate forward search. Bass-rooted matches appear first. Equivalent labels remain distinguishable: `x02010` yields `Am7` and `C6/A`.

## Cost and optimization

Let `p` be the lowest positive fret (1 if none), `s` the highest minus lowest positive fret (0 if none), `f` the estimated finger count, `h` the number of pressed strings, `n` the number of ringing strings, `k` the number of interior mutes and `u` the number of trailing high-string mutes. Let `c` count nonascending pitches between successive ringing strings. Let `g` be 1 if a muted or open string splits two notes on fret `p`, otherwise 0.

```text
effort = 3f + 2s + (p − 1) + 2(h − f) + 4(6 − n)
       + 10k + 2u + 6c + 6g + 4[s = 3]
```

Each transition adds six times the absolute change in `p` and a sum over strings:

| String change | Cost |
| --- | ---: |
| Same fret, both open or both muted | 0 |
| Into or out of mute | 4 |
| Open ↔ fretted | 3 |
| Two different positive frets | Absolute difference |

The score of a song is all local efforts plus all adjacent transitions. There is no wrap from the last bar to the first. Define one layer of shapes per bar, restricted to a singleton for a locked bar. Dynamic programming computes:

```text
D[0,b] = effort(b)
D[i,b] = effort(b) + min_a { D[i−1,a] + travel(a,b) }
```

Backtrack the minimum endpoint. If it ties the current total, preserve the original sequence entirely; otherwise search order breaks ties. Runtime is proportional to the sum of products of adjacent layer sizes, with a backpointer per candidate. No shortlist or beam search is used. This is an exact minimum **under this scoring function**, not a universal measure of physical difficulty.

A small ring on the fretboard is more local: it minimizes `effort(new) + travel(selected,new)` over shapes containing the clicked note on that exact string. It never silently changes inversion.

## Audio and interchange

The synthesizer builds each pitch from damped sinusoidal partials and a weak detuned fundamental. Equal temperament uses A4 = 440 Hz. Downstrokes, upper-string upstrokes or eight picked pulses are placed in each four-beat bar. Notes fade to zero at the barline; no ringing crosses into the next chord. The sample index for bar `i` is `round(i × 240 × 24000 / bpm)`. Absolute rounding avoids accumulating timing drift. Peak protection leaves headroom at 0.94 full scale.

The browser schedules one mono buffer for a play gesture; the display follows the audio context's clock, not a timer for each note. A superseded resume request cannot start a stale performance. Export uses the same rendered floating-point buffer format and quantizes to little-endian signed 16-bit PCM. Synthetic plucks are intended for practice, not a sampled acoustic instrument.

A version 1 save file has this shape:

```json
{
  "version": 1,
  "bpm": 88,
  "pattern": "strum",
  "steps": [
    { "symbol": "Cmaj7", "frets": [-1, 3, 2, 0, 0, 0], "locked": false }
  ]
}
```

- Integer tempo 52–168, pattern `strum` or `pick`, 1–12 steps. The importer requires a Boolean lock and an exact allowed voicing for each symbol.
- Extra JSON properties are ignored. Unknown versions, malformed tuples, unavailable voicings and invalid slash basses fail atomically.
- Ranking changes do not change a saved fingering. If a future model removes previously accepted shapes, add a migration or raise the file version before release.

## Contributing

Run `npm test` and `npm run portable` in a source checkout. Browser-visible changes also need the optional browser suite in the README. Keep the app self-contained on `file:` URLs. No network assets, analytics or service workers.

- New quality: update `src/voicings.js` and the notation docs. Test every spelling and inversion; explain any intentional changes to the enumeration totals.
- Scoring change: compare the optimum with an independent enumeration on a manageable fixture. Check that pinned bars and ties remain stable.
- Audio change: verify actual onset, pitch, peak, end fades, byte length and exported header, not just nonzero file size.
- UI change: check both languages, mirrored layouts, compact viewports, the twelve-bar print sheet, blocked storage and the audio-disabled fallback.
- Avoid committing personal browser state, machine-specific paths, generated package archives or node_modules. Fixtures should be small, original and reproducible.
