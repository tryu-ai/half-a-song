import { BLANK, PART } from "./score.mjs";

export const BUILDING = { x: 84, y: 315, w: 832, h: 460 };
export const COLORS = ["#ffd689", "#89f4e4"];

function seed(value = 196459) {
  let a = value;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

function pen(c) {
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  function grad(x1, y1, x2, y2, stops) {
    const g = c.createLinearGradient(x1, y1, x2, y2);
    for (const [p, k] of stops) g.addColorStop(p, k);
    return g;
  }
  const down = (y, h, colors) =>
    grad(
      0,
      y,
      0,
      y + h,
      colors.map((k, j) => [j / (colors.length - 1), k]),
    );
  function poly(a, k) {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
    c.closePath();
    c.fillStyle = k;
    c.fill();
  }
  function stroke(a, k, w = 1) {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
    c.strokeStyle = k;
    c.lineWidth = w;
    c.stroke();
  }
  function oval(x, y, w, h, k) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
    c.fillStyle = k;
    c.fill();
  }
  function glow(x, y, r, color, power = 0.57) {
    c.save();
    c.globalCompositeOperation = "lighter";
    const f = c.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, color);
    f.addColorStop(1, color + "00");
    c.globalAlpha *= power;
    rect(x - r, y - r, r * 2, r * 2, f);
    c.restore();
  }
  function cord(x, y, xx, yy, sag, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo((x + xx) * 0.5, (y + yy) * 0.5 + sag, xx, yy);
    c.stroke();
  }
  return { rect, grad, down, poly, stroke, oval, glow, cord };
}

