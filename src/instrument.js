// Code-native diagrams. All labels come from the validated finite note model;
// no file contents or unparsed chord names are interpolated into SVG markup.
(function (root, build) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = build(require("./voicings.js"));
  else root.Instrument = build(root.Harbor);
})(globalThis, function (H) {
  "use strict";
  const LOW = ["E", "A", "D", "G", "B", "E"];
  const toneAt = (bar, i, fret) => bar.spec.tones.find(t => t.pc === (H.TUNING[i] + fret) % 12);
  function candidate(bar, i, fret) {
    const all = H.search(bar.spec);
    let best = -1, cost = Infinity;
    for (let j = 0; j < all.length; j++) {
      const shape = all[j];
      if (shape.frets[i] !== fret) continue;
      const current = H.travel(bar.shape, shape) + shape.effort;
      if (current < cost) {
        best = j;
        cost = current;
      }
    }
    return best;
  }
  function diagram(bar, left = false) {
    const { frets, position } = bar.shape;
    const from = Math.max(...frets) <= 4 ? 1 : position;
    const x = i => 25 + 20 * (left ? 5 - i : i);
    const path = [];
    for (let j = 0; j <= 4; j++) path.push(`M25 ${28 + j * 20}h100`);
    for (let i = 0; i < 6; i++) path.push(`M${x(i)} 28v80`);
    let inner = `<path d="${path.join("")}" stroke="#658179" fill="none" stroke-width="1.15"/>`;
    if (from === 1) {
      inner += '<path d="M24.5 28h101" stroke="#18392f" stroke-width="4"/>';
    } else {
      inner += `<text x="${left ? 140 : 10}" y="43" font-size="13" font-weight="600" fill="#304e45">${from}</text>`;
    }
    frets.forEach((f, i) => {
      const cx = x(i), cy = f > 0 ? 38 + 20 * (f - from) : 13;
      if (f < 0) {
        inner += `<path d="M${cx-4} 9l8 8m-8 0l8 -8" stroke="#526c64" stroke-width="1.8" stroke-linecap="round"/>`;
      } else {
        const root = toneAt(bar, i, f).pc === bar.spec.root;
        const color = root ? "#bb4829" : "#113b32";
        inner += `<circle cx="${cx}" cy="${cy}" r="${f === 0 ? 5 : 7.3}" stroke="${color}" stroke-width="1.8" fill="${f === 0 ? "none" : color}"/>`;
        if (root) inner += `<circle cx="${cx}" cy="${cy}" r="2.4" fill="${f === 0 ? color : "#fffdf8"}"/>`;
      }
    });
    return `<svg aria-hidden="true" class="diagram" viewBox="0 0 150 116" text-anchor="middle">${inner}</svg>`;
  }
  function windowFor(frets, narrow) {
    if (!narrow) return { first: 1, count: 12 };
    const max = Math.max(...frets);
    const first = Math.min(7, Math.max(1, max - 4));
    return { first, count: 6 };
  }
  function fretboard(bar, {left = false, degree = false, narrow = false, zh = false} = {}) {
    const { frets } = bar.shape;
    const { first, count } = windowFor(frets, narrow);
    const pitchWidth = narrow ? 49 : 60;
    const width = 98 + count * pitchWidth;
    const x = n => left ? width - n : n;
    const mid = f => f ? x(84 + (f - first + 0.5) * pitchWidth) : x(51);
    const start = left ? width - 84 - count * pitchWidth : 84;
    const size = count * pitchWidth;
    const name = H.pretty(bar.spec.symbol);
    const boardName = zh ? name + " 横向指板，高音弦在上" : name + " fretboard, high E on top";
    let inner = `<rect x="${start}" y="30" width="${size}" height="200" fill="#0a2c25" rx="3"/>`;
    for (let j = 0; j <= count; j++) {
      const nut = first === 1 && !j;
      const xx = x(84 + j * pitchWidth);
      inner += `<path d="M${xx} 30v200" stroke="${nut ? "#ded9bf" : "#638178"}" stroke-width="${nut ? 6 : 2}"/>`;
      if (j === count) continue;
      const fret = j + first;
      inner += `<text x="${mid(fret)}" y="15" fill="#b1c8bb" font-size="15">${fret}</text>`;
      if ([3, 5, 7, 9, 12].includes(fret)) {
        for (const cy of fret === 12 ? [96, 164] : [130]) {
          inner += `<circle cx="${mid(fret)}" cy="${cy}" r="5" fill="#48675c"/>`;
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const y = 215 - 34 * i;
      inner += `<text x="${x(12)}" y="${y+5}" fill="#aec7ba" font-size="16">${LOW[i]}</text>
        <path d="M${start} ${y}h${size}" stroke="#c2cbbd" stroke-opacity="0.85" stroke-width="${(2.65-0.31*i).toFixed(2)}"/>`;
    }
    // Ghost targets are possible shapes, not all notes of a scale. Every dot
    // resolves to a complete fingering with the requested bass, never a jump
    // into an invalid or incomplete intermediate chord.
    for (let i = 5; i >= 0; i--) {
      const y = 215 - 34 * i;
      const positions = [0, ...Array.from({length:count}, (_, j) => first + j)];
      for (const f of positions) {
        const cx = mid(f);
        if (f === 0 && frets[i] === -1) {
          inner += `<path d="M${cx-5} ${y-5}l10 10m-10 0l10 -10" stroke-width="2.5" stroke-linecap="round" stroke="#c1d2c4"/>`;
          continue;
        }
        const tone = toneAt(bar, i, f);
        if (!tone) continue;
        const actual = frets[i] === f;
        const which = actual ? bar.index : candidate(bar, i, f);
        if (which < 0) continue;
        const root = tone.pc === bar.spec.root;
        const label = H.pretty(degree ? tone.degree : tone.name);
        const action = actual ? (zh ? "试听" : "Play") : (zh ? "切换至" : "Choose");
        const hint = zh ? `${action} ${6-i} 弦 ${f} 品，${H.pretty(tone.name)}` :
          `${action} string ${6-i}, fret ${f}, ${H.pretty(tone.name)}`;
        const color = root ? "#ff9169" : "#f4f0dc";
        const font = label.length > 2 ? 12 : label.length > 1 ? 14 : 16;
        inner += `<g class="target ${actual ? "chosen" : "alternate"}" tabindex="0" role="button"
            aria-label="${hint}" data-string="${i}" data-index="${which}" data-fret="${f}" transform="translate(${cx} ${y})">
          <title>${hint}</title>
          <rect x="-20" y="-17" width="40" height="34" fill="transparent"/>
          <circle class="hint" r="4" fill="#0a2c25" stroke="${root ? "#e49778" : "#9cb9a9"}" stroke-width="1.6"/>
          <g class="marker"><circle r="15" fill="${color}"/>
          <text y="5" font-size="${font}" font-weight="700" fill="#0b3029">${label}</text></g>
        </g>`;
      }
    }
    return `<svg role="group" aria-label="${boardName}" viewBox="0 0 ${width} 245" text-anchor="middle">${inner}</svg>`;
  }
  return Object.freeze({toneAt, candidate, diagram, windowFor, fretboard});
});
