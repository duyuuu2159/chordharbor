"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const H = require("../src/voicings.js");

const noteNames = name => H.parse(name).tones.map(t => t.name);
const describe = sequence => sequence.map(bar => bar.spec.symbol);
function allSpecs() {
  const specs = [];
  for (let i = 0; i < 12; i++) {
    for (const q of H.QUALITIES) {
      for (const tone of H.chord(i, q.id).tones) specs.push(H.chord(i, q.id, tone.pc));
    }
  }
  return specs;
}

test("spells triads, altered fifths, sevenths and suspensions", () => {
  assert.deepEqual(noteNames("Db"), ["Db","F","Ab"]);
  assert.deepEqual(noteNames("F#maj7"), ["F#","A#","C#","E#"]);
  assert.deepEqual(noteNames("Cm7b5"), ["C","Eb","Gb","Bb"]);
  assert.deepEqual(noteNames("E7sus4"), ["E","A","B","D"]);
  assert.deepEqual(noteNames("Gaug"), ["G","B","D#"]);
});
test("full diminished sevenths retain a diatonic double flat", () => {
  assert.deepEqual(noteNames("Cdim7"), ["C","Eb","Gb","Bbb"]);
  assert.equal(H.parse("Cdim7/A").symbol, "Cdim7/Bbb");
  assert.equal(H.parse("F#aug/D").symbol, "F#aug/C##");
});
test("recognizes Unicode accidentals and canonical enharmonic roots", () => {
  assert.equal(H.parse("a♭maj7/c").symbol, "Abmaj7/C");
  assert.equal(H.parse("C♯").symbol, "Db");
  assert.equal(H.parse("G♭m7").symbol, "F#m7");
  assert.equal(H.pretty("Abm7b5/Ebb"), "A♭m7♭5/E♭♭");
});
test("a slash bass must be in the chord; repeated root is normalized", () => {
  assert.throws(() => H.parse("Dm7/G"), {code:"bass"});
  assert.equal(H.parse("Cmaj7/C").symbol, "Cmaj7");
  assert.equal(H.parse("G/B").bass, 11);
});
test("rejects unsupported syntax, invalid chord fields and malformed steps", () => {
  for (const n of [null, "", "X", "C#m9", "C7/", "C//E", "C <b>", "F*".repeat(20)]) {
    assert.throws(() => H.parse(n), {code:"symbol"});
  }
  assert.throws(() => H.chord(12, ""), {code:"root"});
  assert.throws(() => H.chord(0, "unknown"), {code:"quality"});
  assert.throws(() => H.step("C", -1), {code:"shape"});
  assert.throws(() => H.step("C", 0, 1), {code:"shape"});
});
test("progressions understand spaces, commas, bars and newlines", () => {
  assert.deepEqual(describe(H.progression(" C, Dm | G7，C/E\nAm7  ")), ["C","Dm","G7","C/E","Am7"]);
});
test("the progression boundary is 1 to 12 bars", () => {
  assert.equal(H.progression("C ".repeat(12)).length, 12);
  for (const text of ["  ", "||,", "C ".repeat(13), "C".repeat(513)]) {
    assert.throws(() => H.progression(text), {code:"length"});
  }
});
test("all 600 canonical symbols including slash inversions round-trip", () => {
  const specs = allSpecs();
  assert.equal(new Set(specs.map(s => s.symbol)).size, 600);
  for (const spec of specs) assert.deepEqual(H.parse(spec.symbol), spec);
});
test("transposition preserves degree spelling and inversions across octave boundaries", () => {
  assert.equal(H.transpose("G/B", 1).symbol, "Ab/C");
  assert.equal(H.transpose("C/E", -1).symbol, "B/D#");
  assert.throws(() => H.transpose("C", .5), {code:"semitones"});
  for (const spec of allSpecs()) {
    for (let n = -6; n < 6; n++) {
      const next = H.transpose(spec, n);
      assert.equal(next.type, spec.type);
      assert.equal(next.root, (12 + spec.root + n) % 12);
      assert.equal(next.bass, (12 + spec.bass + n) % 12);
      assert.equal(H.transpose(next, -n).symbol, spec.symbol);
    }
  }
});
test("barres may pass beneath higher frets but not open or muted strings", () => {
  assert.equal(H.fingers([1,3,3,2,1,1]), 3);
  assert.equal(H.fingers([-1,2,4,4,4,2]), 2);
  assert.equal(H.fingers([-1,2,0,2,0,2]), 3);
  assert.equal(H.fingers([3,-1,3,3,-1,3]), 3);
  assert.equal(H.fingers([0,0,0,0,0,0]), 0);
});
test("familiar first-position and barre shapes rank first", () => {
  const basics = {
    C:"x 3 2 0 1 0", D:"x x 0 2 3 2", E:"0 2 2 1 0 0",
    F:"1 3 3 2 1 1", G:"3 2 0 0 0 3", A:"x 0 2 2 2 0",
    B:"x 2 4 4 4 2", Am:"x 0 2 2 1 0", Em:"0 2 2 0 0 0",
    Cmaj7:"x 3 2 0 0 0", Dm7:"x x 0 2 1 1"
  };
  for (const [symbol, code] of Object.entries(basics)) assert.equal(H.step(symbol).shape.code, code);
});
test("every generated voicing satisfies pitch, bass, span, mute and finger limits", () => {
  let count = 0;
  for (const spec of allSpecs()) {
    const candidates = H.search(spec);
    assert.ok(candidates.length, spec.symbol);
    assert.equal(new Set(candidates.map(c => c.code)).size, candidates.length);
    let last = -1;
    for (const candidate of candidates) {
      count++;
      const {frets, fingers, position, effort} = candidate;
      assert.ok(effort >= last);
      last = effort;
      assert.equal(frets.length, 6);
      assert.ok(frets.every(f => Number.isInteger(f) && f >= -1 && f <= 12));
      const sounds = frets.flatMap((f, i) => f < 0 ? [] : [[40,45,50,55,59,64][i] + f]);
      assert.equal(Math.min(...sounds) % 12, spec.bass);
      assert.deepEqual(new Set(sounds.map(n => n % 12)), new Set(spec.tones.map(t => t.pc)));
      const hand = frets.filter(f => f > 0);
      assert.ok(Math.max(...hand) - Math.min(...hand) <= 3);
      assert.equal(position, hand.length ? Math.min(...hand) : 1);
      assert.ok(fingers <= 4);
      assert.ok(frets.join("").replace(/^(?:-1)+|(?:-1)+$/g, "").split("-1").length <= 2);
    }
  }
  assert.equal(count, 42368);
});
test("search is complete against an independent Cartesian oracle", () => {
  // No recursive pruning: enumerate the product of per-string choices, then
  // filter by a separate finger count based on contiguous threshold runs.
  for (const symbol of ["Am7","G/B","Dbdim7/Cbb","F#aug/C##"]) {
    const spec = H.parse(symbol);
    const chord = new Set(spec.tones.map(t => t.pc));
    let rows = [[]];
    for (const open of H.TUNING) {
      const possible = [-1];
      for (let fret = 0; fret <= 12; fret++) if (chord.has((open+fret)%12)) possible.push(fret);
      rows = rows.flatMap(row => possible.map(fret => [...row,fret]));
    }
    const oracle = rows.filter(row => {
      const notes = row.map((f, i) => f < 0 ? Infinity : H.TUNING[i] + f).filter(Number.isFinite);
      if (Math.min(...notes) % 12 !== spec.bass || new Set(notes.map(n => n%12)).size !== chord.size) return false;
      if (row.map(f => f < 0 ? "x" : ".").join("").replace(/^x+|x+$/g,"").split("x").length > 2) return false;
      const positive = new Set(row.filter(f => f>0));
      if (Math.max(...positive)-Math.min(...positive)>3) return false;
      let fingers = 0;
      for (const height of positive) {
        const runs = row.map(f => f < height ? "-" : f === height ? "A" : "B").join("").split("-");
        fingers += runs.filter(segment => segment.includes("A")).length;
      }
      return fingers <= 4;
    });
    assert.deepEqual(new Set(H.search(spec).map(item => item.code)), new Set(oracle.map(H.code)));
  }
});
test("cached results are frozen, including their fret arrays", () => {
  const list = H.search("C");
  assert.equal(list, H.search(H.parse("C")));
  assert.throws(() => list[0].frets[1] = 9, TypeError);
  assert.throws(() => list.pop(), TypeError);
  assert.throws(() => H.QUALITIES[0].degrees.reverse(), TypeError);
});
test("recognizes compact and separated fingering notation", () => {
  assert.deepEqual(H.decode("X32010"), [-1,3,2,0,1,0]);
  assert.deepEqual(H.decode("x 10,9 9 8 10"), [-1,10,9,9,8,10]);
  assert.deepEqual(describe(H.recognize("x32010")), ["C"]);
  assert.deepEqual(describe(H.recognize("x 10 9 9 8 10")), ["G6","Em7/G"]);
});
test("recognition keeps exact frets, bass and enharmonic alternatives", () => {
  const result = H.recognize("x02010");
  assert.deepEqual(describe(result), ["Am7","C6/A"]);
  for (const item of result) assert.equal(item.shape.code, "x 0 2 0 1 0");
  assert.deepEqual(H.recognize("xxxxxx"), []);
  assert.deepEqual(H.recognize("000000"), []);
});
test("malformed or ambiguous fret input fails safely", () => {
  for (const text of ["", "x 3 2 1", "x 10 13 0 0 0", "x 01 0 0 0 0", "-120010", null]) {
    assert.throws(() => H.decode(text), {code:"frets"});
  }
});
test("every inversion's first shape can be identified back to its symbol", () => {
  for (const spec of allSpecs()) {
    const bar = H.step(spec);
    assert.ok(describe(H.recognize(bar.shape.code)).includes(spec.symbol));
  }
});
test("travel is symmetric, zero on identity and positive on a change", () => {
  const [a,b] = H.search("Dm7");
  assert.equal(H.travel(a,a), 0);
  assert.equal(H.travel(a,b), H.travel(b,a));
  assert.ok(H.travel(a,b) > 0);
});
test("the demo actually moves from high Am7 to open Am7", () => {
  const initial = H.progression("Cmaj7 Am7 Dm7 G7");
  initial[1] = H.recognize("575555")[0];
  const after = H.smooth(initial);
  assert.equal(H.cost(initial), 164);
  assert.equal(H.cost(after), 95);
  assert.equal(after[1].shape.code, "x 0 2 0 1 0");
  assert.deepEqual(describe(after), describe(initial));
  assert.deepEqual(after, H.smooth(after));
});
test("dynamic programming equals brute force over three inversion layers", () => {
  const start = H.progression("Dbm7/Ab F#maj7/A# Bbm7/Db");
  let best = Infinity;
  for (const a of H.search(start[0].spec)) {
    for (const b of H.search(start[1].spec)) {
      for (const c of H.search(start[2].spec)) {
        best = Math.min(best, a.effort + b.effort + c.effort + H.travel(a,b) + H.travel(b,c));
      }
    }
  }
  assert.equal(H.cost(H.smooth(start)), best);
});
test("locked shapes cannot move and frozen inputs need no mutation", () => {
  const chosen = H.step("Am7", 91, true);
  const bars = Object.freeze([H.step("Dm7", 17), chosen, H.step("G", 5)]);
  const after = H.smooth(bars);
  assert.equal(after[1], chosen);
  assert.ok(H.cost(after) <= H.cost(bars));
  assert.deepEqual(H.smooth([chosen]), [chosen]);
  assert.throws(() => H.smooth([]), {code:"length"});
});
test("unchanged cost preserves the musician's chosen shape, including ties", () => {
  const list = H.ROOTS.flatMap(root => H.QUALITIES.map(q => H.chord(H.ROOTS.indexOf(root),q.id)))
    .find(spec => H.search(spec)[0].effort === H.search(spec)[1].effort);
  assert.ok(list);
  const choice = H.step(list, 1);
  assert.equal(H.smooth([choice])[0], choice);
});
test("a project round-trip stores fret arrays rather than unstable ranking indexes", () => {
  const data = {bpm:72, pattern:"pick", steps:[H.step("C/E",4),H.step("F#aug/C##",0,true)]};
  const json = H.save(data);
  assert.ok(!json.includes('"index"'));
  assert.deepEqual(H.read(json), data);
  assert.equal(H.save(H.read(json)), json);
});
test("content, limits and shape membership are all validated before loading", () => {
  const song = {bpm:88, pattern:"strum", steps:[H.step("C")]};
  const data = JSON.parse(H.save(song));
  for (const variant of [{version:2}, {bpm:51}, {bpm:169}, {bpm:82.5}, {pattern:""}, {steps:[]},
    {steps:Array(13).fill(data.steps[0])}, {steps:[null]}]) {
    assert.throws(() => H.read(JSON.stringify({...data,...variant})));
  }
  for (const variant of [{locked:1}, {symbol:"F"}, {frets:[0,0,0,0,0,0]},
    {frets:[-1,3,2,0,1]}, {frets:[-1,3,2,0,1,"0"]}, {frets:[-2,3,2,0,1,0]}]) {
    assert.throws(() => H.read(JSON.stringify({...data, steps:[{...data.steps[0],...variant}]})));
  }
  for (const text of ["{", "null", " ".repeat(16385)]) assert.throws(() => H.read(text));
});