function dawn(c) {
  const { rect, grad, poly, stroke, oval, glow } = pen(c);
  const rng = seed(77596743);
  const h = 320;
  rect(
    0,
    0,
    1000,
    h,
    grad(0, 0, 0, h, [
      [0, "#151947"],
      [0.26, "#443a87"],
      [0.48, "#9367a3"],
      [0.65, "#f68e94"],
      [0.77, "#ffba76"],
      [0.92, "#ffd58a"],
      [1, "#fea088"],
    ]),
  );
  glow(665, 227, 330, "#ff5428", 0.34);
  glow(815, 203, 275, "#ff5b12", 0.26);
  const x = 680,
    y = 174;
  glow(x, y, 116, "#ff7b31", 0.32);
  glow(x, y, 64, "#ffe797", 0.25);
  oval(
    x,
    y,
    42,
    42,
    grad(x, y - 43, x, y + 43, [
      [0, "#fffce0"],
      [0.58, "#ffe6ac"],
      [1, "#ffbe7f"],
    ]),
  );
  // A sky full of pinpricks, and two bright planets.
  for (let j = 0; j < 190; j++) {
    const px = rng() * 1000,
      py = 135 * rng() * rng();
    const r = rng();
    const ink = j % 5 ? "#fffce3" : "#9dd8ff";
    c.globalAlpha = (1 - py / 150) * (0.9 * r + 0.19);
    oval(px, py, 0.32 + 1.35 * r * r, 0.32 + 1.35 * r * r, ink);
    c.globalAlpha = 1;
  }
  for (const [xx, yy] of [
    [179, 62],
    [519, 44],
    [896, 32],
  ]) {
    glow(xx, yy, 21, "#ffb593", 0.28);
    stroke([xx - 4, yy, xx + 4, yy], "#fff9d9", 1.3);
    stroke([xx, yy - 6, xx, yy + 6], "#fff9d9", 1);
    oval(xx, yy, 1.9, 1.9, "#fffde5");
  }
  // Layered cloud banks, painted in ragged strips. The lit edge faces down.
  function cloud(cx, cy, w, t, high, low) {
    const m = [
      [-0.45, 0.22],
      [-0.33, 0.45],
      [-0.15, 0.88],
      [0.01, 0.69],
      [0.19, 0.36],
      [0.37, 0.18],
    ];
    const bottom = [
      [cx - w * 0.56, cy],
      [cx + w * 0.64, cy + t * 0.11],
    ];
    const outline = [];
    let bump = 0;
    for (let j = 0; j <= 128; j++) {
      const a = j / 128 - 0.5;
      const loft = Math.max(
        ...m.map(([p, u]) => u * Math.exp(-Math.pow((a - p) * 10, 2))),
      );
      bump = 0.76 * bump + (rng() - 0.5) * 0.062;
      outline.push(cx + w * a, cy + t * (bump - loft + Math.sin(a * 7) * 0.08));
    }
    poly(
      [...bottom[1], ...bottom[0], ...outline],
      grad(cx, cy - t, cx, cy + t * 0.04, [
        [0, high],
        [0.69, high],
        [1, low],
      ]),
    );
    for (let j = 0; j < 34; j++) {
      const l = rng() * 0.19 * w;
      const b = cx + (rng() - 0.5) * w * 1.14;
      const dy = cy + (rng() - 0.6) * 0.32 * t;
      poly(
        [b, dy, b + l * 0.25, dy - rng() * 2, b + l * 0.9, dy, b + l, dy + 1],
        j % 3 ? low : high,
      );
    }
  }
  cloud(55, 104, 442, 87, "#393475", "#e679a2");
  cloud(152, 131, 412, 51, "#644c97", "#ffaa9e");
  cloud(935, 117, 384, 75, "#503988", "#ff9c9b");
  cloud(522, 121, 158, 17, "#b770a2", "#ffaba0");
  cloud(374, 154, 404, 37, "#ad6a9c", "#ffb599");
  cloud(979, 158, 404, 46, "#995b8f", "#ffc891");
  cloud(630, 197, 332, 15, "#fbb188", "#ffda95");
  for (let j = 0; j < 45; j++) {
    const px = rng() * 1080 - 110,
      py = 66 + rng() * 110;
    const l = 6 + rng() ** 3 * 122;
    poly(
      [
        px,
        py,
        px + l * 0.71,
        py - rng() * 2,
        px + l,
        py,
        px + l * 0.55,
        py + 0.9,
      ],
      py < 100 ? "#f387b647" : "#ffcab993",
    );
  }
  // Fading mountain ridges.
  for (let j = 0; j < 3; j++) {
    const pts = [-2, 310];
    let rise = 0;
    for (let a = -2; a <= 1002; a += 2) {
      rise = 0.94 * rise + (rng() - 0.5) * 3;
      pts.push(
        a,
        177 +
          j * 21 +
          52 * Math.exp(-((a - 656) ** 2) / 213 ** 2) +
          17 * Math.sin(0.015 * a + j * 5) +
          9 * Math.sin(0.028 * a + j) +
          rise,
      );
    }
    poly([...pts, 1005, 311], ["#b25e89b8", "#934e82db", "#684678"][j]);
  }
  // Illuminated distant viaduct.
  stroke([465, 242, 876, 233], "#734874", 3);
  for (let i = 472; i < 889; i += 21) {
    rect(i, 242 - (i - 465) * 0.021, 3, 30, "#654576");
    rect(i, 238 - (i - 465) * 0.021, 2, 2, "#ffdb90");
  }
  // Windows in the far city.
  for (let j = 0; j < 3; j++) {
    for (let xx = -65; xx < 1040; ) {
      const width = 11 + rng() * 36;
      const center = 1 - Math.exp(-((xx - 645) ** 2 / 70000));
      const top =
        253 + 40 * j - (0.16 + 0.81 * center) * (21 + 100 * rng() ** 2);
      const side = width * (0.16 + 0.2 * rng());
      const ink = ["#63416a", "#413663", "#282650"][j];
      rect(xx, top, width, 562, ink);
      rect(xx, top - 1, width, 1, "#ffa0909c");
      rect(xx + width - side, top, side, 500, "#18174268");
      if (rng() < 0.72) rect(xx + width * 0.25, top - 8, width * 0.31, 9, ink);
      if (rng() < 0.2) {
        rect(xx + width * 0.3, top - 24, 1.55, 20, ink);
        oval(xx + width * 0.3, top - 23, 1.85, 1.85, "#ff8761");
      }
      for (let ix = xx + 3; ix < xx + width - 2; ix += 6) {
        for (let iy = top + 6; iy < Math.min(top + 470, 825); iy += 8) {
          if (rng() > 0.27) continue;
          const u = rng();
          rect(
            ix,
            iy,
            2.2 + rng() * 1.7,
            2.3,
            u > 0.75 ? "#ffe79e" : u > 0.23 ? "#ff957981" : "#aea9ff80",
          );
        }
      }
      xx += width + rng() * 8;
    }
  }
  // The two riverbanks.
  for (let x = -34; x < 1000; x += 962) {
    rect(x, 391, 88, 481, "#272146");
    for (let k = 0; k < 23; k++) {
      rect(x, 404 + k * 18, 84, 15, "#393261");
      for (let i = 0; i < 6; i++) {
        const p = rng();
        rect(
          x + i * 14 + 2,
          406 + k * 18,
          10,
          10,
          p < 0.6
            ? "#171c42"
            : p < 0.75
              ? "#bd7068"
              : p < 0.9
                ? "#ffc982"
                : "#6c87b2",
        );
      }
    }
  }
}

