(function (H, Audio, Draw, Labels) {
  "use strict";
  const $ = id => document.getElementById(id);
  const icon = Labels.icon;
  const storageKey = "chordharbor:1";
  const narrow = matchMedia("(max-width: 660px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const undo = [], redo = [];
  const pageSize = 12;
  let zh = navigator.language.startsWith("zh"), preferredZh = zh, left = false, degree = false;
  let active = 0, page = 0, notice;
  let song = example();
  let context, source, playStart, frame, running = -1, ticket = 0;
  const t = key => Labels.copy[key][zh ? 1 : 0];
  const current = () => song.steps[active];
  const shown = () => song.steps[running < 0 ? active : running];
  const number = n => String(n).padStart(2, "0");

  function example() {
    const steps = H.progression("Cmaj7 Am7 Dm7 G7");
    // Start with contrasting registers so the effect of Smooth is audible.
    const high = H.search("Am7").findIndex(s => s.code === "5 7 5 5 5 5");
    steps[1] = H.step("Am7", high);
    return { steps, bpm: 88, pattern: "strum" };
  }
  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved) {
        song = H.read(saved.song);
        if (Number.isInteger(saved.active) && song.steps[saved.active]) active = saved.active;
        left = saved.left === true;
        degree = saved.degree === true;
        if (typeof saved.zh === "boolean") zh = saved.zh;
      }
    } catch { $("localHint").hidden = false; }
    const linkedLocale = new URLSearchParams(location.search).get("lang")?.toLowerCase();
    const linkedLanguage = ["zh", "zh-cn", "zh-hans"].includes(linkedLocale) ? "zh"
      : linkedLocale === "en" ? "en" : null;
    preferredZh = zh;
    if (linkedLanguage) zh = linkedLanguage === "zh";
  }
  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({song:H.save(song), active, left, degree, zh:preferredZh}));
      $("localHint").hidden = true;
    } catch { $("localHint").hidden = false; }
  }
  function message(value) {
    clearTimeout(notice);
    $("status").textContent = value;
    $("status").classList.toggle("show", Boolean(value));
    notice = setTimeout(() => $("status").classList.remove("show"), 3300);
  }
  function press(id, value) {
    $(id).setAttribute("aria-pressed", String(value));
  }
  function actions(id, name, label) {
    const node = $(id);
    node.querySelector("i").innerHTML = icon(name);
    node.querySelector("span").textContent = t(label);
  }
  function setOptions(id, values) {
    $(id).replaceChildren(...values.map(([value, label]) => new Option(label, value)));
  }
  function localize() {
    document.documentElement.lang = zh ? "zh-CN" : "en";
    document.title = "ChordHarbor · " + t("title");
    $("lang").textContent = zh ? "EN" : "中文";
    document.querySelectorAll("[data-t]").forEach(node => node.textContent = t(node.dataset.t));
    document.querySelectorAll("[data-label]").forEach(node => {
      const label = t(node.dataset.label);
      node.setAttribute("aria-label", label);
      node.title = label;
    });
    setOptions("root", H.ROOTS.map((name, index) => [index, H.pretty(name)]));
    setOptions("type", H.QUALITIES.map(q => [q.id, zh ? q.zh : q.en]));
    $("syntax").textContent = H.QUALITIES.slice(1).map(q => q.id).join(" · ");
  }
  function board() {
    $("board").innerHTML = Draw.fretboard(shown(), {left, degree, narrow:narrow.matches, zh});
  }
  function inspect() {
    const { spec, shape, index, locked } = shown();
    const symbol = H.pretty(spec.symbol);
    $("symbol").textContent = symbol;
    $("symbol").className = symbol.length > 7 ? "long" : symbol.length > 5 ? "medium" : "";
    $("tones").textContent = spec.tones.map(tone => H.pretty(degree ? tone.degree : tone.name)).join("   ");
    $("root").value = spec.root;
    $("type").value = spec.type;
    setOptions("bass", spec.tones.map(tone => [tone.pc, H.pretty(tone.name)]));
    $("bass").value = spec.bass;
    $("index").textContent = (index + 1) + " / " + H.search(spec).length;
    $("code").textContent = shape.code;
    press("pin", locked);
    press("notes", !degree);
    press("degrees", degree);
    press("left", left);
    actions("pin", locked ? "lock" : "unlock", locked ? "pinned" : "pin");
    board();
  }
  function card(bar, i, selected, gallery = false) {
    const name = H.pretty(bar.spec.symbol);
    const title = gallery ? "№ " + (i + 1) : name;
    const chip = bar.locked ? icon("lock") : number(i + 1);
    const label = [t(gallery ? "shape" : "bar"), i + 1, name, bar.shape.code,
      bar.locked ? t("pinned") : ""].join(" ");
    return `<button class="bar" data-i="${i}" aria-pressed="${selected}" aria-label="${label}">
      <span class="cardTitle"><b class="${title.length > 7 ? "long" : ""}">${title}</b><span>${gallery ? "" : chip}</span></span>
      ${Draw.diagram(bar, left)}<code>${bar.shape.code}</code></button>`;
  }
  function render() {
    inspect();
    $("pattern").value = song.pattern;
    $("bpm").value = song.bpm;
    $("undo").disabled = !undo.length;
    $("redo").disabled = !redo.length;
    $("earlier").disabled = active === 0;
    $("later").disabled = active === song.steps.length - 1;
    $("remove").disabled = song.steps.length === 1;
    $("smooth").disabled = song.steps.every(bar => bar.locked);
    $("count").textContent = number(song.steps.length) + " / " + H.MAX_STEPS;
    const cards = song.steps.map((bar, i) => card(bar, i, active === i));
    if (song.steps.length < H.MAX_STEPS) cards.push(
      `<button id="add">${icon("add")}<span>${t("add")}</span></button>`);
    $("cards").classList.toggle("short", song.steps.length <= 4);
    $("cards").innerHTML = cards.join("");
    $("cards").style.setProperty("--length", song.steps.length);
    persist();
  }
  function apply(next, selected = active) {
    stop();
    message("");
    if (H.save(song) !== H.save(next)) {
      undo.push({song, active});
      if (undo.length > 64) undo.shift();
      redo.length = 0;
    }
    song = next;
    active = selected;
    render();
  }
  function timeTravel(from, to) {
    if (!from.length) return;
    stop();
    message("");
    to.push({song, active});
    ({song, active} = from.pop());
    render();
  }
  function replace(bar) {
    const steps = song.steps.slice();
    steps[active] = bar;
    apply({...song, steps});
  }
  function changeShape(delta) {
    const bar = current(), n = H.search(bar.spec).length;
    replace(H.step(bar.spec, (bar.index + n + delta) % n, bar.locked));
  }
  function move(delta) {
    const i = active + delta;
    if (!song.steps[i]) return;
    const steps = song.steps.slice();
    [steps[active], steps[i]] = [steps[i], steps[active]];
    apply({...song, steps}, i);
  }
  function focusBar() {
    const card = $("cards").children[active];
    card.focus({preventScroll:true});
    if (matchMedia("(max-width: 870px)").matches && $("symbol").getBoundingClientRect().top < 0) {
      document.querySelector(".console").scrollIntoView({behavior:reduced.matches ? "auto" : "smooth"});
      $("root").focus({preventScroll:true});
    }
  }
  function selectCard(event) {
    const button = event.target.closest("button");
    if (!button) return;
    stop();
    if (button.id === "add") {
      if (song.steps.length >= H.MAX_STEPS) return;
      const steps = song.steps.slice();
      steps.splice(active + 1, 0, H.step(current().spec, current().index));
      apply({...song, steps}, active + 1);
    } else {
      active = Number(button.dataset.i);
      render();
    }
    focusBar();
  }
  function smooth() {
    const before = H.cost(song.steps);
    const steps = H.smooth(song.steps);
    const after = H.cost(steps);
    if (after === before) message(t("noChange") + " · " + after);
    else {
      apply({...song, steps});
      message(t("score") + "  " + before + " → " + after);
    }
  }

  // One buffer per gesture. An invalidated ticket cannot start playback
  // after a slow AudioContext.resume() resolves.
  function playing(isPlaying) {
    document.querySelector(".inspector").inert = isPlaying;
    $("board").inert = isPlaying;
    actions("play", isPlaying ? "stop" : "play", isPlaying ? "stop" : "play");
    const label = t(isPlaying ? "stop" : "play");
    $("play").title = label;
    $("play").setAttribute("aria-label", label);
    $("play").classList.toggle("playing", isPlaying);
  }
  function stop() {
    ticket++;
    cancelAnimationFrame(frame);
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
      source = null;
    }
    if (running !== -1) {
      running = -1;
      playing(false);
      $("cards").querySelectorAll(".sounding").forEach(el => el.classList.remove("sounding"));
      inspect();
    }
  }
  function clock() {
    const time = Math.max(0, context.currentTime - playStart);
    const pos = time * song.bpm / 240;
    const i = Math.min(song.steps.length - 1, Math.floor(pos));
    if (i !== running) {
      if (running >= 0) $("cards").children[running].classList.remove("sounding");
      running = i;
      $("cards").children[i].classList.add("sounding");
      inspect();
    }
    $("cards").children[i].style.setProperty("--played", Math.min(100, (pos - i) * 100) + "%");
    frame = requestAnimationFrame(clock);
  }
  async function start(all, string) {
    stop();
    const id = ticket;
    try {
      context ??= new AudioContext();
      await context.resume();
      if (id !== ticket) return;
      const pcm = all ? Audio.render(song) : Audio.preview(current(), string);
      const buffer = context.createBuffer(1, pcm.length, Audio.RATE);
      buffer.copyToChannel(pcm, 0);
      source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = () => { if (id === ticket) stop(); };
      playStart = context.currentTime + 0.02;
      source.start(playStart);
      if (all) { playing(true); clock(); }
    } catch {
      if (id === ticket) { stop(); message(t("audioError")); }
    }
  }
  function togglePlay() {
    if (running >= 0) stop(); else start(true);
  }
  function target(event) {
    const point = event.target.closest(".target");
    if (!point) return;
    if (event.type === "keydown") {
      if (!["Enter", " "].includes(event.key)) return;
      event.preventDefault();
    }
    const index = Number(point.dataset.index);
    if (current().index === index) start(false, Number(point.dataset.string));
    else {
      replace(H.step(current().spec, index, current().locked));
      if (event.type === "keydown") {
        const { string, fret } = point.dataset;
        $("board").querySelector(`[data-string="${string}"][data-fret="${fret}"]`)?.focus();
      }
    }
  }

  function openDialog(panel, title) {
    stop();
    message("");
    for (const id of ["manual", "editor", "gallery", "files", "finder"]) $(id).hidden = panel !== id;
    $("dialogTitle").textContent = title;
    $("modal").classList.toggle("wide", panel === "gallery");
    $("modal").showModal();
    $("modal").scrollTop = 0;
  }
  function matchFrets() {
    const list = $("matches");
    list.replaceChildren();
    let matches;
    try { matches = H.recognize($("frets").value); }
    catch { list.textContent = t("fretError"); return; }
    if (!matches.length) list.textContent = t("noMatch");
    matches.forEach(bar => {
      const button = document.createElement("button");
      button.textContent = H.pretty(bar.spec.symbol);
      button.onclick = () => { replace(bar); $("modal").close(); };
      list.append(button);
    });
  }
  function gallery() {
    const all = H.search(current().spec);
    const begin = page * pageSize;
    $("shapes").innerHTML = all.slice(begin, begin + pageSize).map((shape, j) => {
      const i = begin + j;
      return card(H.step(current().spec, i), i, current().index === i, true);
    }).join("");
    const pages = Math.ceil(all.length / pageSize);
    $("page").textContent = (page + 1) + " / " + pages;
    $("pagePrev").disabled = page === 0;
    $("pageNext").disabled = page + 1 >= pages;
  }
  function edit(event, shift = 0) {
    event.preventDefault();
    $("editError").textContent = "";
    try {
      const steps = H.progression($("text").value);
      if (shift) {
        $("text").value = steps.map(bar => H.transpose(bar.spec, shift).symbol).join(" ");
        return;
      }
      apply({...song, steps}, 0);
      $("modal").close();
    } catch (error) {
      const key = error.code === "length" ? "length" : error.code === "bass" ? "bassError" : "symbol";
      $("editError").textContent = t(key) + " " + (error.item || "");
    }
  }
  function download(content, name, type) {
    const model = new Blob([content], {type});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(model);
    link.download = "chordharbor." + name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    $("modal").close();
  }
  async function load() {
    const file = $("upload").files[0];
    if (!file) return;
    $("upload").value = "";
    try {
      if (file.size > 16384) throw new Error("File too large");
      const next = H.read(await file.text());
      if (!$("modal").open || $("files").hidden) return;
      apply(next, 0);
      $("modal").close();
      message(t("loaded"));
    } catch { $("fileError").textContent = t("badSong"); }
  }
  function paper() {
    const sheet = song.steps.map((bar, i) => `<section><b>${number(i+1)} ${H.pretty(bar.spec.symbol)}</b>
      ${Draw.diagram(bar, left)}<code>${bar.shape.code}</code></section>`);
    const size = song.steps.length <= 4 ? "large" : song.steps.length <= 9 ? "medium" : "compact";
    $("paper").innerHTML = `<h1>ChordHarbor</h1>
      <p>${t("tuning")} · E A D G B E　 /　${song.bpm} BPM　 /　${t(song.pattern)}　 /　4⁄4${left ? "　 /　"+t("left") : ""}</p>
      <div class="${size}">${sheet.join("")}</div><p>${t("lowHigh")}</p>`;
  }
  function key(event) {
    if ($("modal").open || event.defaultPrevented) return;
    if (event.key === "Escape") { stop(); return; }
    if (event.target.closest("input,select,textarea")) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) timeTravel(redo, undo); else timeTravel(undo, redo);
    } else if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.key === "[" || event.key === "]") changeShape(event.key === "[" ? -1 : 1);
      if (event.key === " " && !event.target.closest("button,[role=button]")) {
        event.preventDefault();
        if (!event.repeat) togglePlay();
      }
    }
  }

  function bind() {
    const on = (id, fn) => $(id).addEventListener("click", fn);
    document.querySelectorAll("[data-icon]").forEach(node => node.innerHTML = icon(node.dataset.icon));
    on("help", () => openDialog("manual", t("help")));
    on("left", () => { stop(); left = !left; render(); });
    on("lang", () => { stop(); message(""); zh = !zh; preferredZh = zh; localize(); render(); });
    on("file", () => { $("fileError").textContent = ""; openDialog("files", t("files")); });
    on("close", () => $("modal").close());
    on("save", () => download(H.save(song) + "\n", "json", "application/json"));
    on("wav", () => download(Audio.wav(Audio.render(song)), "wav", "audio/wav"));
    on("print", () => { $("modal").close(); window.print(); });
    on("load", () => $("upload").click());
    $("upload").addEventListener("change", load);

    function parameter(e) {
      const bass = e.target.id === "bass" ? Number($("bass").value) : undefined;
      replace(H.step(H.chord(Number($("root").value), $("type").value, bass)));
    }
    for (const id of ["root", "type", "bass"]) $(id).addEventListener("change", parameter);
    on("back", () => changeShape(-1));
    on("forward", () => changeShape(1));
    on("index", () => {
      page = Math.floor(current().index / pageSize);
      gallery();
      openDialog("gallery", H.pretty(current().spec.symbol) + " · " + t("allShapes"));
    });
    on("pagePrev", () => { page--; gallery(); });
    on("pageNext", () => { page++; gallery(); });
    on("shapes", event => {
      const button = event.target.closest("button");
      if (!button) return;
      replace(H.step(current().spec, Number(button.dataset.i), current().locked));
      $("modal").close();
    });
    on("preview", () => start(false));
    on("pin", () => replace(H.step(current().spec, current().index, !current().locked)));
    on("notes", () => { degree = false; inspect(); persist(); });
    on("degrees", () => { degree = true; inspect(); persist(); });
    on("board", target);
    $("board").addEventListener("keydown", target);
    on("lookup", () => {
      $("frets").value = current().shape.code;
      matchFrets();
      openDialog("finder", t("find"));
      $("frets").select();
    });
    $("frets").addEventListener("input", matchFrets);
    on("cards", selectCard);
    on("earlier", () => move(-1));
    on("later", () => move(1));
    on("remove", () => {
      if (song.steps.length < 2) return;
      const steps = song.steps.slice();
      steps.splice(active, 1);
      apply({...song, steps}, Math.min(active, steps.length-1));
    });
    on("undo", () => timeTravel(undo, redo));
    on("redo", () => timeTravel(redo, undo));
    on("smooth", smooth);
    on("play", togglePlay);
    $("pattern").addEventListener("change", () => apply({...song, pattern:$("pattern").value}));
    $("bpm").addEventListener("change", () => {
      const bpm = $("bpm").valueAsNumber;
      if (!Number.isInteger(bpm) || bpm < 52 || bpm > 168) {
        $("bpm").value = song.bpm;
        message(t("tempoError"));
      } else apply({...song, bpm});
    });
    $("bpm").addEventListener("keydown", e => { if (e.key === "Enter") $("bpm").blur(); });
    on("edit", () => {
      $("text").value = song.steps.map(bar => bar.spec.symbol).join(" ");
      $("editError").textContent = "";
      openDialog("editor", t("edit") + " · " + t("sequence"));
      $("text").select();
    });
    ["C G/B Am7 Fmaj7","Dm7 G7 Cmaj7","Em7 A7 Dmaj7 Bm7"].forEach(symbols => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = symbols;
      button.onclick = () => { $("text").value = symbols; $("editError").textContent = ""; };
      $("examples").append(button);
    });
    on("demo", () => { apply(example(), 0); $("modal").close(); });
    on("lower", e => edit(e, -1));
    on("raise", e => edit(e, 1));
    $("editor").addEventListener("submit", edit);
    narrow.addEventListener("change", board);
    document.addEventListener("keydown", key);
    window.addEventListener("beforeprint", paper);
    window.addEventListener("pagehide", stop);
  }
  restore();
  bind();
  localize();
  render();
})(Harbor, Strings, Instrument, Labels);
