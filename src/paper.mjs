import { PART, LETTER_ROWS, TICK } from "./score.mjs";

// A score to read by eye. Physical hole placement depends on the mechanism.
export function paper(sheet, code, lang) {
  const zh = lang === "zh",
    count = sheet.steps.length;
  const clr = ["#a3431e", "#036d72"];
  const words = (z, e) => (zh ? z : e);
  const parts = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="277mm" height="180mm" viewBox="0 0 1662 1080">',
    "<title>" +
      words(
        "留半首给你 · 手摇八音盒抄谱",
        "Half a Song for You · music box score",
      ) +
      "</title>",
    '<rect width="1662" height="1080" rx="12" fill="#fffaf0"/>',
    '<g font-family="system-ui, sans-serif" fill="#23213b">',
  ];
  const label = (
    x,
    y,
    s,
    text,
    anchor = "start",
    color = "#25253a",
    weight = 450,
  ) =>
    parts.push(
      '<text x="' +
        x +
        '" y="' +
        y +
        '" text-anchor="' +
        anchor +
        '" font-size="' +
        s +
        '" font-weight="' +
        weight +
        '" fill="' +
        color +
        '">' +
        text +
        "</text>",
    );
  const seg = (x, y, xx, yy, k, w = 1) =>
    parts.push(
      '<path d="M' +
        x +
        " " +
        y +
        "L" +
        xx +
        " " +
        yy +
        '" stroke="' +
        k +
        '" stroke-width="' +
        w +
        '"/>',
    );
  label(
    76,
    87,
    46,
    words("留半首给你", "Half a Song for You"),
    "start",
    "#25253a",
    680,
  );
  label(1584, 83, 28, code, "end", "#514f67", 540);
  label(
    75,
    144,
    25,
    words(
      "15 音 · 照着抄到自己的纸带上  /  左起，每列一拍",
      "15 notes · Copy onto your own strip. Read left to right, one beat per column.",
    ),
  );
  const dx = 44,
    dy = 31,
    y0 = 264,
    x0 = (1662 - count * dx) / 2;
  for (let j = 0; j < count; j += PART) {
    const x = x0 + j * dx;
    const idx = sheet.steps[j].mask - 1;
    const s = zh ? ["上半首", "下半首", "合奏"] : ["Opening", "Reply", "Both"];
    label(
      x + 4 * dx,
      211,
      24,
      s[idx] + (j === 24 ? words(" · 再一遍", " · again") : ""),
      "middle",
      clr[idx] || "#323044",
      630,
    );
    parts.push(
      '<rect x="' +
        x +
        '" y="' +
        (y0 - 15) +
        '" width="' +
        PART * dx +
        '" height="' +
        15 * dy +
        '" fill="' +
        ["#ffeddd", "#e1f3ee", "#f0ebf8", "#f4f0f7"][j / PART] +
        '"/>',
    );
  }
  for (let k = 0; k < 15; k++) {
    const y = y0 + (14 - k) * dy;
    const letter = "CDEFGAB"[k % 7] + (4 + Math.floor(k / 7));
    label(x0 - 18, y + 7, 19, letter, "end", "#44425b", 620);
    label(x0 + count * dx + 18, y + 7, 19, letter, "start", "#44425b", 620);
    seg(x0, y, x0 + count * dx, y, "#bdb6b6", k % 7 === 0 ? 2.3 : 1.1);
  }
  for (let k = 0; k <= count; k++) {
    const x = x0 + dx * k;
    seg(
      x,
      y0 - 16,
      x,
      y0 + 14 * dy + 16,
      k % 8 === 0 ? "#6a6175" : "#bbb4bc",
      k % 8 === 0 ? 2 : 1,
    );
    if (k < count)
      label(x + dx * 0.5, 750, 20, k + 1, "middle", "#4b434f", 560);
  }
  for (const { hand, floor, beat } of sheet.voices) {
    const x = x0 + dx * (beat + 0.5),
      y = y0 + dy * (14 - LETTER_ROWS[floor - 1] - 7 * hand);
    if (hand)
      parts.push(
        '<rect x="' +
          (x - 9) +
          '" y="' +
          (y - 9) +
          '" width="18" height="18" fill="' +
          clr[1] +
          '" transform="rotate(45 ' +
          x +
          " " +
          y +
          ')"/>',
      );
    else
      parts.push(
        '<circle cx="' + x + '" cy="' + y + '" r="11" fill="' + clr[0] + '"/>',
      );
  }
  label(77, 824, 24, words("●  上半首", "●  Opening"), "start", clr[0], 600);
  label(328, 824, 24, words("◆  下半首", "◆  Reply"), "start", clr[1], 600);
  label(
    612,
    824,
    23,
    words(
      "两点同列一起响，空列等一拍。只有窗灯的旋律，省去伴奏。",
      "Play dots in one column together. Empty columns rest. Melody only.",
    ),
  );
  seg(77, 866, 1582, 866, "#bca8a4", 1.5);
  label(
    76,
    927,
    26,
    words(
      "先对照机芯，找到最低的 C，往上数到第三个 C。相邻两列的距离按机芯允许的最短同音间距留足。",
      "Use a 15-note C major box. Match its low C first. Leave room for repeated notes to sound.",
    ),
  );
  label(
    76,
    980,
    24,
    words(
      "这张图只供读谱。请在机芯配套纸带上标记和打孔，按自己机芯的走纸方向和音位排列。",
      "This is a chart. Transfer the notes to the strip for your mechanism, following its feed direction and pitch order.",
    ),
  );
  parts.push("</g></svg>");
  return parts.join("\n");
}

function vlq(n) {
  const a = [n & 127];
  while ((n >>= 7)) a.unshift((n & 127) | 128);
  return a;
}
// Format 0 file with channels 1 and 2. One column is one quarter note.
export function midi(sheet) {
  const quarter = Math.round(TICK * 1000000);
  const events = [
    [0, 0, 255, 81, 3, quarter >> 16, (quarter >> 8) & 255, quarter & 255],
    [0, 0, 192, 10],
    [0, 0, 193, 9],
  ];
  for (const { hand, pitch, beat } of sheet.voices) {
    events.push(
      [beat * 480, 2, 144 + hand, pitch, 86],
      [beat * 480 + 395, 1, 128 + hand, pitch, 0],
    );
  }
  events.push([sheet.steps.length * 480, 3, 255, 47, 0]);
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const track = [];
  let prev = 0;
  for (const [at, , ...data] of events) {
    track.push(...vlq(at - prev), ...data);
    prev = at;
  }
  return new Uint8Array([
    77,
    84,
    104,
    100,
    0,
    0,
    0,
    6,
    0,
    0,
    0,
    1,
    1,
    224,
    77,
    84,
    114,
    107,
    0,
    0,
    track.length >> 8,
    track.length & 255,
    ...track,
  ]);
}