function roof(c) {
  const { rect, down, stroke, poly, oval, glow, cord } = pen(c);
  const rng = seed(3245);
  const dark = "#1c1b3c";
  function aerial(x, y, h) {
    rect(x - 1, y, 2, h, dark);
    stroke([x - 21, y + 21, x + 19, y + 5], dark, 1.8);
    for (let j = -2; j <= 2; j++) {
      const p = x + j * 8;
      const k = y + 13 - j * 3;
      stroke([p - 4, k - 4, p + 4, k + 4], dark, 2);
    }
  }
  function rail(l, r, y, h) {
    stroke([l, y - h, r, y - h], dark, 2.8);
    stroke([l, y - h + 5, r, y - h + 5], dark, 1.36);
    for (let i = l; i < r; i += 12) rect(i, y - h, 1.69, h, dark);
    rect(r - 2, y - h, 2, h, dark);
  }
  // Top terrace, lift, pipes, water tank and railings.
  rail(72, 476, 282, 23);
  rail(659, 932, 283, 26);
  aerial(334, 193, 85);
  aerial(186, 179, 53);
  aerial(887, 150, 124);
  rect(124, 231, 116, 56, down(232, 50, ["#392a51", "#231e42"]));
  rect(119, 227, 124, 7, dark);
  rect(122, 226, 122, 1.8, "#ec8974");
  rect(214, 228, 25, 53, "#191a38");
  rect(150, 249, 38, 27, "#18193a");
  for (let j = 0; j < 4; j++) rect(154, 251 + j * 6, 31, 1, "#453758");
  rect(204, 245, 7, 36, "#554066");
  rect(205, 245, 3, 36, dark);
  rect(218, 254, 11, 14, "#ffc378");
  glow(224, 261, 33, "#fd6c2a", 0.38);
  for (let i = 0; i < 3; i++) {
    const x = 281 + i * 44;
    rect(x, 260, 35, 21, "#211d40");
    oval(x + 11, 270, 7, 7, "#524261");
    oval(x + 11, 270, 5.5, 5.5, "#191737");
    rect(x + 26, 252, 4, 14, "#211d40");
  }
  const x = 799,
    t = 170,
    b = 247;
  rect(x - 21, t - 1, 7, -12, dark);
  poly([x - 48, t + 1, x, t - 16, x + 48, t + 1], dark);
  stroke([x - 48, t + 1, x, t - 16], "#ff9879", 2.5);
  rect(x - 1, t - 36, 2.5, 25, dark);
  rect(x - 42, t, 84, b - t, down(t, b - t, ["#33254b", "#262042"]));
  rect(x - 42, t, 3, b - t, "#da776e");
  rect(x + 15, t, 25, b - t, "#211d3c");
  for (let i = t + 7; i < b; i += 16) rect(x - 44, i, 88, 3, dark);
  rect(x - 46, b, 92, 5, dark);
  for (const xx of [x - 31, x + 24]) rect(xx, b, 6, 39, dark);
  stroke([x - 26, b + 5, x + 26, 280], dark, 3);
  stroke([x + 22, b + 5, x - 25, 280], dark, 3);
  stroke(
    [x + 32, 272, x + 32, t - 4, x + 41, t - 4, x + 41, 277],
    "#665070",
    2.6,
  );
  for (let i = t + 4; i < 275; i += 9) rect(x + 32, i, 9, 1.8, "#564362");
  // Power lines.
  for (const [x, y, h, s] of [
    [66, 101, 205, 1],
    [948, 136, 386, -1],
  ]) {
    poly([x - 3, y, x + 3, y, x + 6, y + h, x - 6, y + h], dark);
    for (let j = 0; j < 3; j++) {
      const a = y + 11 + j * 17;
      rect(x - 33, a, 65, 4, dark);
      for (let xx = x - 31; xx < x + 31; xx += 14) {
        rect(xx, a - 6, 4, 7, dark);
        rect(xx - 1, a - 4, 6, 1, dark);
      }
      stroke([x - 23, a, x, a + 18, x + 20, a], dark, 1.4);
    }
    rect(x - 7, y + 68, 14, 20, dark);
    rect(x + 4 * s, y + 64, 1.8, 58, "#bc6b75");
    cord(x, y + 12, x - 125 * s, y - 48, 31, dark, 2.5);
    cord(x + 18 * s, y + 12, x - 210 * s, y - 48, 40, dark, 1.6);
    cord(x - 18 * s, y + 48, x - 185 * s, y + 65, 18, dark, 2);
  }
  cord(43, 107, 927, 143, 113, "#241b40", 1.65);
  cord(77, 109, 941, 151, 132, "#211b40", 2);
  cord(90, 132, 329, 242, 68, dark, 2);
  cord(44, 147, 344, 276, 72, dark, 1.45);
  cord(799, 253, 943, 171, 68, dark, 2);
  // A short line of washing and a little collection of rooftop plants.
  rect(245, 229, 2.4, 55, dark);
  rect(379, 232, 2, 51, dark);
  cord(246, 229, 379, 232, 15, dark, 1.3);
  for (let j = 0; j < 6; j++) {
    const a = 257 + j * 18;
    const b = 232 + (a - 257) * 0.04 + 5 * Math.sin((j / 5) * Math.PI);
    const h = 13 + rng() * 10;
    poly(
      [a, b, a + 13, b + 0.4, a + 9, b + h - 2, a + 4, b + h + 1, a - 3, b + h],
      ["#3c284a", "#573752", "#462747", "#6a3956"][j % 4],
    );
    rect(a + 2, b - 3, 1.6, 6, dark);
  }
  for (let i = 0; i < 140; i++) {
    const a = 681 + rng() * 52;
    const b = 282 - rng() ** 3 * 16;
    stroke([699, 283, a, b], dark, 0.9);
    oval(a, b, 2 + rng() * 3, 2 + rng() * 3, dark);
  }
}
function cat(c, x, y, flip, size, ink, light) {
  c.save();
  c.translate(x, y);
  c.scale(flip * size, size);
  const { poly, oval, stroke } = pen(c);
  c.strokeStyle = ink;
  c.lineWidth = 6;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-6, -9);
  c.bezierCurveTo(-32, -11, -35, -1, -56, -12);
  c.bezierCurveTo(-60, -15, -61, -24, -56, -28);
  c.stroke();
  poly([-13, -20, -7, -50, 6, -52, 13, -28, 12, -2, -17, -2], ink);
  oval(-4, -14, 16, 16, ink);
  oval(3, -49, 14, 13, ink);
  poly([-10, -51, -11, -70, -1, -59, 7, -59, 17, -70, 16, -50], ink);
  stroke([-11, -62, -11, -70, -4, -62], light, 1.5);
  stroke([10, -62, 17, -70, 16, -57], light, 1.5);
  oval(10, -49, 2, 1.6, "#ffd694");
  stroke([-9, -38, 12, -37], light, 2.2);
  c.restore();
}

