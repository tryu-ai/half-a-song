import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  score,
  atTime,
  encode,
  unpack,
  readMail,
  letter,
  put,
  trace,
  BLANK,
  SAMPLE,
  TICK,
  LEAD,
  RATE,
} from "../src/score.mjs";
import { wav, render } from "../src/tines.mjs";
import { paper, midi } from "../src/paper.mjs";
import { pack } from "../build.mjs";
import { hosted } from "../pages.mjs";

test("one opening, one unique spelling per code, including leading rests", () => {
  for (let n = 1; n < 6 ** 8; n++) {
    const a = n.toString(6).padStart(8, "0");
    const c = encode(a);
    const [u, v] = unpack(c);
    if (u !== a || v !== BLANK) throw Error(a);
  }
  assert.throws(() => encode(BLANK));
  assert.throws(() => encode("12345670"));
  assert.deepEqual(unpack(encode(...SAMPLE)), SAMPLE);
});
test("first or full, one wrongly transcribed digit is never another valid code", () => {
  for (const [a, b] of [
    [SAMPLE[0]],
    SAMPLE,
    ["00000001", "11111111"],
    ["55555555", "55555555"],
  ]) {
    const d = encode(a, b).replaceAll("-", "");
    for (let k = 0; k < d.length; k++)
      for (const replacement of "0123456789") {
        if (d[k] === replacement) continue;
        assert.equal(
          unpack(d.slice(0, k) + replacement + d.slice(k + 1)),
          null,
        );
      }
  }
});
test("read short form, deep link, or reject; never interpret markup", () => {
  const first = encode(SAMPLE[0]),
    full = encode(...SAMPLE);
  assert.deepEqual(readMail(first.replaceAll("-", " ")), {
    a: SAMPLE[0],
    b: BLANK,
    lang: null,
  });
  assert.deepEqual(readMail("https://example.org/#zh=" + full), {
    a: SAMPLE[0],
    b: SAMPLE[1],
    lang: "zh",
  });
  for (const s of [
    undefined,
    null,
    {},
    12,
    BLANK,
    "  ",
    "#oops=" + first,
    first + "!",
    "https://example.org/" + first,
    "#en=" + full + "#en=" + full,
    "<img>",
    first + "0",
    first.repeat(1000),
  ])
    assert.equal(readMail(s), null);
});
test("swiping both ways fills skipped beats and keeps rests in unused beats", () => {
  assert.equal(trace("10000000", 0, 1, 7, 5), "12233445");
  assert.equal(trace("00000005", 7, 5, 0, 1), "12233445");
  assert.equal(trace("00100000", 2, 1, 2, 4), "00400000");
  assert.equal(put("00100000", 2, 0), BLANK);
  assert.throws(() => put(BLANK, 8, 3));
});
test("a duet always has the two actual 8-beat solos and both lines twice", () => {
  const s = score(...SAMPLE);
  assert.equal(s.steps.length, 32);
  assert.equal(s.seconds, 19.88);
  assert.deepEqual(
    s.steps.map((a) => a.mask).join(""),
    "11111111222222223333333333333333",
  );
  for (let j = 0; j < 32; j++) {
    const s1 = s.steps[j];
    for (let h = 0; h < 2; h++) {
      const n = Number(SAMPLE[h][j % 8]);
      assert.equal(s1.note[h], j >= 16 || h === Math.floor(j / 8) ? n : 0);
    }
    assert.equal(atTime(s, LEAD + TICK * j).index, j);
    assert.equal(atTime(s, LEAD + TICK * (j + 0.99)).index, j);
  }
  assert.equal(atTime(s, 0), null);
  assert.equal(atTime(s, s.length), null);
  assert.equal(score("50000000").voices.length, 1);
  assert.equal(score(...SAMPLE, "together").steps.length, 8);
  assert.throws(() => score(BLANK));
});
test("audio file is stereo 44.1 kHz, has no DC jump into silence and retains empty beats", () => {
  for (const pair of [
    SAMPLE,
    ["11111111", "11111111"],
    ["55555555", "55555555"],
    ["00000001", "00000001"],
  ]) {
    const s = score(...pair);
    const a = render(s);
    assert.equal(a.length, 2);
    for (const lane of a) {
      let peak = 0;
      for (const v of lane) peak = Math.max(peak, Math.abs(v));
      assert.ok(peak > 0.12 && peak < 0.928);
      assert.equal(lane.length, Math.round(RATE * s.seconds));
      assert.equal(lane[0], 0);
      assert.ok(Math.abs(lane.at(-1)) < 0.0001);
    }
    const b = Buffer.from(wav(a));
    assert.equal(b.toString("ascii", 0, 4), "RIFF");
    assert.equal(b.length, b.readUInt32LE(4) + 8);
    assert.equal(b.readUInt16LE(22), 2);
    assert.equal(b.readUInt32LE(24), RATE);
    assert.equal(b.readUInt32LE(40), a[0].length * 4);
  }
  const c = render(score("00000001"), false);
  assert.ok(
    c[0].slice(0, Math.round((LEAD + 7 * TICK) * RATE)).every((n) => n === 0),
  );
});
test("the two colours of every punched beat correspond to the correct octave on a 15-note C scale", () => {
  const s = score(...SAMPLE);
  const xml = paper(s, encode(...SAMPLE), "zh");
  const marks = Array.from(
    xml.matchAll(
      /<circle cx="(\d+)" cy="(\d+)" r="11"|rotate\(45 (\d+) (\d+)\)/g,
    ),
    (m) => ({ x: Number(m[1] || m[3]), y: Number(m[2] || m[4]), h: !!m[3] }),
  );
  assert.equal(marks.length, s.voices.length);
  for (let j = 0; j < marks.length; j++) {
    const { x, y, h } = marks[j],
      v = s.voices[j];
    assert.equal((x - 149) / 44, v.beat);
    const idx = 14 - (y - 264) / 31;
    assert.equal(
      60 + [0, 2, 4, 5, 7, 9, 11][idx % 7] + 12 * Math.floor(idx / 7),
      v.pitch,
    );
    assert.equal(Number(h), v.hand);
  }
});
test("parse back both MIDI channels, note-on ticks, rests and track boundaries", () => {
  for (const pair of [SAMPLE, ["00003000"], ["11111111", "11111111"]]) {
    const s = score(...pair);
    const buf = Buffer.from(midi(s));
    assert.equal(buf.toString("ascii", 0, 4), "MThd");
    assert.equal(buf.readUInt16BE(12), 480);
    assert.equal(buf.readUInt32BE(18), buf.length - 22);
    let k = 22,
      total = 0;
    const tones = [];
    const on = new Set();
    while (k < buf.length) {
      let dt = 0,
        b;
      do {
        b = buf[k++];
        dt = (dt << 7) + (b & 127);
      } while (b & 128);
      total += dt;
      const typ = buf[k++];
      if (typ === 255) {
        const ctl = buf[k++],
          n = buf[k++];
        if (ctl === 81) assert.equal(buf.readUIntBE(k, n), TICK * 1e6);
        else assert.equal(ctl, 47);
        k += n;
      } else if ((typ & 240) === 192) {
        k++;
      } else {
        const pitch = buf[k++],
          vel = buf[k++],
          h = typ & 15;
        const name = h + "-" + pitch;
        if ((typ & 240) === 144) {
          tones.push([total / 480, h, pitch]);
          assert.ok(vel > 0 && !on.has(name));
          on.add(name);
        } else {
          assert.ok(on.has(name));
          on.delete(name);
        }
      }
    }
    assert.equal(total, s.steps.length * 480);
    assert.equal(on.size, 0);
    assert.deepEqual(
      tones,
      s.voices.map((v) => [v.beat, v.hand, v.pitch]),
    );
  }
});
test("standalone is reproducible from the explicit source list", () => {
  const text = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.equal(text, pack());
  assert.equal((text.match(/<\/script>/g) || []).length, 1);
  assert.doesNotMatch(
    text,
    /\.localStorage|new WebSocket|navigator\.sendBeacon|fetch\(|profile@|\/Users\/|example\.org|外链/,
  );
  assert.equal(!!text.match(/connect-src 'none'/), true);
  assert.equal(!!text.match(/[\r\n]import /), false);
});

test("read a message even if the app that carried it dropped the link fragment", () => {
  const host = "https://music.example.org/duet/";
  const other = encode("32100005");
  for (const lang of ["en", "zh"]) {
    for (const [a, b] of [
      [SAMPLE[0], BLANK],
      SAMPLE,
      ["00001000", "00010000"],
    ]) {
      const code = encode(a, b);
      const text = letter(code, lang);
      const hash = "#" + lang + "=" + code;
      const rest = "#" + (lang === "en" ? "zh" : "en") + "=" + code;
      for (const tail of ["", host, host + "#", host + hash]) {
        for (const sep of [" ", "\n", "\r\n", ""]) {
          const v = text.split("\n").concat(tail).join(sep);
          assert.deepEqual(readMail(v), { a, b, lang });
        }
      }
      const line = text.split("\n")[1];
      for (const prefix of [
        "❄️ 12.21",
        "For last night’s snow.",
        "第六拍你猜？",
        "",
      ]) {
        for (const v of [text, line]) {
          for (const suffix of ["", "\n" + host, "\n" + host + hash]) {
            assert.deepEqual(readMail(prefix + "\n" + v + suffix), {
              a,
              b,
              lang,
            });
          }
        }
      }
      for (const v of [
        other,
        other.replaceAll("-", " "),
        code,
        text,
        "https://example.org",
        "javascript:bad",
        "<br>",
        hash,
      ])
        assert.equal(readMail(v + "\n" + line), null);
      for (const tail of [
        host + hash + other,
        host + rest,
        host + "#" + lang + "=" + other,
        other,
        host + "#xx",
        host + hash + " " + host,
        text,
        "<b>",
        "javascript:alert(0)",
      ]) {
        assert.equal(readMail(text + "\n" + tail), null);
      }
      assert.equal(
        readMail(text.replace(code, other) + "\n" + host + hash),
        null,
      );
      assert.equal(readMail(text + host.repeat(40)), null);
    }
  }
  assert.throws(() => letter("999", "en"));
  assert.throws(() => letter(other, "xx"));
});

test("the public preview is fixed and offline copies have no public metadata", () => {
  const page = readFileSync(
    new URL("../docs/index.html", import.meta.url),
    "utf8",
  );
  const name = page.match(
    /<meta name="source-code" content="https:\/\/github\.com\/([a-zA-Z0-9-]+)\/([a-zA-Z0-9-]+)">/,
  );
  assert.ok(name);
  assert.equal(page, hosted(name[1], name[2]));
  assert.ok(page.includes(name[1] + ".github.io/" + name[2] + "/duet.jpg"));
  assert.throws(() => hosted("<>", "app"));
  for (const clean of [pack(), pack(encode(...SAMPLE), "en")]) {
    assert.doesNotMatch(clean, /og:image|https:\/\/github|github\.io/);
  }
});

test("each printable card starts two people on an empty score", () => {
  for (const lang of ["en", "zh"]) {
    const page = readFileSync(
      new URL("../docs/duet-" + lang + ".html", import.meta.url),
      "utf8",
    );
    const groups = page.split('<svg viewBox="0 0 1072 690"');
    assert.equal(groups.length, 3);
    assert.ok(groups[0].includes("/#" + lang + '"'));
    assert.doesNotMatch(page, /[?&]utm_|#(zh|en)=|<iframe|<script|<img|<form/);
    for (const card of groups.slice(1)) {
      const cells = [
        ...card.matchAll(
          /data-part="([01])" data-step="([0-7])" data-note="([1-5])"/g,
        ),
      ].map((m) => m.slice(1).join(""));
      assert.equal(cells.length, 80);
      assert.equal(new Set(cells).size, 80);
    }
  }
});
