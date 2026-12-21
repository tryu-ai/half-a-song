import {
  BLANK,
  PART,
  SAMPLE,
  LETTER,
  RATE,
  hasLine,
  encode,
  readMail,
  letter,
  trace,
  put,
  tone,
  score,
  atTime,
} from "./score.mjs";
import { render, touchTone, wav } from "./tines.mjs";
import { BUILDING, COLORS, makeTown } from "./town.mjs";
import { paper, midi } from "./paper.mjs";

function boot() {
  const style = document.createElement("style");
  style.textContent = STYLE;
  document.head.append(style);
  const doc = document.createElement("template");
  doc.innerHTML = MARKUP;
  document.body.prepend(doc.content);
  const get = (id) => document.getElementById(id),
    txt = (id, value) => {
      get(id).textContent = value;
    };
  const fill = (id, value) => {
    get(id).querySelector("span").textContent = value;
  };
  const shown = (id, value) => {
    get(id).hidden = !value;
  };
  const bind = (name, fn) => {
    get(name).addEventListener("click", fn);
  };
  const board = get("board"),
    canvas = get("town"),
    box = get("letterbox");
  const connected =
    location.protocol === "https:" &&
    !location.username &&
    !location.password &&
    location.hostname.includes(".") &&
    !/^(?:[0-9.]+|.*[.](?:local|test|localhost))$/.test(location.hostname);
  const onlyLanguage = () =>
    /^#(en|zh)$/.test(location.hash) ? location.hash.slice(1) : null;
  const source = onlyLanguage() ? seedCode : location.hash || seedCode;
  const found = readMail(source);
  const from = ({ a, b }) => ({ a, b, role: hasLine(b) ? "listen" : "reply" });
  const fresh = () => ({ a: BLANK, b: BLANK, role: "first" });
  let state = found ? from(found) : fresh();
  let lang =
    found?.lang ??
    onlyLanguage() ??
    (connected && !seedCode
      ? /^zh\b/i.test(navigator.language)
        ? "zh"
        : "en"
      : firstLanguage);
  let fixed = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const previews = new Set();
  let clockCheck = 0;
  let current = 0,
    context = null,
    song = null,
    example = false;
  let flash = null,
    over = null,
    gesture = null,
    animation = 0,
    previous = -100;
  let lastStep = -1;
  const buttons = [],
    history = [];
  const zh = () => lang === "zh";
  const tr = (a, b) => (zh() ? a : b);
  const scale = () => (state.role === "reply" ? 1 : 0);
  const openScore = () => (example ? SAMPLE : [state.a, state.b]);
  const saveSnapshot = () => {
    history.push({ ...state });
    if (history.length > 96) history.shift();
  };
  const plain = (text) => txt("sound", text);
  const message = (text) => txt("status", text);
  const code = () => encode(state.a, state.b);
  const surface = makeTown(
    canvas,
    Math.max(
      720,
      Math.min(
        1728,
        Math.round(
          canvas.clientWidth * Math.max(1.65, window.devicePixelRatio || 1),
        ),
      ),
    ),
  );
  const notes = () =>
    [...state[scale() ? "b" : "a"]].filter((n) => n !== "0").length;
  const frag = () => "#" + lang + "=" + code();
  const address = () =>
    connected ? location.origin + location.pathname + frag() : code();
  const shareLink = () =>
    connected &&
    typeof navigator.share === "function" &&
    window.isSecureContext;
  function paint(ts = performance.now(), force = false) {
    if (document.hidden && !force) return;
    const elapsed = song ? context.currentTime - song.start : 0;
    const step = atTime(song?.sheet ?? null, elapsed);
    const j = step?.index ?? -1;
    if (
      !force &&
      ((fixed && j === lastStep) ||
        (!fixed && ts - previous < (song ? 29 : 60)))
    )
      return;
    previous = ts;
    if (force || lastStep !== j) {
      for (const [index, root] of ["leadA", "leadB"].entries()) {
        const lanes = get(root).querySelectorAll(".dots span");
        lanes.forEach((cell, i) =>
          cell.classList.toggle(
            "playing",
            Boolean(step && step.i === i && step.mask & (1 << index)),
          ),
        );
      }
      if (song && step && (step.i === 0 || lastStep < 0 || force)) {
        txt(
          "meter",
          [
            tr("上半首", "Opening"),
            tr("下半首", "Reply"),
            tr("合奏", "Together"),
          ][step.mask - 1],
        );
      }
      lastStep = j;
    }
    if (flash) {
      flash.energy = Math.max(0, 1 - (ts - flash.at) / 340);
      if (flash.energy === 0 || fixed) flash = null;
    }
    surface(...openScore(), {
      time: ts / 1000,
      step,
      flash,
      reply: state.role === "reply",
      hint: !example && state.role !== "listen" && notes() === 0,
      cursor: over,
      still: fixed,
    });
  }
  function loop(ts) {
    animation = 0;
    paint(ts);
    if ((!fixed || song) && !document.hidden)
      animation = requestAnimationFrame(loop);
  }
  function refresh() {
    paint(performance.now(), true);
    if (!animation && !document.hidden && (!fixed || song))
      animation = requestAnimationFrame(loop);
  }
  function applyLabels() {
    const [a, b] = openScore();
    const n = scale();
    for (const el of buttons) {
      const i = +el.dataset.i,
        x = +el.dataset.n;
      const low = Number(a[i]) === x,
        high = Number(b[i]) === x;
      const floor = LETTER[x - 1] + (4 + n);
      const spot = tr(
        "第" + (i + 1) + "拍，第" + x + "层",
        "Beat " + (i + 1) + ", floor " + x,
      );
      const name =
        low && high
          ? tr("一起", "Both")
          : low
            ? tr("上", "Opening")
            : high
              ? tr("下", "Reply")
              : tr("空", "Empty");
      el.setAttribute(
        "aria-label",
        spot + ", " + (state.role === "listen" ? "" : floor + ", ") + name,
      );
      el.setAttribute(
        "aria-pressed",
        String(state.role === "listen" ? low || high : n ? high : low),
      );
      el.setAttribute(
        "aria-disabled",
        String(state.role === "listen" || example),
      );
    }
    for (const [h, id] of ["leadA", "leadB"].entries()) {
      const btn = get(id);
      const line = h ? b : a;
      const silent = !hasLine(line);
      const ident = h ? tr("下半首", "Reply") : tr("上半首", "Opening");
      btn.querySelector(".who").textContent = ident;
      btn.disabled = silent || example;
      btn.classList.toggle("empty", silent);
      const tones = [...line].map((n) => LETTER[n - 1] || "·");
      btn.setAttribute(
        "aria-label",
        (silent ? "" : tr("单独听", "Play ")) + ident + " " + tones.join(" "),
      );
      btn.querySelectorAll(".dots span").forEach((el, i) => {
        el.textContent = tones[i];
        el.classList.toggle("rest", tones[i] === "·");
      });
    }
  }
  function controls() {
    const receiving = state.role === "reply",
      end = state.role === "listen";
    const a = hasLine(state.a),
      b = hasLine(state.b);
    document.body.classList.toggle("reply", receiving && !example);
    if (example) {
      txt(
        "lead",
        tr(
          "合奏示范 · 两种颜色，两个人。",
          "An example · two parts, two colours.",
        ),
      );
      txt(
        "hint",
        tr(
          "先听橘灯，再听蓝灯，最后一起响。",
          "Gold goes first, then blue. They meet on the third pass.",
        ),
      );
    } else if (end) {
      txt("lead", tr("两盏灯都亮了。", "Both lights are on."));
      txt(
        "hint",
        tr(
          "点「听整首」，第三遍起，两个人一起响。",
          "Hear the opening and the reply, then both voices together.",
        ),
      );
    } else if (receiving) {
      txt(
        "lead",
        b
          ? tr("把这首歌送回去吧。", "Send the duet back.")
          : tr("上半首给你，蓝灯等你来点。", "The blue windows are yours."),
      );
      txt(
        "hint",
        b
          ? tr(
              "两种颜色可以住在同一扇窗里。",
              "Choose the same window to light up both halves.",
            )
          : tr(
              "听完橘灯，划一条线。点到同一扇窗也可以。",
              "Play the gold part, then draw yours. You can share a window.",
            ),
      );
    } else {
      txt(
        "lead",
        a
          ? tr("下半首，想留给谁？", "Who gets the other half?")
          : tr("在窗上划一笔，写一段旋律。", "Draw a tune across the windows."),
      );
      txt(
        "hint",
        a
          ? tr(
              "每列一拍。再点一次就熄灯，留个空拍。",
              "One note per column. Tap a light again to leave a rest.",
            )
          : tr(
              "窗越高，音越高。留半首给想念的人来接。",
              "Higher windows play higher notes. Leave the reply for someone you miss.",
            ),
      );
    }
    get("play")
      .querySelector("use")
      .setAttribute("href", song ? "#pause" : "#listen");
    fill(
      "play",
      song
        ? example
          ? tr("退出示范", "End demo")
          : tr("停止", "Stop")
        : !a
          ? tr("听个示范", "Play demo")
          : b
            ? tr("听整首", "Full song")
            : receiving
              ? tr("听上半首", "Play first")
              : tr("听一听", "Play"),
    );
    get("send").disabled = example || !a || (receiving && !b);
    fill(
      "send",
      end
        ? tr("转送整首", "Pass it on")
        : b
          ? tr("回赠整首", "Send back")
          : receiving
            ? tr("回赠整首", "Send back")
            : tr("留给朋友", "Send half"),
    );
    get("keep").disabled = !a || example;
    get("undo").disabled = !history.length || example;
    get("again").disabled = !a && !example;
    shown("call", a && !example);
    txt(
      "pass",
      end
        ? tr(
            "把下半首当开头，另写一首 →",
            "Start another song with the reply →",
          )
        : receiving
          ? b
            ? tr("只听两个人一起的八拍", "Play the eight beats together")
            : tr("换我来开头", "Start my own song")
          : tr("就在身边？交给对方接着写 →", "Side by side? Pass the screen →"),
    );
    txt(
      "quiet",
      fixed ? tr("让列车开动", "Motion on") : tr("暂停动画", "Pause motion"),
    );
    get("quiet").setAttribute("aria-pressed", String(fixed));
    applyLabels();
    refresh();
  }
  function language() {
    document.documentElement.lang = zh() ? "zh-CN" : "en";
    document.title = tr("留半首给你", "Half a Song for You");
    txt("title", document.title);
    fill("inbox", tr("收一首", "Open a song"));
    txt("language", tr("EN", "中文"));
    get("language").setAttribute(
      "aria-label",
      tr("Switch to English", "切换到中文"),
    );
    fill("help", tr("玩法", "Help"));
    fill("again", tr("新写", "New"));
    fill("undo", tr("撤销", "Undo"));
    fill("keep", tr("保存", "Save"));
    board.setAttribute(
      "aria-label",
      tr("五层楼，八拍", "Five floors, eight beats"),
    );
    get("close").setAttribute("aria-label", tr("关闭", "Close"));
    txt(
      "explain",
      tr(
        "方向键移动，空格点亮或熄灭当前窗。",
        "Use arrow keys to move. Space toggles the light.",
      ),
    );
    txt(
      "foot",
      tr(
        "旋律留在这台设备，除非你把它送出去。",
        "Your song stays here until you share it.",
      ),
    );
    controls();
  }

  function stop() {
    const was = example || song;
    current++;
    if (song) {
      song.node.onended = null;
      try {
        song.node.stop();
      } catch {}
      song.node.disconnect();
    }
    song = null;
    example = false;
    txt("meter", "");
    if (was) controls();
  }
  function audioError() {
    stop();
    for (const note of previews) {
      note.onended = null;
      try {
        note.stop();
      } catch {}
      note.disconnect();
    }
    previews.clear();
    clearTimeout(clockCheck);
    clockCheck = 0;
    const old = context;
    context = null;
    if (old) {
      old.onstatechange = null;
      if (old.state !== "closed") old.close?.()?.catch(() => {});
    }
    plain(
      hasLine(state.a)
        ? tr(
            "声音停了。再点一次试试，也可以点「保存」里的「原声和伴奏」。",
            "Sound stopped. Tap play again, or choose Save → Song with backing.",
          )
        : tr(
            "示范没能播放。点窗可以直接写歌。",
            "The demo couldn't play. Tap a window to start writing.",
          ),
    );
  }
  // A pending resume() has no rejection to catch. Check the audio clock,
  // never the microphone. Discard queued notes until the next tap.
  function watchClock() {
    if (clockCheck || (!song && !previews.size)) return;
    const active = context;
    const at = active.currentTime;
    clockCheck = setTimeout(() => {
      clockCheck = 0;
      if (context !== active || (!song && !previews.size)) return;
      if (active.currentTime <= at) audioError();
      else watchClock();
    }, 1200);
  }
  function enable() {
    if (!context) {
      const Engine = window.AudioContext || window.webkitAudioContext;
      const active = new Engine();
      context = active;
      active.onstatechange = () => {
        if (context !== active || (!song && !previews.size)) return;
        if (
          active.state === "interrupted" ||
          active.state === "closed" ||
          (active.state === "suspended" && active.currentTime > 0)
        )
          audioError();
      };
    }
    if (context.state !== "running") {
      const key = current;
      context.resume().catch(() => {
        if (key === current) audioError();
      });
    }
    return context;
  }
  function nodeFor(ch) {
    const ctx = enable(),
      buf = ctx.createBuffer(ch.length, ch[0].length, RATE);
    ch.forEach((lane, i) => buf.getChannelData(i).set(lane));
    const node = ctx.createBufferSource();
    node.buffer = buf;
    node.connect(ctx.destination);
    return node;
  }
  function hear(hand, n, i) {
    flash = { at: performance.now(), i, hand, energy: 1 };
    try {
      const node = nodeFor(touchTone(hand, tone(hand, n)));
      previews.add(node);
      node.onended = () => {
        previews.delete(node);
        node.disconnect();
      };
      node.start();
      watchClock();
    } catch {
      audioError();
    }
  }
  function play(mode = "song") {
    if (song && song.mode === mode) {
      stop();
      return;
    }
    stop();
    plain("");
    try {
      enable();
      example = !hasLine(state.a);
      const sheet = score(...openScore(), mode);
      const node = nodeFor(render(sheet, mode === "song"));
      const start = context.currentTime + 0.015;
      const key = current;
      song = { sheet, node, mode, start };
      node.onended = () => {
        if (key === current) stop();
      };
      node.start(start);
      watchClock();
      controls();
    } catch {
      audioError();
    }
  }
  function change(next, remember = true) {
    stop();
    gesture = null;
    if (remember) saveSnapshot();
    state = { ...next };
    over = null;
    flash = null;
    plain("");
    controls();
  }
  function putLine(line, i, n, listen) {
    state[scale() ? "b" : "a"] = line;
    if (listen && n) hear(scale(), n, i);
    controls();
  }
  function begin(i, n) {
    if (state.role === "listen") return;
    stop();
    plain("");
    saveSnapshot();
    const line = scale() ? state.b : state.a;
    const next = Number(line[i]) === n ? 0 : n;
    putLine(put(line, i, next), i, next, true);
    return { i, n, original: line, last: next };
  }

  function cell(e, r = board.getBoundingClientRect()) {
    const col = Math.floor((PART * (e.clientX - r.left)) / r.width);
    const n = 5 - Math.floor((5 * (e.clientY - r.top)) / r.height);
    if (col < 0 || col >= PART || n < 1 || n > 5) return null;
    return { i: col, n };
  }
  function drag(e) {
    if (!gesture || gesture.pointer !== e.pointerId) return;
    // A shorter hint can scroll the page under the finger. Keep the grid
    // from pointerdown until release so only pointer movement draws notes.
    const p = cell(e, gesture.bounds);
    if (!p || (p.i === gesture.i && p.n === gesture.n)) return;
    const line = scale() ? state.b : state.a;
    // Starting a line on a lit window should keep it lit. A tap alone erases.
    const fix = gesture.last === 0 ? gesture.original : line;
    const next = trace(fix, gesture.i, gesture.n, p.i, p.n);
    Object.assign(gesture, p, { last: p.n });
    putLine(next, p.i, p.n, true);
  }
  function makeBoard() {
    Object.assign(board.style, {
      left: BUILDING.x / 10 + "%",
      top: BUILDING.y / 10 + "%",
      width: BUILDING.w / 10 + "%",
      height: BUILDING.h / 10 + "%",
    });
    for (const id of ["leadA", "leadB"]) {
      const slots = get(id).querySelector(".dots");
      for (let j = 0; j < PART; j++)
        slots.append(document.createElement("span"));
    }
    for (let n = 5; n >= 1; n--)
      for (let i = 0; i < PART; i++) {
        const item = document.createElement("button");
        item.type = "button";
        item.dataset.i = i;
        item.dataset.n = n;
        item.tabIndex = i === 0 && n === 3 ? 0 : -1;
        item.addEventListener("focus", () => {
          for (const el of buttons) el.tabIndex = el === item ? 0 : -1;
        });
        item.addEventListener("click", (e) => {
          if (e.detail === 0 && !gesture) begin(i, n);
        });
        item.addEventListener("keydown", (e) => {
          const col0 = i,
            row0 = 5 - n;
          const dir = {
            ArrowDown: [0, 1],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowLeft: [-1, 0],
          };
          if (Object.hasOwn(dir, e.key)) {
            e.preventDefault();
            const [dc, dr] = dir[e.key];
            buttons[
              Math.min(4, Math.max(0, row0 + dr)) * PART +
                Math.min(7, Math.max(0, col0 + dc))
            ].focus();
          }
        });
        board.append(item);
        buttons.push(item);
      }
    board.addEventListener("pointerdown", (e) => {
      if (gesture || !e.isPrimary || e.button !== 0 || state.role === "listen")
        return;
      const bounds = board.getBoundingClientRect();
      const p = cell(e, bounds);
      if (!p) return;
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      gesture = { ...begin(p.i, p.n), pointer: e.pointerId, bounds };
    });
    board.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse" && state.role !== "listen") {
        over = cell(e, gesture?.bounds);
        if (fixed) refresh();
      }
      drag(e);
    });
    board.addEventListener("pointerleave", () => {
      over = null;
      if (fixed) refresh();
    });
    board.addEventListener("pointerup", (e) => {
      if (gesture?.pointer === e.pointerId) {
        drag(e);
        gesture = null;
        if (board.hasPointerCapture(e.pointerId))
          board.releasePointerCapture(e.pointerId);
      }
    });
    board.addEventListener("pointercancel", (e) => {
      if (gesture?.pointer === e.pointerId) gesture = null;
    });
    board.addEventListener("lostpointercapture", (e) => {
      if (gesture?.pointer === e.pointerId) gesture = null;
    });
  }

  function offline() {
    // Serialize only our own initial script and the validated melody. Never
    // serialize documentElement, pasted strings, current URL or form contents.
    const piece = code();
    const js =
      "(" +
      lightWindow.toString() +
      ")(" +
      JSON.stringify(piece) +
      "," +
      JSON.stringify(lang) +
      ")";
    return PREFIX + js + "</scr" + "ipt></body></html>\n";
  }
  function download(data, ext, type, piece = code()) {
    const url = URL.createObjectURL(
      data instanceof Blob ? data : new Blob([data], { type }),
    );
    const el = document.createElement("a");
    el.href = url;
    el.download = "duet-" + piece + "." + ext;
    get("status").append(el);
    el.click();
    el.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    message(
      tr("已请求保存 ", "Saving ") +
        ext.toUpperCase() +
        tr("。可在浏览器的下载里找。", ". Check your browser’s downloads."),
    );
  }
  function centerFit(ctx, s, cx, y, font, cap) {
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.fillText(s, cx, y, cap);
  }
  function card() {
    const pictureCode = code();
    const stage = document.createElement("canvas");
    stage.width = 1440;
    stage.height = 1920;
    const c = stage.getContext("2d");
    const art = document.createElement("canvas");
    const draw = makeTown(art, 1440);
    draw(state.a, state.b, { time: 3 });
    c.fillStyle = "#141530";
    c.fillRect(0, 0, 1440, 1920);
    c.drawImage(art, 0, 0);
    const done = hasLine(state.b);
    const title = done
      ? tr("我们写的那首歌", "Our Little Duet")
      : tr("留半首给你", "Half a Song for You");
    c.fillStyle = "#fff1db";
    centerFit(c, title, 720, 1599, '700 98px "Songti SC",Georgia,serif', 1260);
    c.fillStyle = done ? COLORS[1] : COLORS[0];
    centerFit(c, code(), 720, 1716, "600 62px monospace", 1320);
    c.fillStyle = "#d1cee7";
    centerFit(
      c,
      done
        ? tr(
            "在《留半首给你》里点「收一首」，输入上面的数字。",
            "Enter this code in Half a Song for You → Open a song.",
          )
        : tr(
            "点「收一首」，输入这串数字。蓝灯留给你。",
            "Use “Open a song” and enter the code. The blue lights are yours.",
          ),
      720,
      1821,
      "46px system-ui, sans-serif",
      1260,
    );
    stage.toBlob((blob) => {
      if (blob) download(blob, "png", "image/png", pictureCode);
      else
        message(
          tr(
            "没能生成图片，请用浏览器截屏。",
            "Image export failed. Try a screenshot.",
          ),
        );
    });
  }
  function keepFile() {
    download(offline(), "html", "text/html;charset=utf-8");
  }
  async function copy() {
    const input = get("code");
    input.focus();
    input.select();
    input.setSelectionRange(0, input.value.length);
    try {
      await navigator.clipboard.writeText(input.value);
      message(
        connected
          ? tr("谱号和链接一起复制好了。", "Copied the message, code and link.")
          : tr(
              "谱号已复制。对方也需要这个网页。",
              "Code copied. They’ll need this page too.",
            ),
      );
    } catch {
      message(
        tr(
          "已选中。长按或用键盘复制。",
          "Selected. Hold or use your keyboard to copy.",
        ),
      );
    }
  }
  async function sendFile() {
    if (!connected) return keepFile();
    if (!shareLink()) return copy();
    const title = hasLine(state.b)
      ? tr("我们写的那首歌", "Our Little Duet")
      : document.title;
    try {
      await navigator.share({
        text: letter(code(), lang),
        url: address(),
        title,
      });
    } catch (err) {
      if (err?.name !== "AbortError")
        message(
          tr(
            "没能打开分享菜单，请点复制。",
            "Sharing unavailable. Use Copy instead.",
          ),
        );
    }
  }
  function modal(kind) {
    stop();
    message("");
    const b = hasLine(state.b);
    for (const k of ["guide", "openForm", "parcel", "choices"])
      shown(k, k === kind);
    const intro = (tag, title, words) => {
      txt("corner", tag);
      txt("boxName", title);
      txt("description", words);
    };
    if (kind === "guide") {
      const origin = document.querySelector(
        'meta[name="source-code"]',
      )?.content;
      if (
        connected &&
        origin &&
        /^https:\/\/github\.com\/[a-z0-9-]+\/[a-z0-9-]+$/i.test(origin)
      ) {
        get("sourceLink").href = origin;
        txt("sourceLink", tr("源码和反馈 ↗", "Source and feedback ↗"));
        shown("sourceLink", true);
        get("printLink").href = zh() ? "./duet-zh.html" : "./duet-en.html";
        txt("printLink", tr("打印两张传歌卡 ↗", "Print two duet cards ↗"));
        shown("printLink", true);
      }
      intro(
        "TWILIGHT DUETS",
        tr("怎样一起写歌？", "How to write together"),
        tr("同一把琴，两个人轮着弹。", "One instrument. Two turns."),
      );
      const how = [
        tr(
          "1　从左往右划过橘灯。每列一拍，点同一列换音，点亮着的窗留个空拍。",
          "1　Slide across the windows from left to right, one note per column. Tap a lit window to leave a rest.",
        ),
        tr(
          "2　选「留给朋友」。也可以直接把手机递给对方。上半首会留着，对方只能改蓝灯。",
          "2　Choose Send half or pass the device. The first part stays in place. The next player edits only blue lights.",
        ),
        tr(
          "3　下半首高八度。点音名那行可以单独听。再听整首，把合奏送回去。",
          "3　The reply is one octave up. Tap a row of note names to hear it on its own. Play the full song and send it back.",
        ),
        tr(
          "方向键移动，空格开关。谱号和文件都可以转发，拿到的人能读谱。网页不收姓名，也不追踪播放。",
          "Use arrow keys and Space. Anyone with the link, code or file can read the score. No names or play tracking.",
        ),
        tr(
          "刷新前请保存。收到的谱只能在你这边变，改好后要由你发回。",
          "Save your edits before reloading. Changes stay on your device until you share them back.",
        ),
      ];
      get("guide")
        .querySelectorAll("p")
        .forEach((el, i) => (el.textContent = how[i]));
    }
    if (kind === "openForm") {
      intro(
        "INBOX",
        tr("收一首", "Open a song"),
        tr("贴上对方的整条消息也行。", "You can paste the whole message here."),
      );
      txt("readLabel", tr("邀请、谱号或链接", "Message, code or link"));
      get("read").value = "";
      get("read").placeholder = encode("12453402");
      txt("openSong", tr("打开", "Open"));
    }
    if (kind === "parcel") {
      const name = b
        ? tr("把完整的一首送出去", "Send both parts")
        : tr("给对方留八拍", "Leave eight beats");
      const local = b
        ? tr(
            "保存下面的网页，发给对方。用浏览器打开就能听合奏。",
            "Save the page below and send the file. Open it in a browser to hear both parts.",
          )
        : tr(
            "保存下面的网页，发给对方。用浏览器打开，蓝灯就归对方了。",
            "Save the page below and send the file. Open it in a browser to add the blue notes.",
          );
      const web = b
        ? tr("链接里有两个人的旋律。", "The link plays both parts.")
        : tr(
            "对方打开链接，就能点蓝灯。",
            "The link opens the blue part for your friend to play.",
          );
      intro(b ? "BOTH PARTS" : "YOUR TURN", name, connected ? web : local);
      txt(
        "codeLabel",
        connected
          ? tr("要发的消息", "What you’ll send")
          : tr(
              "对方也有这页？只发谱号就行。",
              "Already have the page? Just send the code.",
            ),
      );
      const field = get("code");
      field.rows = connected ? 6 : 1;
      field.value = connected
        ? letter(code(), lang) + "\n" + address()
        : address();
      field.scrollTop = 0;
      txt(
        "copy",
        connected
          ? tr("复制整条消息", "Copy message")
          : tr("复制谱号", "Copy code"),
      );
      shown("sendFile", !connected || shareLink());
      txt(
        "sendFile",
        !connected
          ? tr("保存接力网页", "Save song page")
          : tr("打开分享菜单", "Share…"),
      );
      shown("pass2", !b);
      txt("pass2", tr("在同一台设备上接着写", "Pass this device instead"));
      txt(
        "smallprint",
        !connected
          ? tr(
              "聊天软件可能拦下网页附件。对方也可以在「收一首」里输入谱号。",
              "Some chats block web attachments. On another copy of this page, enter the code under Open a song.",
            )
          : tr("拿到消息的人都能听。", "Anyone with this message can listen."),
      );
    }
    if (kind === "choices") {
      intro(
        "KEEPSAKES",
        b
          ? tr("把合奏带回家", "Keep the duet")
          : tr("存下这半首", "Save this part"),
        tr(
          "图片上有谱号，下次可以接着听。",
          "The postcard includes a code to reopen this song.",
        ),
      );
      fill("photo", tr("灯火明信片", "Postcard"));
      fill("audio", tr("原声和伴奏", "Song with backing"));
      fill("file", tr("可以送人的网页", "Playable file"));
      fill("punch", tr("15 音八音盒抄谱", "15-note box chart"));
      fill("keys", tr("分声部旋律", "Two melody channels"));
      txt(
        "adapt",
        tr(
          "抄谱和 MIDI 只含窗灯旋律。照谱转到机芯配套纸带上，同音间距按自己的机芯来。",
          "The chart and MIDI contain just the window notes. Use your own music box strips and check spacing for repeated notes.",
        ),
      );
    }
    box.showModal();
    if (kind === "parcel") {
      const field = get("code");
      field.style.height = "";
      if (connected) {
        field.style.height = "auto";
        field.style.height = field.scrollHeight + 2 + "px";
      }
      field.scrollTop = 0;
    }
    box.scrollTop = 0;
    if (kind === "openForm") get("read").focus();
  }

  function receive(mail) {
    const item = readMail(mail);
    if (!item) {
      message(
        tr(
          "没对上。只贴一串谱号试试，记得带末尾两位。两份不同的话先问问对方。",
          "Try one code, including the last two digits. If the codes differ, check with the sender.",
        ),
      );
      return false;
    }
    get("read").value = "";
    if (box.open) box.close();
    change(from(item));
    return true;
  }
  function pass() {
    if (box.open) box.close();
    if (state.role === "first" && hasLine(state.a))
      change({ ...state, role: "reply" });
    else if (state.role === "listen") change({ ...fresh(), a: state.b });
    else if (hasLine(state.b)) play("together");
    else change(fresh());
  }
  function undo() {
    if (history.length) change(history.pop(), false);
  }
  get("read").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing && !e.shiftKey) {
      e.preventDefault();
      get("openForm").requestSubmit();
    }
  });
  get("openForm").addEventListener("submit", (e) => {
    e.preventDefault();
    receive(get("read").value);
  });
  bind("language", () => {
    lang = zh() ? "en" : "zh";
    plain("");
    language();
  });
  bind("help", () => modal("guide"));
  bind("inbox", () => modal("openForm"));
  bind("quiet", () => {
    fixed = !fixed;
    controls();
  });
  box.addEventListener("close", () => {
    if (!box.open) get("read").value = "";
  });
  bind("close", () => box.close());
  bind("play", () => {
    if (song) stop();
    else play();
  });
  bind("leadA", () => play("first"));
  bind("leadB", () => play("second"));
  bind("undo", undo);
  bind("again", () => change(fresh()));
  bind("keep", () => modal("choices"));
  bind("send", () => modal("parcel"));
  bind("pass", pass);
  bind("pass2", pass);
  bind("copy", copy);
  bind("sendFile", sendFile);
  bind("photo", card);
  bind("file", keepFile);
  bind("audio", () =>
    download(wav(render(score(state.a, state.b))), "wav", "audio/wav"),
  );
  bind("punch", () =>
    download(
      paper(score(state.a, state.b), code(), lang),
      "svg",
      "image/svg+xml;charset=utf-8",
    ),
  );
  bind("keys", () =>
    download(midi(score(state.a, state.b)), "mid", "audio/midi"),
  );
  addEventListener("keydown", (e) => {
    if (
      !box.open &&
      e.key.toLowerCase() === "z" &&
      !e.shiftKey &&
      (e.ctrlKey || e.metaKey)
    ) {
      e.preventDefault();
      undo();
    } else if (!box.open && e.key === "Escape" && song) stop();
  });
  addEventListener("hashchange", () => {
    if (!location.hash) return;
    if (onlyLanguage()) {
      if (box.open) box.close();
      lang = onlyLanguage();
      language();
      return;
    }
    const incoming = readMail(location.hash);
    if (incoming?.lang) {
      lang = incoming.lang;
      language();
    }
    if (!receive(location.hash)) plain(get("status").textContent);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && (song || previews.size)) audioError();
    if (!document.hidden) refresh();
  });
  makeBoard();
  language();
  if (!found && source)
    plain(
      tr(
        "这串谱号没对上，请点「收一首」再试。",
        "Invalid code. Try Open a song.",
      ),
    );
}