function wall(c) {
  const { rect, grad, down, stroke, oval, poly, glow, cord } = pen(c);
  const tile = seed(343059);
  const left = 61,
    right = 939;
  rect(
    left,
    282,
    878,
    524,
    grad(54, 288, 908, 799, [
      [0, "#473963"],
      [0.26, "#373464"],
      [0.74, "#353360"],
      [1, "#554266"],
    ]),
  );
  rect(935, 294, 19, 510, "#171b39");
  rect(951, 300, 3, 500, "#634963");
  for (let y = 290; y < 800; y += 17) {
    rect(62, y, 873, 1, "#2829526c");
    for (let x = 62 + (y % 2) * 15; x < 930; x += 34) {
      const h = tile();
      rect(
        x,
        y + 1,
        32,
        15,
        h < 0.27 ? "#4d487831" : h < 0.8 ? "#201c450f" : "#ac678013",
      );
      rect(x + 32, y, 1, 17, "#2020474b");
    }
  }
  rect(left, 284, 875, 39, down(294, 29, ["#161837", "#211b4700"]));
  for (const [y, h, k] of [
    [280, 4, "#e78f7d"],
    [283, 9, "#645075"],
    [291, 8, "#201a3d"],
    [298, 2, "#9b5873"],
  ]) {
    rect(49, y, 901, h, k);
  }
  for (const x of [66, 925]) {
    rect(x - 3, 300, 14, 470, "#191b3f");
    rect(x, 300, 7, 470, "#574472");
    rect(x, 300, 2.3, 470, "#95708a");
    for (let y = 309; y < 775; y += 69) rect(x - 2, y, 12, 4, "#201d42");
  }
  for (let row = 0; row < 5; row++) {
    const y = BUILDING.y + 92 * row + 46;
    rect(73, y + 41, 848, 5, "#202048");
    rect(73, y + 39, 848, 2, "#5f5081");
    for (let i = 0; i < PART; i++) {
      const x = BUILDING.x + 104 * i + 52;
      rect(x - 41, y - 39, 82, 76, "#242349");
      rect(x - 39, y - 37, 78, 72, "#665681");
      rect(x - 37, y - 35, 74, 69, "#141634");
      rect(x - 37, y - 35, 74, 7, "#13172b");
      rect(
        x - 32,
        y - 29,
        64,
        56,
        grad(x - 40, y - 25, x + 9, y + 30, [
          [0, "#514e77"],
          [0.38, "#324272"],
          [1, "#172142"],
        ]),
      );
      poly(
        [x + 7, y - 29, x + 27, y - 29, x - 10, y + 27, x - 30, y + 27],
        "#7b9dd622",
      );
      poly(
        [x + 31, y - 25, x + 31, y - 16, x + 2, y + 27, x - 4, y + 27],
        "#838fd51d",
      );
      for (let j = 0; j < 13; j++) {
        if (tile() < 0.37)
          rect(
            x + tile() * 60 - 30,
            y + 11 + tile() * 14,
            1.85,
            2,
            "#b296b35c",
          );
      }
      rect(x - 32, y - 12, 64, 3, "#171b3b");
      rect(x - 1.8, y - 29, 3.6, 56, "#141936");
      rect(x - 45, y + 31, 90, 8, "#191e41");
      rect(x - 45, y + 31, 90, 3, "#826283");
      rect(x - 36, y + 28, 72, 3, "#3d376a");
      if (tile() < 0.53) {
        rect(x - 33, y - 30, 66, 4, "#181b3c");
        for (let r = 0; r < 3; r++)
          rect(x - 31, y - 28 + r * 3, 62, 1.2, "#201d3f");
      }
    }
  }
  rect(60, 780, 881, 36, down(780, 36, ["#181838", "#191733"]));
  // Small street-side details are kept out of the playable panes.
  for (const xx of [0, 976]) {
    rect(xx - 2, 532, 42, 295, "#151831");
    for (let u = 0; u < 9; u++) {
      rect(xx, 539 + u * 29, 42, 19, "#312a55");
      rect(xx + 4, 543 + u * 29, 11, 12, tile() < 0.65 ? "#f69f6c" : "#442f55");
    }
  }
  cord(-13, 435, 67, 644, 60, "#14162c", 3);
  cord(-14, 400, 70, 618, 61, "#141632", 2);
  cord(945, 489, 1035, 571, 130, "#111432", 2);
  for (const x of [36, 966]) {
    const dir = x < 90 ? 1 : -1;
    stroke(
      [x, 814, x, 651, x + 12 * dir, 636, x + 32 * dir, 636],
      "#131830",
      5,
    );
    oval(x + 32 * dir, 641, 10, 4, "#ffd48e");
    glow(x + 32 * dir, 642, 51, "#ff7121", 0.37);
    glow(x + 32 * dir, 642, 15, "#ffc56a", 0.73);
    for (let i = 0; i < 830; i++) {
      const q = tile() * 125;
      oval(
        x - 48 * dir + tile() * 101 - 50,
        795 - q,
        1 + tile() * 6,
        1 + tile() * 6,
        q > 91 ? "#182044" : "#141835",
      );
    }
  }
}

