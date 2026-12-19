// Pure harmony model. No DOM, storage, time or randomness.
(function (root, build) {
  "use strict";
  const model = build();
  if (typeof module === "object" && module.exports) module.exports = model;
  else root.Harbor = model;
})(globalThis, function () {
  "use strict";
  const TUNING = Object.freeze([40, 45, 50, 55, 59, 64]); // low E first
  const ROOTS = Object.freeze(["C","Db","D","Eb","E","F","F#","G","Ab","A","Bb","B"]);
  const NATURAL = [0, 2, 4, 5, 7, 9, 11];
  const LETTERS = "CDEFGAB";
  const QUALITIES = Object.freeze([
    ["",     "Major",        "大三",    "1 3 5"],
    ["m",    "Minor",        "小三",    "1 b3 5"],
    ["7",    "Dominant 7",   "属七",    "1 3 5 b7"],
    ["maj7", "Major 7",      "大七",    "1 3 5 7"],
    ["m7",   "Minor 7",      "小七",    "1 b3 5 b7"],
    ["sus2", "Suspended 2",  "挂二",    "1 2 5"],
    ["sus4", "Suspended 4",  "挂四",    "1 4 5"],
    ["7sus4","Dominant sus4","属七挂四","1 4 5 b7"],
    ["6",    "Major 6",      "大六",    "1 3 5 6"],
    ["m6",   "Minor 6",      "小六",    "1 b3 5 6"],
    ["dim",  "Diminished",   "减三",    "1 b3 b5"],
    ["aug",  "Augmented",    "增三",    "1 3 #5"],
    ["dim7", "Diminished 7", "减七",    "1 b3 b5 bb7"],
    ["m7b5", "Half dim. 7",  "半减七",  "1 b3 b5 b7"]
  ].map(([id, en, zh, degrees]) => Object.freeze({
    id, en, zh, degrees: Object.freeze(degrees.split(" "))
  })));
  const MAX_STEPS = 12;
  const PATTERNS = Object.freeze(["strum", "pick"]);
  const TYPES = new Map(QUALITIES.map(t => [t.id, t]));
  const mod = n => ((n % 12) + 12) % 12;
  const pretty = name => name.replace(/b/g, "♭").replace(/#/g, "♯");
  function invalid(code, item = "") {
    const error = new RangeError(item ? code + ": " + item : code);
    error.code = code;
    error.item = item;
    throw error;
  }
  function pitch(name) {
    const natural = NATURAL[LETTERS.indexOf(name[0].toUpperCase())];
    return mod(natural + (name.includes("#") ? name.length - 1 : -(name.length - 1)));
  }
  // Canonical roots, diatonically spelled chord members (e.g. Cdim7 = C Eb Gb Bbb).
  function chord(root, type, bass = root) {
    if (!Number.isInteger(root) || !ROOTS[root]) invalid("root");
    const quality = TYPES.get(type);
    if (!quality) invalid("quality");
    const letter = LETTERS.indexOf(ROOTS[root][0]);
    const tones = quality.degrees.map(degree => {
      const d = Number(degree.at(-1)) - 1;
      const accidental = degree.startsWith("#") ? 1 : -(degree.length - 1);
      const pc = mod(root + NATURAL[d] + accidental);
      const l = (letter + d) % LETTERS.length;
      const dist = mod(pc - NATURAL[l] + 6) - 6;
      const name = LETTERS[l] + (dist > 0 ? "#" : "b").repeat(Math.abs(dist));
      return Object.freeze({ pc, name, degree });
    });
    const low = tones.find(t => t.pc === bass);
    if (!low) invalid("bass");
    const symbol = ROOTS[root] + type + (root === bass ? "" : "/" + low.name);
    return Object.freeze({ symbol, root, type, bass, tones: Object.freeze(tones) });
  }
  function parse(symbol) {
    if (typeof symbol !== "string" || symbol.length > 24) invalid("symbol");
    const clean = symbol.trim().replace(/♯/g, "#").replace(/♭/g, "b");
    const parts = /^([A-Ga-g](?:#|b)?)([a-z0-9]*)(?:\/([A-Ga-g](?:##?|bb?)?))?$/.exec(clean);
    if (!parts || !TYPES.has(parts[2])) invalid("symbol", clean);
    try {
      return chord(pitch(parts[1]), parts[2], parts[3] ? pitch(parts[3]) : undefined);
    } catch {
      invalid("bass", clean);
    }
  }
  function transpose(spec, semitones) {
    if (typeof spec === "string") spec = parse(spec);
    else spec = chord(spec.root, spec.type, spec.bass);
    if (!Number.isSafeInteger(semitones)) invalid("semitones");
    const by = mod(semitones);
    return chord(mod(spec.root + by), spec.type, mod(spec.bass + by));
  }
  function code(frets) {
    return frets.map(f => f < 0 ? "x" : f).join(" ");
  }

  // One finger may barre equal frets only over strings fretted at least that
  // high. Open, muted and lower-fretted strings split that run into two groups.
  function fingers(frets) {
    const used = new Set();
    let count = 0;
    for (const fret of frets) {
      for (const held of used) if (held > fret) used.delete(held);
      if (fret > 0 && !used.has(fret)) {
        count++;
        used.add(fret);
      }
    }
    return count;
  }
  function assess(frets) {
    const hand = frets.filter(f => f > 0);
    const position = hand.length ? Math.min(...hand) : 1;
    const span = hand.length ? Math.max(...hand) - position : 0;
    const count = fingers(frets);
    if (count > 4 || span > 3) return null;
    const first = frets.findIndex(f => f >= 0);
    const last = frets.findLastIndex(f => f >= 0);
    const total = frets.filter(f => f >= 0).length;
    const skipped = last - first + 1 - total;
    if (skipped > 1) return null;
    const barre = hand.length - count;
    let clashes = 0;
    let previous = -Infinity;
    for (let i = 0; i < 6; i++) {
      if (frets[i] < 0) continue;
      const midi = TUNING[i] + frets[i];
      if (midi <= previous) clashes++;
      previous = midi;
    }
    const gap = frets.slice(frets.indexOf(position), frets.lastIndexOf(position))
      .some(f => f <= 0);
    // Prefer low, compact voicings and contiguous strums. A shape's position
    // influences both this local cost and the cost to arrive at the next bar.
    const effort = count * 3 + span * 2 + position - 1 + 2 * barre
      + 4 * (6 - total) + 10 * skipped + 2 * (5 - last)
      + 6 * clashes + 6 * Number(gap) + (span === 3 ? 4 : 0);
    return Object.freeze({
      frets: Object.freeze(frets.slice()), code: code(frets), position, span, fingers: count, effort
    });
  }
  const cache = new Map();
  function search(spec) {
    if (typeof spec === "string") spec = parse(spec);
    else spec = chord(spec.root, spec.type, spec.bass);
    if (cache.has(spec.symbol)) return cache.get(spec.symbol);
    const pitches = spec.tones.map(t => t.pc);
    const full = (1 << pitches.length) - 1;
    const options = TUNING.map(open => {
      const list = [{fret: -1, bit: 0, midi: Infinity}];
      for (let fret = 0; fret <= 12; fret++) {
        const midi = open + fret;
        const idx = pitches.indexOf(midi % 12);
        if (idx >= 0) list.push({fret, bit: 1 << idx, midi});
      }
      return list;
    });
    const result = [];
    const frets = [];
    function visit(string, mask, remaining, lo, hi, lowest) {
      if (remaining > 6 - string) return;
      if (string === 6) {
        if (mask !== full || lowest % 12 !== spec.bass) return;
        const candidate = assess(frets);
        if (candidate) result.push(candidate);
        return;
      }
      for (const {fret, bit, midi} of options[string]) {
        const min = fret > 0 ? Math.min(lo, fret) : lo;
        const max = Math.max(hi, fret);
        if (max - min > 3) continue;
        frets[string] = fret;
        visit(string + 1, mask | bit, remaining - (bit && !(mask & bit) ? 1 : 0),
              min, max, Math.min(lowest, midi));
      }
    }
    visit(0, 0, pitches.length, Infinity, 0, Infinity);
    result.sort((a, b) => a.effort - b.effort || a.position - b.position ||
      (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
    cache.set(spec.symbol, Object.freeze(result));
    return result;
  }
  function step(spec, index = 0, locked = false) {
    if (typeof spec === "string") spec = parse(spec);
    else spec = chord(spec.root, spec.type, spec.bass);
    const all = search(spec);
    if (!all.length) invalid("empty", spec.symbol);
    if (!Number.isInteger(index) || !all[index] || typeof locked !== "boolean") invalid("shape");
    return Object.freeze({spec, index, shape: all[index], locked});
  }
  function progression(text) {
    if (typeof text !== "string" || text.length > 512) invalid("length");
    const words = text.split(/[\s,，|]+/).filter(Boolean);
    if (!words.length || words.length > MAX_STEPS) invalid("length");
    return words.map(word => step(word));
  }
  // Six tokens in physical string order, or compact single-digit tablature.
  // Multi-digit frets require separators so "101010" is never ambiguous.
  function decode(text) {
    if (typeof text !== "string" || text.length > 64) invalid("frets");
    const clean = text.toLowerCase().trim();
    const parts = /^[x0-9]{6}$/.test(clean) ? [...clean] : clean.split(/[\s,，]+/);
    if (parts.length !== 6 || parts.some(f => !/^(?:x|[0-9]|1[0-2])$/.test(f))) invalid("frets");
    return parts.map(f => f === "x" ? -1 : Number(f));
  }
  function recognize(text) {
    const frets = decode(text);
    const midi = frets.flatMap((f, i) => f < 0 ? [] : [TUNING[i] + f]);
    const notes = new Set(midi.map(n => n % 12));
    if (notes.size < 3 || notes.size > 4) return [];
    const bass = Math.min(...midi) % 12;
    const results = [];
    for (const root of [bass, ...[...notes].filter(n => n !== bass)]) {
      for (const { id, degrees } of QUALITIES) {
        if (notes.size !== degrees.length) continue;
        const spec = chord(root, id);
        if (!spec.tones.every(t => notes.has(t.pc))) continue;
        const match = chord(root, id, bass);
        const idx = search(match).findIndex(s => s.code === code(frets));
        if (idx >= 0) results.push(step(match, idx));
      }
    }
    return results;
  }
  function travel(a, b) {
    let cost = 6 * Math.abs(a.position - b.position);
    for (let s = 0; s < 6; s++) {
      const x = a.frets[s], y = b.frets[s];
      if (x === y) continue;
      cost += x < 0 || y < 0 ? 4 : x === 0 || y === 0 ? 3 : Math.abs(x - y);
    }
    return cost;
  }
  function cost(steps) {
    return steps.reduce((total, bar, i) => total + bar.shape.effort +
      (i ? travel(steps[i-1].shape, bar.shape) : 0), 0);
  }
  // Shortest path through all allowed shapes. A tie never replaces the
  // musician's original sequence. The last bar does not wrap to the first.
  function smooth(steps) {
    if (!steps.length || steps.length > MAX_STEPS) invalid("length");
    const layers = steps.map(bar => bar.locked ? [bar.shape] : search(bar.spec));
    const back = [null];
    let sums = layers[0].map(shape => shape.effort);
    for (let i = 1; i < layers.length; i++) {
      back[i] = [];
      const next = layers[i].map((shape, k) => {
        let best = Infinity;
        for (let j = 0; j < sums.length; j++) {
          const n = sums[j] + travel(layers[i-1][j], shape);
          if (n < best) {
            best = n;
            back[i][k] = j;
          }
        }
        return best + shape.effort;
      });
      sums = next;
    }
    const min = Math.min(...sums);
    if (min >= cost(steps)) return steps.slice();
    let k = sums.indexOf(min);
    const result = steps.slice();
    for (let i = steps.length - 1; i >= 0; i--) {
      if (!steps[i].locked) result[i] = step(steps[i].spec, k);
      if (i > 0) k = back[i][k];
    }
    return result;
  }
  function save({steps, bpm, pattern}) {
    return JSON.stringify({ version: 1, bpm, pattern, steps: steps.map(bar => ({
      symbol: bar.spec.symbol, frets: bar.shape.frets, locked: bar.locked
    })) }, null, 2);
  }
  function read(text) {
    if (typeof text !== "string" || text.length > 16384) invalid("file");
    let value;
    try { value = JSON.parse(text); } catch { invalid("file"); }
    if (value?.version !== 1 || !Number.isInteger(value.bpm) || value.bpm < 52 || value.bpm > 168
        || !PATTERNS.includes(value.pattern) || !Array.isArray(value.steps)
        || !value.steps.length || value.steps.length > MAX_STEPS) invalid("file");
    const steps = value.steps.map(item => {
      if (typeof item?.symbol !== "string" || typeof item.locked !== "boolean"
          || !Array.isArray(item.frets) || item.frets.length !== 6
          || !item.frets.every(n => Number.isInteger(n) && n >= -1 && n <= 12)) invalid("file");
      const spec = parse(item.symbol);
      const i = search(spec).findIndex(shape => shape.code === code(item.frets));
      return step(spec, i, item.locked);
    });
    return {steps, bpm:value.bpm, pattern:value.pattern};
  }
  return Object.freeze({
    TUNING, ROOTS, QUALITIES, MAX_STEPS, PATTERNS, chord, parse, transpose, pretty, code, fingers,
    search, step, progression, decode, recognize, travel, cost, smooth, save, read
  });
});
