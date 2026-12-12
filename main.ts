// fridge-at-3am — one PNG, drawn pixel by pixel with the Node standard library.
// The leftovers hold their 3 a.m. meeting, the milk stands guard,
// and the cake pretends it was never touched.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;
const px = new Uint8ClampedArray(W * H * 4);

type Col = [number, number, number];

function blend(x: number, y: number, c: Col, a = 1): void {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 4;
  px[i] = px[i] * (1 - a) + c[0] * a;
  px[i + 1] = px[i + 1] * (1 - a) + c[1] * a;
  px[i + 2] = px[i + 2] * (1 - a) + c[2] * a;
  px[i + 3] = 255;
}
function box(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void): void {
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++)
    for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.ceil(x1)); x++) fn(x, y);
}
function rect(x: number, y: number, w: number, h: number, c: Col, a = 1): void {
  box(x, y, x + w, y + h, (X, Y) => blend(X, Y, c, a));
}
function rrect(x: number, y: number, w: number, h: number, r: number, c: Col, a = 1): void {
  box(x, y, x + w, y + h, (X, Y) => {
    const dx = Math.max(x + r - X, 0, X - (x + w - r));
    const dy = Math.max(y + r - Y, 0, Y - (y + h - r));
    if (dx * dx + dy * dy <= r * r) blend(X, Y, c, a);
  });
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: Col, a = 1): void {
  box(cx - rx, cy - ry, cx + rx, cy + ry, (X, Y) => {
    const d = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2;
    if (d <= 1) blend(X, Y, c, a * Math.min(1, (1 - d) * 14 + 0.25));
  });
}
function circle(cx: number, cy: number, r: number, c: Col, a = 1): void {
  ellipse(cx, cy, r, r, c, a);
}
function line(x0: number, y0: number, x1: number, y1: number, w: number, c: Col, a = 1): void {
  const len2 = (x1 - x0) ** 2 + (y1 - y0) ** 2 || 1;
  box(Math.min(x0, x1) - w, Math.min(y0, y1) - w, Math.max(x0, x1) + w, Math.max(y0, y1) + w, (X, Y) => {
    let t = ((X - x0) * (x1 - x0) + (Y - y0) * (y1 - y0)) / len2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(X - (x0 + t * (x1 - x0)), Y - (y0 + t * (y1 - y0)));
    if (d <= w / 2) blend(X, Y, c, a * Math.min(1, w / 2 - d + 0.6));
  });
}
function poly(pts: [number, number][], c: Col, a = 1): void {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  box(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (X, Y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if (yi > Y !== yj > Y && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) blend(X, Y, c, a);
  });
}
function glow(cx: number, cy: number, r: number, c: Col, strength: number): void {
  box(cx - r, cy - r, cx + r, cy + r, (X, Y) => {
    const d = Math.hypot(X - cx, Y - cy) / r;
    if (d < 1) blend(X, Y, c, strength * (1 - d) ** 2);
  });
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Col, b: Col, t: number): Col =>
  [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------- night kitchen ----------
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const t = y / H;
    const wall = mix([13, 18, 38], [8, 10, 24], t);
    const i = (y * W + x) * 4;
    px[i] = wall[0]; px[i + 1] = wall[1]; px[i + 2] = wall[2]; px[i + 3] = 255;
  }
}
// faint wall tiles
for (let gx = 0; gx < W; gx += 86) rect(gx, 0, 2, 820, [30, 40, 70], 0.35);
for (let gy = 0; gy < 820; gy += 86) rect(0, gy, W, 2, [30, 40, 70], 0.3);
// floor
rect(0, 838, W, H - 838, [16, 15, 30]);
for (let gx = -200; gx < W + 200; gx += 128) line(gx, H, gx + 90, 838, 3, [34, 34, 58], 0.7);
line(0, 838, W, 838, 4, [44, 48, 78], 0.8);

// window with moon, upper left
rrect(48, 64, 168, 216, 10, [10, 16, 40]);
rrect(48, 64, 168, 216, 10, [70, 90, 140], 0.0);
rect(48, 64, 168, 8, [52, 62, 96]); rect(48, 272, 168, 8, [52, 62, 96]);
rect(48, 64, 8, 216, [52, 62, 96]); rect(208, 64, 8, 216, [52, 62, 96]);
rect(128, 64, 6, 216, [52, 62, 96]); rect(48, 168, 168, 6, [52, 62, 96]);
circle(168, 112, 27, [238, 240, 210]);
circle(156, 104, 24, [10, 16, 40]);
for (const [sx, sy] of [[82, 96], [104, 140], [78, 214], [176, 224], [150, 248], [92, 252]] as const)
  circle(sx, sy, 3, [220, 228, 255], 0.9);