function canal(c) {
  const { rect, poly, down, glow } = pen(c);
  const rng = seed(7654);
  rect(0, 789, 1000, 87, "#141937");
  for (let i = 0; i < 365; i++) {
    const x = rng() * 1000,
      y = 801 + rng() * 40;
    rect(
      x,
      y,
      rng() * 6,
      2 + rng() * 4,
      rng() < 0.53 ? "#ec8877ab" : "#416b97",
    );
  }
  rect(0, 852, 1000, 10, "#0f132d");
  rect(
    0,
    862,
    1000,
    138,
    down(862, 138, ["#392855", "#353168", "#212650", "#15193a"]),
  );
  for (let i = 0; i < 1500; i++) {
    const x = 1000 * rng(),
      y = 865 + 135 * rng(),
      w = 2 + (y - 850) * rng() * 0.28;
    const k = ["#0e143d60", "#9281d741", "#47a1c938", "#27225760"][i % 4];
    poly(
      [x, y, x + w * 0.33, y - 1, x + w * 1.1, y + 0.4, x + w * 0.09, y + 1.6],
      k,
    );
  }
  for (const x of [0, 60, 312, 627, 906, 959]) {
    glow(x, 869, 88, "#ff7a58", 0.13);
    for (let j = 0; j < 100; j++) {
      const u = rng();
      const y = 866 + u ** 2 * 130;
      const len = 4 + rng() * 15;
      rect(
        x - len * 0.5 + (rng() - 0.5) * (y - 808) * 0.43,
        y,
        len,
        1 + rng() * 2,
        rng() < 0.59 ? "#ff9c7099" : "#ec77ae5d",
      );
    }
  }
}
function lamp(c, x, y, i, row, who, level, split) {
  const { rect, poly, oval, glow, down, stroke } = pen(c);
  const gold = who === 0,
    shine = COLORS[who];
  const ink = gold ? "#723648" : "#23455f";
  const halo = gold ? "#ff952d" : "#48f4c6";
  const l = gold
    ? ["#ffa036", "#ffe398", "#f99143"]
    : ["#23bbc3", "#9dffe3", "#47c1d1"];
  if (!split || !who) glow(x, y, 78 + level * 34, halo, 0.32 + level * 0.44);
  else glow(x + 21, y, 57 + level * 34, halo, 0.28 + level * 0.32);
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.rect(split ? (gold ? -32 : 0) : -32, -29, split ? 32 : 64, 56);
  c.clip();
  rect(-32, -29, 64, 56, down(-29, 56, l));
  if (split) c.translate(gold ? -13 : 13, 0);
  const item = (i + row * 5 + who) % 5;
  const curt = gold ? "#cb584764" : "#11609b5d";
  poly([-32, -29, -15, -29, -22, -3, -27, 1, -21, 27, -32, 27], curt);
  poly([32, -29, 24, -29, 21, -18, 23, 4, 19, 27, 32, 27], curt);
  if (item === 0 || item === 3) {
    rect(-15, 19, 30, 3, ink);
    rect(-12, 22, 2, 7, ink);
    rect(8, 22, 2, 7, ink);
    rect(5, 8, 2, 12, ink);
    poly([-2, 9, 3, 0, 10, 0, 14, 9], ink);
    oval(6, 11, 3, 1.6, "#ffffce");
    glow(6, 12, 11, shine, 0.88);
    rect(-13, 16, 9, 2, ink);
    rect(-11, 13, 9, 2, ink);
  } else if (item === 1) {
    rect(-13, 12, 26, 14, ink);
    rect(-11, 14, 20, 11, l[2]);
    for (let j = -10; j < 8; j += 4) rect(j, 15 + (j % 3), 3, 10, ink);
    oval(2, 6.5, 4, 5, ink);
  } else if (item === 2) {
    rect(-17, 19, 34, 10, ink);
    for (let j = -10; j < 13; j += 4) rect(j, 9 + ((j + 19) % 7), 3.4, 11, ink);
    oval(1, 4, 5.5, 5.5, ink);
    stroke([1, 8, 2, 18], ink, 2);
  } else {
    poly([-5, 18, 6, 18, 4, 27, -3, 27], ink);
    for (const [a, b] of [
      [2, 1],
      [-7, 3],
      [10, 8],
      [-13, 9],
    ]) {
      stroke([0, 21, a, b], ink, 1.45);
      oval(a, b, 3, 5.5, ink);
    }
  }
  if (split) c.translate(gold ? 13 : -13, 0);
  rect(-32, -13, 64, 2.5, ink);
  rect(-2, -29, 4, 56, ink);
  rect(-32, 23, 64, 5, ink + "80");
  glow(0, -5, 43, shine, 0.19 + 0.37 * level);
  c.restore();
  rect(x + (split && who ? 0 : -34), y + 29, split ? 34 : 68, 2.25, shine);
  if (level > 0.02)
    glow(
      x + (split ? (who ? 14 : -14) : 0),
      y - 2,
      48 + level * 42,
      shine,
      0.27 * level,
    );
}
function express(c, x) {
  const { rect, stroke, oval, poly, glow, down } = pen(c);
  c.save();
  c.translate(x, 790);
  const dim = "#252044";
  for (let j = 0; j < 3; j++) {
    const b = -j * 213;
    const left = b - 210;
    poly(
      [
        left,
        51,
        left + 1,
        21,
        left + 7,
        8,
        b - 26,
        8,
        b - 8,
        15,
        b,
        44,
        b,
        57,
        left,
        57,
      ],
      down(8, 48, ["#a07087", "#824661", "#6e3457"]),
    );
    rect(left + 5, 12, 183, 8, "#bbb3b1");
    rect(left + 3, 18, 186, 21, "#2c2544");
    for (let i = 0; i < 10; i++) {
      const dx = left + 6 + i * 18.5;
      const h = i % 5 === 0;
      rect(dx, 20, h ? 10 : 15, 17, i === 3 || i === 8 ? "#ffaf6e" : "#ffdb89");
      if (h) rect(dx + 12, 18, 5, 40, "#422346");
      if ((i + j) % 3 !== 0) {
        oval(dx + 7, 30, 2.8, 3, dim);
        oval(dx + 7, 36, 4, 4, dim);
      }
      rect(dx, 35, 17, 3, "#b05b584d");
    }
    poly([b - 17, 18, b - 9, 18, b - 4, 36, b - 17, 36], dim);
    rect(left, 42, 206, 2, "#ffb18a");
    rect(left, 48, 210, 7, "#442347");
    rect(left, 54, 210, 7, "#101531");
    rect(left + 17, 4, 24, 6, dim);
    rect(left + 127, 4, 31, 6, dim);
    if (j === 1)
      stroke([left + 96, 8, left + 81, -4, left + 101, -12], dim, 2.5);
    if (j === 0) {
      glow(b, 43, 30, "#fdac62", 0.62);
      rect(b - 5, 42, 5, 4, "#fffce0");
    }
  }
  c.restore();
}
function bridge(c) {
  const { rect, stroke, poly, oval, glow } = pen(c);
  const k = "#0c112b";
  rect(0, 851, 1000, 13, k);
  rect(0, 845, 1000, 2, "#161632");
  for (let x = 2; x < 1000; x += 19) rect(x, 844, 2, 8, k);
  for (let x = 75; x <= 914; x += 211) {
    rect(x, 860, 37, 28, "#14132f");
    poly([x - 21, 862, x, 879, x + 37, 879, x + 57, 862], k);
  }
  for (let x = 57; x < 1030; x += 216) {
    rect(x, 790, 3, 70, k);
    rect(x - 3, 790, 8, 13, k);
    oval(x + 1, 790, 3, 4, "#ffca7b");
    glow(x + 1, 790, 19, "#ffa055", 0.48);
  }
  rect(0, 778, 1000, 1.8, k);
  stroke([0, 781, 179, 785, 379, 781, 580, 785, 778, 780, 1000, 786], k, 1.2);
  rect(0, 862, 1000, 4, "#5d4971");
}

