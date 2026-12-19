"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const H = require("../src/voicings.js");
const D = require("../src/instrument.js");

test("every fretted note remains on the narrow six-fret board", () => {
  for (let r = 0; r < 12; r++) {
    for (const q of H.QUALITIES) {
      for (const t of H.chord(r, q.id).tones) {
        for (const {frets} of H.search(H.chord(r, q.id, t.pc))) {
          const {first, count} = D.windowFor(frets, true);
          assert.equal(count, 6);
          assert.ok(first >= 1 && first <= 7);
          assert.ok(frets.every(f => f <= 0 || (f >= first && f < first + count)));
        }
      }
    }
  }
});
test("wide view keeps all twelve frets", () => {
  assert.deepEqual(D.windowFor([12,12,9,9,9,12], false), {first:1,count:12});
});
test("ghost targets select a minimum-cost shape containing the requested fret", () => {
  const bar = H.step("Dm7");
  const list = H.search(bar.spec);
  for (let s = 0; s < 6; s++) {
    for (let f = 0; f <= 12; f++) {
      const index = D.candidate(bar, s, f);
      const valid = list.filter(shape => shape.frets[s] === f);
      if (!valid.length) assert.equal(index, -1);
      else {
        assert.equal(list[index].frets[s], f);
        const cost = shape => H.travel(bar.shape, shape) + shape.effort;
        assert.equal(cost(list[index]), Math.min(...valid.map(cost)));
      }
    }
  }
});
test("rendered targets are keyboard operable and resolve to sounding strings", () => {
  const bar = H.step("F#aug/C##");
  const svg = D.fretboard(bar);
  const fields = [...svg.matchAll(/data-string="(\d)" data-index="(\d+)" data-fret="(\d+)"/g)];
  assert.ok(fields.length);
  assert.equal(fields.length, svg.match(/tabindex="0" role="button"/g).length);
  assert.equal(svg.match(/target chosen/g).length, bar.shape.frets.filter(n => n >= 0).length);
  for (const [,string,index,fret] of fields) {
    assert.equal(H.search(bar.spec)[+index].frets[+string], +fret);
  }
});
test("mirroring the diagram moves notes without reversing their meanings", () => {
  const bar = H.step("Cmaj7");
  const a = D.diagram(bar), b = D.diagram(bar, true);
  assert.match(a, /cx="45" cy="78"/);
  assert.match(b, /cx="105" cy="78"/);
  assert.match(D.fretboard(bar), /translate\(234 181\)/);
  assert.match(D.fretboard(bar, {left:true}), /translate\(584 181\)/);
  assert.equal(bar.shape.code, "x 3 2 0 0 0");
});
test("degree labels change the text without changing candidate mapping", () => {
  const bar = H.step("Am7");
  const normal = D.fretboard(bar);
  const degree = D.fretboard(bar, {degree:true, zh:true});
  assert.match(degree, /♭3/);
  assert.match(degree, /横向指板/);
  assert.deepEqual(normal.match(/data-index="\d+"/g), degree.match(/data-index="\d+"/g));
});
test("a diagram above fret four prints the start number", () => {
  const bar = H.recognize("575555")[0];
  assert.match(D.diagram(bar), />5<\/text>/);
  assert.doesNotMatch(D.diagram(H.step("C")), /<text/);
});