// wall clock reading exactly 3:00
circle(138, 392, 62, [28, 34, 58]);
circle(138, 392, 54, [214, 218, 226]);
for (let k = 0; k < 12; k++) {
  const a = (k / 12) * Math.PI * 2;
  circle(138 + Math.sin(a) * 44, 392 - Math.cos(a) * 44, k % 3 === 0 ? 5 : 3, [40, 44, 64]);
}
line(138, 392, 138, 356, 8, [30, 32, 48]);          // minute hand up
line(138, 392, 172, 392, 10, [30, 32, 48]);         // hour hand on 3
circle(138, 392, 7, [190, 60, 60]);

// ---------- fridge body ----------
glow(500, 480, 560, [150, 200, 255], 0.30);
// light spilling across the floor
poly([[300, 884], [712, 884], [880, 1024], [150, 1024]], [170, 205, 240], 0.20);
poly([[340, 884], [680, 884], [790, 1024], [240, 1024]], [205, 228, 250], 0.16);

// outer shell
rrect(262, 78, 468, 812, 26, [58, 68, 92]);
rrect(274, 90, 444, 788, 20, [86, 100, 130]);
// bright interior cavity with a cold gradient
box(296, 112, 696, 856, (X, Y) => {
  const t = (Y - 112) / 744;
  const c = mix([236, 246, 252], [176, 205, 228], t);
  const edge = Math.min(1, Math.min(X - 296, 696 - X) / 46);
  blend(X, Y, mix([150, 180, 210], c, 0.35 + 0.65 * edge));
});
// interior lamp
glow(496, 138, 190, [255, 252, 220], 0.55);
rrect(452, 118, 88, 20, 9, [255, 250, 205]);
rrect(452, 118, 88, 20, 9, [255, 255, 240], 0.7);

// shelves (glass slabs with a lit front edge)
const shelfY = [356, 586, 812];
for (const sy of shelfY) {
  rect(300, sy, 392, 10, [150, 185, 212], 0.85);
  rect(300, sy, 392, 3, [235, 248, 255], 0.9);
  rect(300, sy + 10, 392, 12, [120, 155, 190], 0.35);
}

// ---------- helpers for the cast ----------
function eyes(cx: number, cy: number, gap: number, r: number, lookX: number, lookY: number, lids = 0): void {
  for (const s of [-1, 1]) {
    ellipse(cx + s * gap, cy, r, r * 1.18, [255, 255, 255]);
    circle(cx + s * gap + lookX, cy + lookY, r * 0.46, [26, 26, 38]);
    circle(cx + s * gap + lookX + r * 0.16, cy + lookY - r * 0.16, r * 0.15, [255, 255, 255]);
    if (lids > 0) ellipse(cx + s * gap, cy - r * 1.18 + lids * r, r * 1.05, r * 0.8, [0, 0, 0], 0);
  }
}
function closedEyes(cx: number, cy: number, gap: number, r: number, c: Col): void {
  for (const s of [-1, 1]) {
    line(cx + s * gap - r, cy, cx + s * gap, cy + r * 0.45, 4, c);
    line(cx + s * gap, cy + r * 0.45, cx + s * gap + r, cy, 4, c);
  }
}
function mouth(cx: number, cy: number, w: number, kind: "o" | "flat" | "smile" | "wobble"): void {
  if (kind === "o") ellipse(cx, cy, w * 0.32, w * 0.42, [60, 34, 34]);
  if (kind === "flat") line(cx - w / 2, cy, cx + w / 2, cy, 5, [60, 40, 40]);
  if (kind === "smile") { line(cx - w / 2, cy - 4, cx, cy + 6, 5, [60, 40, 40]); line(cx, cy + 6, cx + w / 2, cy - 4, 5, [60, 40, 40]); }
  if (kind === "wobble") {
    line(cx - w / 2, cy, cx - w / 6, cy - 6, 5, [60, 40, 40]);
    line(cx - w / 6, cy - 6, cx + w / 6, cy + 5, 5, [60, 40, 40]);
    line(cx + w / 6, cy + 5, cx + w / 2, cy - 4, 5, [60, 40, 40]);
  }
}
function shadow(cx: number, cy: number, rx: number): void {
  ellipse(cx, cy, rx, rx * 0.16, [90, 120, 155], 0.45);
}
function arms(x0: number, y0: number, x1: number, y1: number, c: Col): void {
  line(x0, y0, x1, y1, 9, c);
  circle(x1, y1, 8, c);
}