function backdrop(size) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const b = c.getContext("2d", { alpha: false, willReadFrequently: true });
  b.scale(size / 1000, size / 1000);
  dawn(b);
  roof(b);
  wall(b);
  canal(b);
  // Static paper grain. Kept out of the per-frame animation.
  const bitmap = b.getImageData(0, 0, size, size),
    grain = seed(828);
  for (let i = 0; i < bitmap.data.length; i += 4) {
    const n = (grain() + grain() - 1) * 13;
    for (let j = i; j < i + 3; j++) bitmap.data[j] += n;
  }
  b.putImageData(bitmap, 0, 0);
  return c;
}

export function makeTown(canvas, size) {
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d", { alpha: false });
  const town = backdrop(size),
    w = BUILDING.w / PART,
    h = BUILDING.h / 5;
  const { rect, grad, stroke, oval, glow, cord } = pen(c);
  const dots = seed(13579);
  const motes = Array.from({ length: 56 }, () => [
    dots() * 1000,
    dots() * 980,
    dots() + 0.3,
  ]);
  return function paint(a, b, options = {}) {
    const {
      time = 0,
      step = null,
      flash = null,
      reply = false,
      cursor = null,
      hint = false,
      still = false,
    } = options;
    c.setTransform(size / 1000, 0, 0, size / 1000, 0, 0);
    c.drawImage(town, 0, 0, 1000, 1000);
    const t = still ? 1.4 : time;
    for (let i = 0; i < 3; i++) {
      const x =
        472 + i * 25 + Math.cos(i) * 12 + (((t * 11 + 115) % 1350) - 115);
      const y = 117 + 9 * Math.cos(x * 0.03) + i * 12;
      const flap = Math.sin(t * 4.1 + i) * 3.3;
      cord(x, y, x - 6, y + flap - 2, -4, "#282041", 2);
      cord(x, y, x + 7, y + flap - 2, -4, "#282041", 2);
    }
    cat(c, 529, 281, 1, 0.99, "#15162f", "#ffac67");
    if (reply || b !== BLANK) cat(c, 575, 281, -1, 0.84, "#242346", "#8cd4cf");
    for (let i = 0; i < PART; i++) {
      const x = BUILDING.x + w * (i + 0.5);
      const yFor = (n) => BUILDING.y + h * (5.5 - n);
      const active = step && step.i === i;
      const floors = [Number(a[i]), Number(b[i])];
      const split = floors[0] === floors[1];
      if (active) {
        const q =
          step.mask === 1 ? "#ffcb67" : step.mask === 2 ? "#80e1ef" : "#e8dfff";
        rect(
          x - w / 2,
          313,
          w,
          465,
          grad(0, 313, 0, 784, [
            [0, q + "32"],
            [0.5, q + "13"],
            [1, q + "31"],
          ]),
        );
        rect(x - w * 0.47, 305, w * 0.94, 5.5, q);
      } else rect(x - w * 0.44, 306, 0.88 * w, 3.5, "#171735");
      for (let hand = 0; hand < 2; hand++) {
        const floor = floors[hand];
        if (!floor) continue;
        const y = yFor(floor);
        const power =
          active && step.note[hand]
            ? 1 - step.progress * 0.75
            : flash && flash.i === i && flash.hand === hand
              ? flash.energy
              : 0;
        lamp(c, x, y, i, 5 - floor, hand, power, split);
        const angle = hand ? 1 : -1;
        const phase = hand + i * 5;
        c.globalAlpha = 0.65;
        for (let n = 0; n < 13; n++) {
          const l = 5 + 11 * (1 + Math.sin(phase + n * 7));
          rect(
            x + angle * 14 + Math.sin(n * 16 + phase + t * 0.9) * 31 - l * 0.5,
            872 + n * 8 + Math.cos(phase + 5 * n + t) * 2,
            l,
            2.2,
            COLORS[hand] + (n % 2 ? "82" : "b4"),
          );
        }
        c.globalAlpha = 1;
        if (power > 0.2 && !still) {
          const energy = (1 - power) * 1.25;
          for (let n = 0; n < 6; n++) {
            const xx = x + Math.cos(n * 64) * 36 * (1 + energy);
            const yy = y - 18 - (33 + n * 9) * energy;
            glow(xx, yy, 10, COLORS[hand], power * 0.45);
            oval(xx, yy, 1 + 2 * power, 1 + 2 * power, COLORS[hand]);
          }
        }
      }
      if (hint && i === 2 && !step) {
        const y = yFor(3);
        const phase = (1 + Math.cos(t * 3.4)) * 0.5;
        const col = reply ? COLORS[1] : COLORS[0];
        glow(x, y, 60, col, phase * 0.31);
        c.strokeStyle = col;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(x, y, 12 + phase * 8, 0, Math.PI * 2);
        c.stroke();
        oval(x, y, 5, 5, col);
      }
    }
    if (cursor) {
      const x = BUILDING.x + w * (cursor.i + 0.5),
        y = BUILDING.y + h * (5.5 - cursor.n);
      const col = reply ? COLORS[1] : COLORS[0];
      c.strokeStyle = col;
      c.lineWidth = 3;
      c.strokeRect(x - 42, y - 38, 84, 76);
    }
    // A slow train along the quay, even before the first note.
    express(c, (((t + 6.45) * 97) % 2350) - 158);
    bridge(c);
    for (const [u, v, s] of motes) {
      const x = u + 5 * Math.sin(v + t * s),
        y = v + 8 * Math.cos(u + t * s);
      if (x > 83 && x < 918 && y > 278 && y < 784) continue;
      const hot = Math.pow(0.5 + 0.5 * Math.sin(v + t * s * 1.6), 2);
      if (hot < 0.05) continue;
      c.globalAlpha = hot;
      glow(x, y, 8, "#ffab55", 0.68);
      oval(x, y, s * 2, s * 2, "#fff9be");
      c.globalAlpha = 1;
    }
  };
}
