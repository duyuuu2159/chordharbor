/* Optional offline integration suite. See README for Playwright setup. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright-core");
const H = require("../src/voicings.js");
const Audio = require("../src/strings.js");
const input = path.resolve(process.argv[2] || "dist/chordharbor.html");
const out = path.resolve(process.argv[3] || "dist/browser");
const url = pathToFileURL(input).href;
fs.mkdirSync(out, {recursive:true});
assert.ok(fs.existsSync(input), "Build the portable file first, or supply an HTML path.");
const pth = name => path.join(out, name);
const widths = [320,360,375,390,420,430,600,660,661,700,750,768,900,901,970,1010,1011,1100,1190,1191,1280,1440];
const desktop = {width:1440,height:900};
const phone = {width:390,height:844};

async function layout(page, suite) {
  const issues = [];
  for (const width of widths) {
    await page.setViewportSize({width, height:width < 670 ? 844 : 900});
    const failed = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      const bad = [];
      const all = document.querySelectorAll("body *");
      for (const el of all) {
        if (!(el instanceof HTMLElement) || !el.clientWidth) continue;
        if (el.scrollWidth > el.clientWidth + 1) bad.push([el.id || el.className || el.tagName, el.scrollWidth, el.clientWidth]);
      }
      if (document.documentElement.scrollWidth > innerWidth) bad.push(["page"]);
      const board = document.querySelector("#board svg");
      if (!board || board.clientWidth < 260 || board.clientHeight < 155) bad.push(["board"]);
      const card = document.querySelector("#cards .diagram");
      if (!card || card.getBoundingClientRect().height < 75) bad.push(["diagram"]);
      const read = id => document.getElementById(id).getBoundingClientRect();
      if (read("pin").right > read("board").right + 1 && innerWidth <= 1010) bad.push(["pin"]);
      return bad;
    });
    if (failed.length) issues.push([width, failed]);
  }
  await page.setViewportSize(desktop);
  assert.deepEqual(issues, [], suite + " layout: " + JSON.stringify(issues));
}
function observeAudio() {
  const base = AudioContext.prototype.createBufferSource;
  window.voices = [];
  AudioContext.prototype.createBufferSource = function () {
    const node = base.call(this);
    const analyser = this.createAnalyser();
    const silent = this.createGain();
    silent.gain.value = 0;
    node.connect(analyser);
    analyser.connect(silent);
    silent.connect(this.destination);
    const probe = {peak:0, ended:false};
    window.voices.push(probe);
    const data = new Float32Array(analyser.fftSize);
    function measure() {
      analyser.getFloatTimeDomainData(data);
      for (const v of data) probe.peak = Math.max(probe.peak, Math.abs(v));
      if (!probe.ended) requestAnimationFrame(measure);
    }
    node.addEventListener("ended", () => {probe.ended = true;});
    measure();
    return node;
  };
}
async function main() {
  const executablePath = process.env.BROWSER_EXE;
  const browser = await chromium.launch({executablePath, headless:true});
  const failures = [], network = [];
  function watch(page) {
    page.setDefaultTimeout(6000);
    page.on("pageerror", e => failures.push(e.message));
    page.on("console", m => { if (["error","warning"].includes(m.type())) failures.push(m.text()); });
    page.on("request", req => { if (/^https?:/.test(req.url())) network.push(req.url()); });
  }
  try {
    const ctx = await browser.newContext({locale:"zh-CN", offline:true, viewport:desktop, reducedMotion:"reduce"});
    await ctx.addInitScript(observeAudio);
    const page = await ctx.newPage();
    watch(page);
    const click = id => page.locator("#"+id).click();
    const text = id => page.locator("#"+id).textContent();
    const cards = () => page.locator("#cards .cardTitle b").allTextContents();
    const shape = i => page.locator("#cards .bar").nth(i).locator("code").textContent();
    const shot = name => page.screenshot({path:pth(name+".png"),fullPage:true});
    const sheet = name => page.pdf({path:pth(name+".pdf"),format:"A4", printBackground:true});
    const demo = async () => { await click("edit"); await click("demo"); };
    const edit = async value => {
      await click("edit");
      await page.fill("#text", value);
      await click("apply");
    };
    const download = async (id, ext) => {
      await click("file");
      const pending = page.waitForEvent("download");
      await click(id);
      const item = await pending;
      assert.equal(item.suggestedFilename(), "chordharbor."+ext);
      const file = pth("harbor."+ext);
      await item.saveAs(file);
      return fs.readFileSync(file);
    };
    const audible = async (action) => {
      const n = await page.evaluate(() => voices.length);
      await action();
      await page.waitForFunction(i => voices[i]?.peak > 0.005, n);
    };
    await page.goto(url);
    assert.equal(page.url(), url);
    assert.equal(await page.title(), "ChordHarbor · 吉他和弦工坊");
    assert.equal(await page.locator("h1").textContent(), "ChordHarbor");
    assert.deepEqual(await cards(), ["Cmaj7","Am7","Dm7","G7"]);
    assert.equal(await text("code"), "x 3 2 0 0 0");
    assert.equal(await page.locator("#board .chosen").count(), 5);
    assert.equal(await page.locator("vite-error-overlay, nextjs-portal").count(), 0);
    await shot("desktop-zh");
    await sheet("harbor");
    assert.equal(await page.locator("#paper .large section").count(), 4);
    await page.setViewportSize(phone);
    await shot("mobile-zh");
    await layout(page, "zh");
    await click("lang");
    assert.equal(await page.title(), "ChordHarbor · Guitar voicings");
    await shot("desktop");
    await page.setViewportSize(phone);
    await shot("mobile");
    await layout(page, "en");
    const json = await download("save", "json");
    const wav = await download("wav", "wav");
    const parsed = H.read(json.toString("utf8"));
    assert.equal(H.cost(parsed.steps), 164);
    assert.equal(Buffer.compare(wav, Buffer.from(Audio.wav(Audio.render(parsed)))), 0);

    await audible(() => click("preview"));
    await audible(() => page.locator("#board .chosen").first().click());
    await page.keyboard.press("Escape");
    const ghost = page.locator("#board .alternate").first();
    const index = Number(await ghost.getAttribute("data-index"));
    await ghost.press("Enter");
    assert.equal(await text("code"), H.search("Cmaj7")[index].code);
    await click("undo");
    assert.equal(await text("code"), "x 3 2 0 0 0");
    await click("redo");
    assert.equal(await text("code"), H.search("Cmaj7")[index].code);
    await click("undo");
    await click("smooth");
    assert.match(await text("status"), /164 → 95/);
    assert.equal(await shape(1), "x 0 2 0 1 0");
    await page.keyboard.press("Control+z");
    assert.equal(await shape(1), "5 7 5 5 5 5");
    await page.locator("#cards .bar").nth(1).click();
    await click("pin");
    await click("smooth");
    assert.equal(await shape(1), "5 7 5 5 5 5");
    assert.equal(await page.locator("#pin").getAttribute("aria-pressed"), "true");
    await click("pin");
    await click("back"); await click("forward");
    assert.equal(await text("code"), "5 7 5 5 5 5");
    const original = await page.locator("#board .chosen").first().boundingBox();
    await click("left");
    const mirror = await page.locator("#board .chosen").first().boundingBox();
    assert.ok(Math.abs(original.x - mirror.x) > 10);
    assert.equal(await text("code"), "5 7 5 5 5 5");
    await click("degrees");
    assert.match(await text("tones"), /♭3/);
    await shot("left-degrees");
    await click("notes"); await click("left");

    await page.selectOption("#root", "0");
    await page.selectOption("#type", "maj7");
    await page.selectOption("#bass", "4");
    assert.equal(await text("symbol"), "Cmaj7/E");
    await click("index");
    assert.equal(await page.locator("#shapes .bar").count(),12);
    await click("pageNext");
    assert.match(await text("page"), /^2 /);
    await shot("gallery");
    await page.locator("#shapes .bar").first().click();
    assert.equal(await text("code"), H.search("Cmaj7/E")[12].code);
    await click("lookup");
    await page.fill("#frets", "x02010");
    assert.deepEqual(await page.locator("#matches button").allTextContents(), ["Am7","C6/A"]);
    await page.locator("#matches button").nth(1).click();
    assert.equal(await text("symbol"), "C6/A");
    assert.equal(await text("code"), "x 0 2 0 1 0");
    await click("add");
    assert.equal((await cards()).length, 5);
    await click("later"); await click("earlier"); await click("remove");
    assert.equal((await cards()).length, 4);

    await edit("Dm7/G F");
    assert.match(await text("editError"), /chord tone/);
    await page.fill("#text","<script>");
    await click("apply");
    assert.equal(await page.locator("#editError script").count(),0);
    assert.equal(await page.locator("#modal").isVisible(), true);
    await click("close");
    await edit("Db7sus4/Gb Dbdim7/Cbb Dbm7b5/Abb F#aug/C## Ab7sus4/Eb Bb7sus4/Ab Ebdim7/Dbb Cmaj7/E Dm7 E7 G7 F");
    assert.equal((await cards()).length,12);
    assert.equal(await page.locator("#add").count(),0);
    await layout(page, "extended");
    await sheet("twelve");
    assert.equal(await page.locator("#paper .compact section").count(), 12);
    await edit("C G/B Am7 F Dm7 Em7 Am G7 C");
    await sheet("nine");
    assert.equal(await page.locator("#paper .medium section").count(), 9);
    await click("edit");
    await page.fill("#text","C G/B");
    await click("raise");
    assert.equal(await page.inputValue("#text"),"Db Ab/C");
    await click("lower");
    assert.equal(await page.inputValue("#text"),"C G/B");
    await click("apply");
    await page.selectOption("#pattern", "pick");
    await page.fill("#bpm","300"); await page.press("#bpm","Enter");
    assert.equal(await page.inputValue("#bpm"), "88");
    await page.fill("#bpm","168"); await page.press("#bpm","Enter");
    await audible(() => click("play"));
    await page.waitForSelector("#cards [data-i='1'].sounding");
    assert.equal(await text("symbol"),"G/B");
    await page.waitForSelector("#play:not(.playing)");
    assert.equal(await text("symbol"),"C");
    await audible(() => click("play"));
    await page.keyboard.press("Escape");
    assert.equal(await text("play"), "Play all");
    const audioPeaks = await page.evaluate(() => voices.map(v => Number(v.peak.toFixed(4))));
    assert.equal(audioPeaks.length, 4);
    assert.ok(audioPeaks.every(v => v > 0.005));
    await page.reload();
    assert.deepEqual(await cards(), ["C","G/B"]);
    assert.equal(await page.inputValue("#pattern"), "pick");
    assert.equal(await page.inputValue("#bpm"), "168");
    await click("file");
    for (const buffer of [Buffer.from("{}"),Buffer.alloc(17000)]) {
      await page.setInputFiles("#upload", {name:"bad.json",mimeType:"application/json",buffer});
      await page.waitForSelector("#fileError:not(:empty)");
      assert.deepEqual(await cards(), ["C","G/B"]);
    }
    await page.setInputFiles("#upload", pth("harbor.json"));
    await page.waitForSelector("#modal",{state:"hidden"});
    assert.deepEqual(await cards(), ["Cmaj7","Am7","Dm7","G7"]);
    await click("undo");
    assert.deepEqual(await cards(), ["C","G/B"]);
    await demo();
    await click("help");
    assert.equal(await page.locator("#manual h3").count(),4);
    await page.keyboard.press("Escape");
    const mobile = await browser.newPage({viewport:phone,locale:"en",isMobile:true,hasTouch:true,offline:true});
    watch(mobile);
    await mobile.addInitScript(() => {
      Object.defineProperty(window,"localStorage",{get(){throw Error("no storage");}});
      Object.defineProperty(window,"AudioContext",{value:undefined});
    });
    await mobile.goto(url+"?lang=zh");
    assert.equal(await mobile.locator("#localHint").isVisible(),true);
    await mobile.tap("#preview");
    assert.match(await mobile.locator("#status").textContent(),/WAV/);
    await mobile.tap("#cards [data-i='1']");
    assert.equal(await mobile.locator("#symbol").textContent(),"Am7");
    await mobile.tap("#forward");
    assert.notEqual(await mobile.locator("#code").textContent(),"5 7 5 5 5 5");
    await mobile.tap("#lookup");
    await mobile.fill("#frets","x32010");
    await mobile.tap("#matches button");
    assert.equal(await mobile.locator("#symbol").textContent(),"C");
    await mobile.tap("#smooth");
    await mobile.tap("#file");
    await mobile.tap("#close");
    assert.deepEqual(failures, []);
    assert.deepEqual(network, []);
    const result = {
      browser:browser.version(),
      layoutWidths:widths,
      layoutSuites:["zh","en","extended"],
      audioPeaks,
      before:164, after:95, wavBytes:wav.length,
      errors:failures, http:network,
      checked:["local entry","storage-off touch","audio unavailable","JSON round-trip",
        "WAV equals Node","history","lock","transposition","inversion","fret lookup","gallery",
        "mirroring","scheduled bar change","natural end","escape","extended sheet"]
    };
    fs.writeFileSync(pth("browser.json"), JSON.stringify(result,null,2)+"\n");
    console.log(JSON.stringify(result));
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
