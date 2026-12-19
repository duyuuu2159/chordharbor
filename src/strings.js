// Rendered once per gesture, identically for audition and WAV export.
(function (root, build) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = build(require("./voicings.js"));
  else root.Strings = build(root.Harbor);
})(globalThis, function (H) {
  "use strict";
  const RATE = 24000;
  const SAMPLE_LEN = Math.round(1.7 * RATE);
  const samples = new Map();
  const frequency = midi => 440 * 2 ** ((midi - 69) / 12);
  const barStart = (i, bpm) => Math.round(i * 240 * RATE / bpm);

  // Damped sinusoidal partials. Generate one sample per pitch, not per event.
  // A second-order recurrence avoids a trig call for every audio sample.
  function stringSample(midi) {
    if (samples.has(midi)) return samples.get(midi);
    const data = new Float32Array(SAMPLE_LEN);
    const hz = frequency(midi);
    function partial(f, level, decay) {
      const angle = 2 * Math.PI * f / RATE;
      const r = Math.exp(-decay / RATE);
      const a = 2 * Math.cos(angle) * r, b = r * r;
      let prev = -level * Math.sin(angle) / r, now = 0;
      for (let i = 0; i < Math.min(SAMPLE_LEN, Math.ceil(10 * RATE / decay)); i++) {
        data[i] += now;
        const next = a * now - b * prev;
        prev = now;
        now = next;
      }
    }
    for (let h = 1; h <= 15 && hz * h < RATE * 0.45; h++) {
      const level = 0.34 * Math.sin(0.195 * Math.PI * h) / h ** 1.45;
      partial(hz * h, level, 2.15 + 0.22 * h * h);
    }
    partial(hz * 1.0027, 0.035, 3.1);
    for (let i = 0; i < SAMPLE_LEN; i++) {
      data[i] *= Math.min(1, i / 28, (SAMPLE_LEN - 1 - i) / 610);
    }
    samples.set(midi, data);
    return data;
  }
  function mix(data, midi, start, end, velocity) {
    const sample = stringSample(midi);
    const n = Math.min(sample.length, end - start);
    for (let k = 0; k < n; k++) {
      data[start + k] += sample[k] * velocity * Math.min(1, (n - 1 - k) / 550);
    }
  }
  function voices(bar, only) {
    const list = [];
    bar.shape.frets.forEach((f, i) => {
      if (f >= 0 && (only === undefined || i === only)) list.push(H.TUNING[i] + f);
    });
    return list;
  }
  function preview(bar, only) {
    const list = voices(bar, only);
    const data = new Float32Array(SAMPLE_LEN + Math.max(0, list.length - 1) * 620);
    list.forEach((midi, i) => mix(data, midi, i * 620, data.length, list.length === 1 ? 1.6 : 0.76));
    return limit(data);
  }
  function render({steps, bpm, pattern}) {
    if (!Array.isArray(steps) || !steps.length || steps.length > H.MAX_STEPS ||
        !Number.isInteger(bpm) || bpm < 52 || bpm > 168 || !H.PATTERNS.includes(pattern)) {
      throw new RangeError("Invalid song");
    }
    const data = new Float32Array(barStart(steps.length, bpm));
    steps.forEach((bar, index) => {
      const start = barStart(index, bpm), end = barStart(index + 1, bpm);
      const list = voices(bar);
      const beat = 60 * RATE / bpm;
      if (pattern === "strum") {
        // Two measured downstrokes, then down-up on beats three and four.
        [[0, 0.72], [1, 0.48], [2, 0.58], [2.5, 0.32], [3, 0.51], [3.5, 0.34]]
          .forEach(([time, velocity]) => {
            const chord = time % 1 ? list.slice(-3).reverse() : list;
            chord.forEach((midi, i) => mix(data, midi,
              start + Math.round(time * beat + i * 245), end, velocity));
          });
      } else {
        const last = list.length - 1;
        const order = [0, 1, last - 1, last, 0, last - 1, last, 1];
        order.forEach((which, i) => mix(data, list[which],
          start + Math.round(i * beat / 2), end, i % 4 ? 1 : 1.2));
      }
    });
    return limit(data);
  }
  function limit(data) {
    // Preserve relative dynamics. Peak protection for dense or unusually
    // consonant voicings also guarantees valid signed 16-bit export.
    let peak = 0;
    for (const v of data) peak = Math.max(peak, Math.abs(v));
    if (peak > 0.94) for (let k = 0; k < data.length; k++) data[k] *= 0.94 / peak;
    return data;
  }
  function wav(samples) {
    const bytes = new Uint8Array(44 + samples.length * 2);
    const view = new DataView(bytes.buffer);
    const tag = (offset, name) => {
      for (let k = 0; k < name.length; k++) bytes[offset + k] = name.charCodeAt(k);
    };
    const u16 = (i, val) => view.setUint16(i, val, true);
    const u32 = (i, val) => view.setUint32(i, val, true);
    tag(0, "RIFF"); u32(4, bytes.length - 8); tag(8, "WAVE");
    tag(12, "fmt "); u32(16, 16); u16(20, 1); u16(22, 1);
    u32(24, RATE); u32(28, 2 * RATE); u16(32, 2); u16(34, 16);
    tag(36, "data"); u32(40, bytes.length - 44);
    for (let i = 0; i < samples.length; i++) {
      const x = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(44 + 2 * i, Math.round(x * (x < 0 ? 32768 : 32767)), true);
    }
    return bytes;
  }
  return Object.freeze({ RATE, frequency, barStart, preview, render, wav });
});
