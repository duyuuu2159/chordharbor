(function (root) {
  "use strict";
  const copy = {
    title: ["Guitar voicings", "吉他和弦工坊"],
    help: ["Guide", "使用说明"],
    left: ["Left-handed", "左手模式"],
    language: ["切换至中文", "Switch to English"],
    files: ["Files", "文件"],
    console: ["Chord explorer", "和弦探索"],
    root: ["Root", "根音"],
    quality: ["Quality", "和弦类型"],
    bass: ["Bass", "低音"],
    shape: ["Voicing", "指型"],
    prevShape: ["Previous voicing", "上一个指型"],
    nextShape: ["Next voicing", "下一个指型"],
    allShapes: ["Browse voicings", "浏览全部指型"],
    preview: ["Listen", "试听和弦"],
    pin: ["Lock", "锁定"],
    pinned: ["Locked", "已锁定"],
    pinExplain: ["Keep this voicing when smoothing changes", "平滑换把时保留此指型"],
    tuning: ["Standard", "标准调弦"],
    notes: ["Notes", "音名"],
    degrees: ["Degrees", "级数"],
    legendRoot: ["Root", "根音"],
    legendTone: ["Chord tone", "和弦音"],
    ghost: ["Change shape", "换指型"],
    mute: ["Mute", "不弹"],
    find: ["Identify a fingering", "按指型查和弦"],
    fretHint: ["Examples: x32000 or x 10 9 9 8 10. Use x for muted strings, 0 for open. Pick a match to replace this bar.", "如 x32000 或 x 10 9 9 8 10。x 表示不弹，0 是空弦。点击匹配结果替换所选小节。"],
    fretError: ["Enter six frets (0–12 or x).", "请输入六条弦的品位（0 至 12，或 x）。"],
    noMatch: ["No exact match in this library. Check the quality, four-fret span and muted strings.", "本库未找到完整匹配。请检查和弦类型、四品跨度和不弹的弦。"],
    code: ["Frets, lowest string to highest", "从六弦到一弦的品位"],
    sequence: ["Progression", "和弦进行"],
    undo: ["Undo", "撤销"],
    redo: ["Redo", "重做"],
    edit: ["Edit", "编辑"],
    smooth: ["Smooth shifts", "平滑换把"],
    pattern: ["Playing pattern", "演奏方式"],
    strum: ["Strum", "扫弦"],
    pick: ["Pick", "分解"],
    tempo: ["Tempo, 52–168 BPM", "速度，52 至 168 BPM"],
    play: ["Play all", "播放进行"],
    stop: ["Stop", "停止"],
    add: ["Add chord", "添加和弦"],
    earlier: ["Earlier", "前移"],
    later: ["Later", "后移"],
    remove: ["Remove", "移除"],
    close: ["Close", "关闭"],
    prevPage: ["Previous page", "上一页"],
    nextPage: ["Next page", "下一页"],
    how1: ["Explore a chord", "探索和弦"],
    guidance1: [
      "Pick a bar, then set its root, quality and lowest sounding note. The arrows cycle through shapes; tap the number for the full gallery. A shape uses all chord tones and spans up to four frets, but hand comfort varies.",
      "先选一个小节，再选择根音、和弦类型和最低的实际发声音。用左右箭头切换，点击数字浏览所有指型。每个指型包含全部和弦音，按弦限制在连续四品内，但实际舒适度因人而异。"
    ],
    how2: ["Play the fretboard", "试听与换指型"],
    guidance2: [
      "High E is at the top. Tap a large note to hear that string; a small ring chooses a different complete shape at that note. Open strings sit outside the neck. On small screens the window follows your hand. Tap the fret code to identify a shape. Codes read low to high: 0 is open, x muted.",
      "上方是一弦。点大圆试听单弦，点小圆换到含此音的完整指型。琴颈外的大圆是空弦，窄屏会跟随把位显示六品。点击品位代码可按指型反查和弦。代码始终按六弦到一弦排列，0 为空弦，x 为不弹。"
    ],
    how3: ["Connect the shapes", "安排和弦进行"],
    guidance3: [
      "Add duplicates the selected bar. Edit replaces the sequence with fresh shapes. Lock pins a shape during Smooth shifts. Its score balances reach, string changes and hand travel through the sequence, not a return to the start. Lower is easier by this model only.",
      "添加会复制所选小节。编辑会按新文本重建指型。锁定可在平滑换把时保留此指型。评分综合手型难度、换弦和换把距离，不含最后一小节回到开头的动作；分数越低只代表模型估计越省力。"
    ],
    how4: ["Practice & export", "练习与导出"],
    guidance4: [
      "Each bar lasts four beats. Choose a rhythm and tempo, then press Play all. Files exports the exact voicings as JSON, a WAV practice track or a printable sheet. Autosave depends on browser storage; use JSON for a lasting copy.",
      "每小节四拍。选定节奏和速度后播放进行。在“文件”里可将准确指型保存为 JSON、导出 WAV 伴奏或打印练习谱。自动保存取决于浏览器存储权限，建议另存 JSON。"
    ],
    shortcuts: [
      "Keyboard: [ / ] voicing, Space play all, Esc stop, Ctrl/⌘ Z undo, Ctrl/⌘ Shift Z redo. Shortcuts pause inside form controls.",
      "快捷键：[ / ] 切换指型，空格播放全部，Esc 停止，Ctrl/⌘ Z 撤销，Ctrl/⌘ Shift Z 重做。输入时暂停快捷键。"
    ],
    transpose: ["Transpose by semitone", "以半音为单位移调"],
    lower: ["Down one semitone", "降低半音"],
    raise: ["Up one semitone", "升高半音"],
    words: ["Chords · 1 to 12 bars", "和弦符号 · 1 至 12 小节"],
    format: [
      "Separate chords with spaces, commas or bars. Use # or b for accidentals, / for a chord-tone bass. Use a bare letter for major. Other suffixes:",
      "用空格、逗号或竖线分隔。升降号用 # 或 b，斜线后写和弦内低音。单字母表示大三和弦。其余后缀："
    ],
    demo: ["Restore example", "恢复示例"],
    apply: ["Replace bars", "替换进行"],
    save: ["Save progression · JSON", "保存和弦进行 · JSON"],
    load: ["Open progression · JSON", "打开和弦进行 · JSON"],
    wav: ["Export practice track · WAV", "导出练习伴奏 · WAV"],
    print: ["Print chord sheet / PDF", "打印练习谱 / PDF"],
    privacy: ["Everything stays in your browser. Opening a song can be undone.", "所有操作都在本机完成。打开其他进行后，可撤销恢复。"],
    noStore: ["Autosave unavailable. Use Files → Save progression.", "自动保存不可用，请点击“文件”另存 JSON。"],
    badSong: ["Invalid song. Check symbols, tempo and voicings.", "文件格式有误，请检查和弦、速度和指型。"],
    length: ["Enter 1–12 chords.", "请输入 1 至 12 个和弦。"],
    bassError: ["Bass must be a chord tone:", "低音必须是和弦内音："],
    symbol: ["Unknown chord:", "无法识别和弦："],
    audioError: ["Audio unavailable. You can still export WAV.", "音频不可用，仍可导出 WAV。"],
    tempoError: ["Use a whole number from 52 to 168.", "请输入 52 至 168 的整数。"],
    score: ["Effort score", "换把评分"],
    noChange: ["Already optimal for these locks", "在当前锁定条件下已是最低分"],
    loaded: ["Progression opened.", "已打开和弦进行。"],
    bar: ["Bar", "小节"],
    lowHigh: ["Frets are listed low to high. 0 = open, x = mute.", "品位从六弦至一弦排列。0 为空弦，x 为不弹。"]
  };
  const paths = {
    play:"M6 4l13 8-13 8z", stop:"M5 5h14v14H5z",
    search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
    sound:"M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8M19 5q7 7 0 14",
    help:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.5 9a2.5 2.5 0 1 1 3.8 2.1Q12 12 12 13.5M12 17h.01",
    flip:"M12 3v3m0 4v4m0 4v3M3 17h5V7zm18 0h-5V7z",
    file:"M3 6a2 2 0 0 1 2-2h4l3 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18",
    prev:"M15 5l-7 7 7 7", next:"M9 5l7 7-7 7", down:"M6 9l6 6 6-6",
    left:"M10 6l-6 6 6 6M4 12h16", right:"M14 6l6 6-6 6m6-6H4",
    lock:"M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3",
    unlock:"M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0m-4 7v3",
    close:"M6 6l12 12m0-12L6 18", undo:"M8 4L3 9l5 5M3 9h11a6 6 0 0 1 0 12h-2",
    redo:"M16 4l5 5-5 5m5-5H10a6 6 0 0 0 0 12h2",
    pencil:"M15 5l4 4m-16 12 1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20z",
    route:"M3 17h3c5 0 5-10 10-10h5m-4-4 4 4-4 4M3 7h3l2 1m8 9h5m-4-4 4 4-4 4M14 16l2 1",
    trash:"M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
    add:"M4 12h16M12 4v16", download:"M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
    print:"M6 8V3h12v5M6 17H3V8h18v9h-3M6 13h12v8H6zM17 10.5h1"
  };
  function icon(name) {
    return `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85"
      fill="${name === "play" || name === "stop" ? "currentColor" : "none"}" stroke-linejoin="round"
      stroke-linecap="round"><path d="${paths[name]}"/></svg>`;
  }
  root.Labels = Object.freeze({ copy, icon });
})(globalThis);