// ---------- top shelf: milk on guard duty, eggs asleep ----------
shadow(382, 356, 62);
poly([[336, 356], [336, 196], [382, 158], [428, 196], [428, 356]], [248, 250, 252]); // carton
poly([[336, 196], [382, 158], [428, 196]], [70, 130, 205]);                        // folded top
rect(336, 250, 92, 58, [70, 130, 205]);                                            // label band
circle(382, 279, 19, [248, 250, 252]);
poly([[382, 264], [394, 284], [370, 284]], [70, 130, 205]);
rect(336, 196, 10, 160, [205, 218, 232], 0.8);
eyes(382, 224, 17, 11, -4, 1);                                                     // watching the door
line(356, 206, 374, 212, 6, [40, 50, 80]);                                         // stern brows
line(408, 206, 390, 212, 6, [40, 50, 80]);
mouth(382, 242, 22, "flat");
// toothpick spear, held upright
line(452, 352, 452, 168, 6, [196, 152, 96]);
poly([[452, 132], [464, 172], [440, 172]], [210, 220, 232]);
arms(428, 268, 452, 258, [248, 250, 252]);
arms(336, 272, 314, 300, [248, 250, 252]);

// egg carton, most eggs asleep, one wide awake
shadow(580, 356, 96);
rrect(492, 306, 176, 50, 10, [196, 168, 128]);
rrect(492, 306, 176, 14, 7, [220, 192, 150]);
const eggX = [524, 566, 608, 648];
eggX.forEach((ex, i) => {
  ellipse(ex, 292, 21, 27, i === 2 ? [255, 248, 232] : [244, 232, 210]);
  if (i === 2) { eyes(ex, 288, 8, 6, -3, -2); mouth(ex, 302, 10, "o"); }
  else closedEyes(ex, 290, 8, 6, [150, 120, 90]);
});
// a jar of jam keeping watch beside them
shadow(676, 356, 26);
rrect(654, 276, 44, 80, 9, [196, 44, 70]);
rect(654, 276, 12, 80, [232, 110, 135], 0.8);
rrect(650, 262, 52, 18, 6, [240, 196, 70]);
eyes(676, 312, 9, 6.5, -2, 0);
mouth(676, 328, 12, "smile");

// ---------- middle shelf: the leftovers' meeting ----------
shadow(496, 586, 190);
// round tub (the chair of the meeting), pointer raised at the pizza
shadow(392, 586, 58);
rrect(338, 472, 108, 114, 16, [245, 240, 228]);
rrect(330, 456, 124, 26, 12, [226, 84, 60]);       // red lid
rect(338, 472, 16, 114, [222, 212, 192], 0.9);
ellipse(392, 528, 34, 26, [250, 214, 130]);        // leftover pasta showing through
eyes(392, 512, 16, 11, 5, 2);
mouth(392, 540, 20, "o");                          // mid-speech
arms(446, 512, 486, 478, [245, 240, 228]);
line(486, 478, 528, 452, 5, [150, 105, 60]);       // pointer stick
arms(338, 520, 312, 548, [245, 240, 228]);

// the agenda: one last pizza slice on a plate, centre stage
ellipse(540, 578, 74, 16, [235, 242, 248]);
ellipse(540, 572, 62, 13, [205, 220, 235]);
poly([[540, 566], [492, 500], [588, 500]], [248, 200, 110]);
poly([[492, 500], [588, 500], [588, 486], [492, 486]], [222, 158, 84]); // crust
for (const [pxx, pyy] of [[524, 516], [558, 522], [540, 544]] as const) circle(pxx, pyy, 11, [198, 58, 52]);
circle(540, 516, 7, [90, 160, 80]);
eyes(540, 532, 13, 8, -4, -3);                     // the slice knows its fate
mouth(540, 552, 14, "wobble");
line(506, 552, 486, 572, 4, [248, 200, 110]);      // cheese drip

