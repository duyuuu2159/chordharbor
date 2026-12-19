"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const H = require("../src/voicings.js");
const S = require("../src/strings.js");
const track = (pattern = "strum", bpm = 88) => ({
  pattern, bpm, steps:H.progression("Cmaj7 Am7 Dm7 G7")
});
const rms = array => Math.sqrt(array.reduce((sum, v) => sum + v * v, 0) / array.length);

test("equal temperament is referenced to concert A", () => {
  assert.equal(S.frequency(69), 440);
  assert.equal(S.frequency(45), 110);
  assert.ok(Math.abs(S.frequency(40) - 82.4069) < 0.0001);
});
test("a plucked open A has the correct fundamental and rings down", () => {
  const samples = S.preview(H.step("Am"), 1);
  function energy(hz) {
    let sine = 0, cos = 0;
    for (let i = 0; i < S.RATE; i++) {
      const phase = i / S.RATE * Math.PI * 2 * hz;
      sine += samples[i] * Math.sin(phase);
      cos += samples[i] * Math.cos(phase);
    }
    return Math.hypot(sine, cos);
  }
  assert.ok(energy(110) > 10 * Math.max(energy(104), energy(116)));
  assert.ok(rms(samples.subarray(0, 4000)) > 10 * rms(samples.subarray(-4000)));
  assert.equal(samples[0], 0);
  assert.equal(samples.at(-1), 0);
});
test("dense chord auditions leave headroom just like the exported mix", () => {
  for (const symbol of ["Fsus4","E","Am7","Cmaj7/E","F#aug/C##"]) {
    const data = S.preview(H.step(symbol));
    assert.ok(data.every(n => Number.isFinite(n) && Math.abs(n) <= 0.941));
  }
});
test("muted strings never synthesize an accidental pitch", () => {
  const c = H.step("C");
  assert.equal(rms(S.preview(c, 0)), 0);
  assert.ok(rms(S.preview(c, 1)) > 0.01);
});
test("each output is four beats per measure, with no accumulating sample drift", () => {
  for (const tempo of [52, 87, 123, 168]) {
    const data = S.render(track("pick", tempo));
    assert.equal(data.length, Math.round(4 * 240 * S.RATE / tempo));
    for (let i = 0; i < 4; i++) {
      const boundary = S.barStart(i, tempo);
      assert.equal(data[boundary], 0);
      if (i) assert.equal(data[boundary-1], 0);
      assert.ok(rms(data.subarray(boundary, boundary + 1000)) > 0.01);
    }
  }
});
test("strum and picking are distinct and reproducible", () => {
  const strum = S.render(track());
  const pick = S.render(track("pick"));
  assert.notDeepEqual(strum, pick);
  assert.deepEqual(strum, S.render(track()));
  assert.ok(rms(strum) > 0.01 && rms(pick) > 0.01);
});
test("longest allowed song has finite peak-limited samples", () => {
  const data = S.render({pattern:"strum",bpm:52,steps:Array(12).fill(H.step("E"))});
  assert.equal(data.length, 1329231);
  assert.ok(data.every(n => Number.isFinite(n) && Math.abs(n) <= 0.941));
  assert.ok(data.length * 2 < 3e6);
});
test("invalid audio parameters never allocate an unbounded buffer", () => {
  for (const bad of [{bpm:0}, {bpm:100.5}, {bpm:169}, {steps:[]},
    {steps:Array(13).fill(H.step("C"))}, {pattern:"other"}]) {
    assert.throws(() => S.render({...track(), ...bad}), RangeError);
  }
});
test("WAV header encodes mono signed PCM16 at 24 kHz", () => {
  const audio = S.render(track("pick"));
  const bytes = Buffer.from(S.wav(audio));
  assert.equal(bytes.length, 44 + 2*audio.length);
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
  assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
  assert.equal(bytes.toString("ascii", 8, 16), "WAVEfmt ");
  assert.equal(bytes.readUInt32LE(16), 16);
  assert.equal(bytes.readUInt16LE(20), 1);
  assert.equal(bytes.readUInt16LE(22), 1);
  assert.equal(bytes.readUInt32LE(24), S.RATE);
  assert.equal(bytes.readUInt32LE(28), 2*S.RATE);
  assert.equal(bytes.readUInt16LE(32), 2);
  assert.equal(bytes.readUInt16LE(34), 16);
  assert.equal(bytes.toString("ascii", 36, 40), "data");
  assert.equal(bytes.readUInt32LE(40), bytes.length - 44);
  for (let i = 0; i < audio.length; i += 241) {
    assert.ok(Math.abs(bytes.readInt16LE(44+2*i)/32768 - audio[i]) < 0.00005);
  }
});
test("WAV quantization saturates instead of wrapping", () => {
  const input = [-2,-1,-0.5,0,0.5,1,2];
  const bytes = Buffer.from(S.wav(input));
  assert.deepEqual(input.map((_,i) => bytes.readInt16LE(44 + i*2)),
    [-32768,-32768,-16384,0,16384,32767,32767]);
});
