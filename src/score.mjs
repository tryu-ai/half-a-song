/** Five natural notes. A window number is a floor counted from the bottom. */
export const SCALE = [0, 2, 4, 7, 9];
export const LETTER = ["C", "D", "E", "G", "A"];
export const TICK = 0.54;
export const LEAD = 0.08;
export const RATE = 44100;
export const PART = 8;
export const BLANK = "00000000";
export const SAMPLE = ["12354032", "53203231"];
export const LETTER_ROWS = [0, 1, 2, 4, 5];

export function hasLine(line) {
  return typeof line === "string" && /^[0-5]{8}$/.test(line) && line !== BLANK;
}

// Mod 97 catches every single digit substitution, including 0 (a rest).
function check(digits) {
  let n = 1;
  for (const d of digits) n = (10 * n + Number(d)) % 97;
  return String(n).padStart(2, "0");
}
export function encode(a, b = BLANK) {
  if (!hasLine(a) || (b !== BLANK && !hasLine(b)))
    throw new TypeError("Invalid part");
  const d = a + (b === BLANK ? "" : b);
  return d.match(/.{4}/g).join("-") + "-" + check(d);
}
export function unpack(code) {
  if (typeof code !== "string" || code.length > 48) return null;
  const packed = code.replace(/[\s-]/g, "");
  if (!/^(?:[0-5]{8}){1,2}[0-9]{2}$/.test(packed)) return null;
  const d = packed.slice(0, -2);
  if (check(d) !== packed.slice(-2)) return null;
  const a = d.slice(0, PART),
    b = d.slice(PART);
  if (!hasLine(a) || (b && !hasLine(b))) return null;
  return [a, b || BLANK];
}
// Text travels separately from the link in some share targets.
export function letter(code, lang) {
  const notes = unpack(code);
  if (!notes || !["zh", "en"].includes(lang))
    throw new TypeError("Invalid song");
  const whole = hasLine(notes[1]);
  const invitation =
    lang === "zh"
      ? whole
        ? "听听看，最后两遍是我们一起弹的。"
        : "我点了橘灯，蓝灯留给你。写完发回来听听？"
      : whole
        ? "Listen for us playing together at the end."
        : "I lit the amber windows. Add blue and send it back?";
  const help =
    lang === "zh"
      ? "没亮灯？把这段贴进「收一首」。谱号 "
      : "No lights? Paste this into “Open a song”. Code ";
  return invitation + "\n" + help + code;
}

// Extract just this app's melody. Never navigate to pasted content.
export function readMail(value) {
  if (typeof value !== "string" || value.length > 768) return null;
  const v = value.trim();
  const hash = v.match(/^(?:https?:\/\/[^\s#]+)?#(zh|en)=([0-9-]+)$/);
  const pair = unpack(hash ? hash[2] : v);
  if (pair) return { a: pair[0], b: pair[1], lang: hash ? hash[1] : null };

  // Accept the printed invitation with its URL intact, stripped of
  // its fragment, or dropped. Never choose between conflicting scores.
  const note = v.match(
    /^(.*?)([0-5]{4}-[0-5]{4}(?:-[0-5]{4}-[0-5]{4})?-[0-9]{2})(?:\s*(https:\/\/[^\s#]+)(#[^\s]*)?)?$/s,
  );
  if (!note) return null;
  const [, words, code, , tail] = note;
  const notes = unpack(code);
  if (!notes) return null;
  // The first line is personal. Recognize the printed recovery line,
  // ignore the greeting and reject other links or a second possible score.
  const normalize = (s) => s.replace(/\s+/g, "");
  const body = normalize(words + code);
  if (
    /[<>#]|:\/\/|(?:javascript|data):/i.test(words) ||
    words.replace(/\D/g, "").length >= 10
  )
    return null;
  for (const lang of ["zh", "en"]) {
    const recovery = letter(code, lang).split("\n")[1];
    if (!body.endsWith(normalize(recovery))) continue;
    if (tail && tail !== "#" && tail !== "#" + lang + "=" + code) return null;
    return { a: notes[0], b: notes[1], lang };
  }
  return null;
}
export function put(line, i, n) {
  if (
    !/^[0-5]{8}$/.test(line) ||
    !Number.isInteger(i) ||
    i < 0 ||
    i >= PART ||
    !Number.isInteger(n) ||
    n < 0 ||
    n > 5
  )
    throw new RangeError("No such window");
  return line.slice(0, i) + n + line.slice(i + 1);
}
// Fill skipped columns during a fast swipe. Staying in one column moves its note.
export function trace(line, x0, y0, x1, y1) {
  if (x0 === x1) return put(line, x1, y1);
  const step = Math.sign(x1 - x0);
  for (let x = x0 + step; x !== x1 + step; x += step) {
    const y = Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
    line = put(line, x, y);
  }
  return line;
}
export function tone(hand, n) {
  if (n === 0) return null;
  if (![0, 1].includes(hand) || ![1, 2, 3, 4, 5].includes(n))
    throw new RangeError("Pitch outside scale");
  return 60 + 12 * hand + SCALE[n - 1];
}
// Every light in the voices refers to a note chosen on the board.
// The instrumental backing is added separately. Do not invent notes to fill rests.
export function score(a, b = BLANK, mode = "song") {
  if (!hasLine(a) || (b !== BLANK && !hasLine(b)))
    throw new TypeError("Invalid music");
  if (
    !["song", "first", "together", "second"].includes(mode) ||
    (b === BLANK && ["second", "together"].includes(mode))
  )
    throw new TypeError("Invalid arrangement");
  const list =
    mode === "first"
      ? [1]
      : mode === "second"
        ? [2]
        : mode === "together"
          ? [3]
          : b === BLANK
            ? [1]
            : [1, 2, 3, 3];
  const steps = [];
  const voices = [];
  for (let k = 0; k < list.length; k++) {
    for (let i = 0; i < PART; i++) {
      const j = steps.length,
        mask = list[k],
        at = LEAD + j * TICK;
      const step = { at, i, mask, round: k, note: [0, 0] };
      for (const h of [0, 1]) {
        const n = Number((h ? b : a)[i]);
        if (n && mask & (1 << h)) {
          voices.push({ hand: h, pitch: tone(h, n), floor: n, at, beat: j });
          step.note[h] = n;
        }
      }
      steps.push(step);
    }
  }
  const length = LEAD + steps.length * TICK;
  return {
    steps,
    voices,
    length,
    seconds: length + (steps.length === PART ? 1.48 : 2.52),
  };
}
export function atTime(sheet, time) {
  if (!sheet || time < LEAD) return null;
  const beat = (time - LEAD) / TICK;
  const j = Math.floor(beat + 1e-9);
  if (j >= sheet.steps.length) return null;
  return { ...sheet.steps[j], index: j, progress: Math.max(0, beat - j) };
}