// rectangular tub taking minutes
shadow(652, 586, 52);
rrect(606, 486, 94, 100, 12, [214, 236, 226]);
rrect(600, 470, 106, 24, 10, [60, 150, 130]);
rect(606, 486, 14, 100, [182, 216, 202], 0.9);
eyes(653, 524, 15, 10, -5, 3);
mouth(653, 550, 18, "flat");
arms(606, 536, 578, 560, [214, 236, 226]);
// tiny notebook + pencil
poly([[560, 560], [596, 552], [602, 580], [566, 588]], [252, 250, 240]);
line(568, 566, 594, 560, 3, [150, 160, 190]);
line(570, 576, 596, 570, 3, [150, 160, 190]);
line(584, 548, 600, 574, 6, [240, 190, 60]);

// ---------- bottom shelf: the cake that was never touched ----------
// (one slice is missing; the fork behind its back says otherwise)
shadow(452, 812, 128);
ellipse(452, 802, 132, 20, [235, 242, 248]);       // plate
ellipse(452, 796, 114, 16, [205, 220, 235]);
// fork hidden behind the cake, tines peeking out
line(578, 800, 606, 712, 8, [190, 200, 214]);
for (let t = -1; t <= 1; t++) line(606 + t * 9, 712, 610 + t * 11, 684, 5, [190, 200, 214]);
// cake body with a wedge cut out of the right side
box(348, 648, 556, 796, (X, Y) => {
  const inBody = X >= 348 && X <= 556 && Y >= 648 && Y <= 796;
  const wedge = X > 452 && Math.abs(Y - 722) < (X - 452) * 0.36;
  if (inBody && !wedge) blend(X, Y, [250, 226, 196]);
});
rect(348, 700, 108, 14, [244, 160, 180]);          // pink filling layer
rect(348, 752, 104, 14, [244, 160, 180]);
poly([[452, 648], [556, 648], [556, 685], [452, 722]], [243, 214, 178]);   // cut faces
poly([[452, 796], [556, 796], [556, 759], [452, 722]], [238, 205, 168]);
ellipse(452, 648, 104, 26, [255, 244, 230]);       // frosting top
for (let d = 0; d < 7; d++) {                      // frosting drips
  const dx = 362 + d * 30;
  ellipse(dx, 662 + (d % 3) * 7, 11, 18, [255, 244, 230]);
}
// strawberries, one toppled by the crime scene
for (const [sx, sy] of [[398, 622], [452, 612], [508, 624]] as const) {
  ellipse(sx, sy + 4, 18, 20, [220, 48, 66]);
  poly([[sx - 13, sy + 12], [sx + 13, sy + 12], [sx, sy + 30]], [220, 48, 66]);
  ellipse(sx, sy - 10, 15, 8, [70, 160, 80]);
  circle(sx - 6, sy + 4, 2.5, [255, 220, 220]);
  circle(sx + 6, sy + 8, 2.5, [255, 220, 220]);
}
poly([[560, 806], [592, 792], [574, 820]], [220, 48, 66]);
ellipse(566, 796, 12, 6, [70, 160, 80]);
for (const [cx2, cy2] of [[596, 812], [612, 804], [584, 820]] as const) circle(cx2, cy2, 4, [238, 205, 168]);
// guilty face, eyes sliding away from the missing slice
eyes(420, 722, 19, 13, -7, -2);
line(388, 700, 404, 694, 6, [120, 84, 60]);        // raised innocent brows
line(452, 700, 436, 694, 6, [120, 84, 60]);
mouth(420, 752, 24, "wobble");
ellipse(382, 742, 13, 8, [248, 170, 180], 0.8);    // blush
arms(348, 736, 318, 712, [250, 226, 196]);         // shrug
arms(540, 760, 576, 796, [250, 226, 196]);         // hand on the hidden fork

// cheese wedge witness, staring at the cake
shadow(648, 812, 44);
poly([[604, 812], [692, 812], [692, 716], [632, 764]], [250, 198, 74]);
poly([[604, 812], [692, 812], [692, 796], [604, 796]], [232, 172, 52]);
for (const [hx, hy, hr] of [[668, 790, 10], [638, 800, 7], [678, 752, 7], [652, 776, 5]] as const)
  circle(hx, hy, hr, [226, 164, 44]);
eyes(660, 762, 11, 8, -5, 1);
mouth(660, 784, 12, "o");

// ---------- open door, swung toward the viewer on the right ----------
poly([[730, 96], [884, 150], [884, 846], [730, 892]], [74, 88, 116]);
poly([[746, 128], [864, 172], [864, 812], [746, 852]], [206, 224, 240]);
poly([[746, 128], [864, 172], [864, 812], [746, 852]], [255, 255, 255], 0.12);
// door racks with bottles (one ketchup bottle saluting the milk)
for (const ry of [330, 540, 740]) {
  poly([[752, ry], [858, ry - 34], [858, ry - 18], [752, ry + 16]], [160, 185, 210], 0.9);
}
function bottle(x: number, baseY: number, h: number, body: Col, cap: Col): void {
  rrect(x, baseY - h, 34, h, 9, body);
  rect(x + 9, baseY - h - 20, 16, 22, body);
  rrect(x + 7, baseY - h - 32, 20, 14, 4, cap);
  rect(x + 5, baseY - h + 8, 7, h - 20, [255, 255, 255], 0.35);
}
bottle(776, 322, 118, [198, 52, 48], [240, 220, 120]);   // ketchup
eyes(793, 262, 8, 6, -3, -1);
arms(810, 268, 838, 232, [198, 52, 48]);                 // salute
bottle(826, 308, 96, [240, 196, 60], [120, 80, 40]);     // mustard, asleep
closedEyes(843, 258, 8, 5, [140, 100, 30]);
bottle(782, 528, 110, [90, 170, 90], [240, 240, 240]);   // juice
eyes(799, 472, 8, 6, -3, 2);
bottle(828, 516, 88, [120, 90, 190], [240, 240, 240]);
closedEyes(845, 472, 8, 5, [70, 50, 120]);
bottle(788, 736, 104, [240, 140, 60], [200, 60, 60]);
eyes(805, 682, 8, 6, -3, 0);
mouth(805, 698, 11, "smile");
// door handle + hinge shadow
line(736, 300, 736, 560, 10, [40, 48, 70], 0.8);
rect(716, 120, 18, 760, [30, 38, 58], 0.55);

// cold vapour curling out of the fridge
for (const [vx, vy, vr] of [[330, 880, 60], [470, 906, 78], [620, 884, 64], [400, 940, 90], [580, 946, 96]] as const)
  glow(vx, vy, vr, [200, 226, 248], 0.16);

// ---------- the cat who saw everything ----------
ellipse(168, 946, 74, 58, [12, 13, 26]);           // body
circle(168, 862, 46, [12, 13, 26]);                // head
poly([[132, 836], [140, 788], [164, 824]], [12, 13, 26]);  // ears
poly([[204, 836], [196, 788], [172, 824]], [12, 13, 26]);
poly([[140, 828], [145, 800], [158, 822]], [70, 50, 70], 0.8);
poly([[196, 828], [191, 800], [178, 822]], [70, 50, 70], 0.8);
// tail curling around, rim-lit by the fridge light
for (let t = 0; t <= 1.001; t += 0.04) {
  const a = -0.4 + t * 2.1;
  circle(238 + Math.sin(a) * 62, 972 - Math.cos(a) * 30 + t * 6, 11 - t * 3, [12, 13, 26]);
}
line(244, 950, 292, 938, 4, [140, 180, 220], 0.55);
line(210, 830, 226, 880, 5, [140, 180, 220], 0.55); // rim light on the head
line(238, 920, 240, 978, 5, [140, 180, 220], 0.4);
ellipse(150, 862, 10, 13, [250, 214, 110]);        // glowing eyes, fixed on the cake
ellipse(188, 862, 10, 13, [250, 214, 110]);
ellipse(154, 862, 3.5, 10, [16, 14, 10]);
ellipse(192, 862, 3.5, 10, [16, 14, 10]);
glow(169, 862, 60, [250, 214, 110], 0.10);
line(196, 884, 238, 876, 3, [200, 210, 230], 0.7); // whiskers
line(196, 892, 236, 894, 3, [200, 210, 230], 0.7);
ellipse(132, 1000, 26, 10, [12, 13, 26]);          // paws
ellipse(204, 1000, 26, 10, [12, 13, 26]);

// vignette to keep the fridge the brightest thing in the room
box(0, 0, W - 1, H - 1, (X, Y) => {
  const d = Math.hypot(X - 496, Y - 480) / 760;
  if (d > 0.55) blend(X, Y, [4, 5, 14], Math.min(0.55, (d - 0.55) * 0.9));
});

// ---------- PNG encoder (CRC32 + zlib, no dependencies) ----------
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;  // bit depth
ihdr[9] = 6;  // RGBA
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0; // filter: none
  Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
}
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`wrote ${join(outDir, "entry.png")} (${W}x${H}, ${png.length} bytes)`);
