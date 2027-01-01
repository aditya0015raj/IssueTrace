// A deterministic inclined stellar disc. Bake the dusty arms once, then
// render nearby stars and the orbital guides separately in the browser.
import sharp from "sharp";
import { mkdirSync } from "node:fs";
const { sqrt, exp, sin, cos, atan2, log, PI, abs, min, max, floor, pow } = Math;
const width = 2048,
  height = 1400,
  cx = width / 2,
  cy = height / 2,
  R = 770;
const light = new Float32Array(width * height * 3);
let seed = 490304;
const random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const noiseTable = Float32Array.from({ length: 65536 }, () => random() * 2 - 1);
function noise(x, y) {
  const ix = floor(x),
    iy = floor(y),
    key = (ix + iy * 313) & 65535;
  let a = x - ix,
    b = y - iy;
  a = a * a * (3 - 2 * a);
  b = b * b * (3 - 2 * b);
  return (
    (noiseTable[key] * (1 - a) + noiseTable[(key + 1) & 65535] * a) * (1 - b) +
    (noiseTable[(key + 313) & 65535] * (1 - a) +
      noiseTable[(key + 314) & 65535] * a) *
      b
  );
}
function fbm(x, y) {
  let n = 0,
    s = 0.74;
  for (let i = 0; i < 8; i++) {
    n += s * noise(x, y);
    s *= 0.71;
    const xx = x * 1.76 + y * 1.07;
    y = y * 1.76 - x * 1.07;
    x = xx;
  }
  return n;
}
const tilt = -0.38,
  ct = cos(tilt),
  st = sin(tilt),
  slant = 0.49;
const twist = (r) => 3.35 * log(0.17 + r) + 0.36;
const gauss = (x) => exp(-x * x);
function emit(x, y, red, green, blue) {
  if (x < 0 || x >= width || y < 0 || y >= height) return;
  const k = (floor(y) * width + floor(x)) * 3;
  light[k] += red;
  light[k + 1] += green;
  light[k + 2] += blue;
}
for (let j = 0; j < height; j++)
  for (let i = 0; i < width; i++) {
    const sx = (i - cx) / R,
      sy = (j - cy) / R;
    const x = sx * ct + sy * st,
      z = (sy * ct - sx * st) / slant;
    const r = sqrt(x * x + z * z);
    if (r > 1.66) continue;
    const a = atan2(z, x) - twist(r);
    const t = fbm(x * 6 + 5, z * 6),
      cloud = fbm(x * 17, z * 17);
    const dust = fbm(x * 39, z * 39);
    const phase = 2 * a + 0.43 * t + 0.13 * cloud;
    const arm =
      pow(max(0, 0.52 + 0.48 * cos(phase)), 4) +
      0.28 * pow(0.5 + 0.5 * cos(phase * 2 + 1.6 + 0.54 * t), 6);
    const d = sqrt(x * x + z * z * 0.46);
    const mass =
      gauss(r / 0.79) *
      (0.77 + 0.23 * gauss(r / 0.4)) *
      gauss(pow(r / 1.07, 4));
    const shadows = exp(
      -1.9 *
        pow(0.5 + 0.5 * cos(phase - 0.72), 8) *
        max(0, 0.85 + 0.65 * dust + 0.56 * cloud),
    );
    const grain = random() ** 4;
    const mottling = exp(t * 0.45 + cloud * 0.65 + dust * 0.53);
    const warm =
      exp(-r * 2.6) *
      (0.065 + arm * 0.33) *
      mottling *
      shadows *
      (0.43 + 1.85 * grain);
    const cool =
      mass *
      (0.018 + 0.36 * arm) *
      shadows *
      mottling *
      (0.29 + 2.6 * grain) *
      min(1, r * 2);
    const hot =
      2.8 * gauss(d / 0.061) + 0.62 * gauss(d / 0.158) + 0.16 * gauss(d / 0.35);
    const core =
      hot *
      (0.83 + 0.17 * mottling) *
      (0.95 + 0.1 * grain) *
      (0.4 + 0.6 * shadows);
    emit(
      i,
      j,
      core * 1.45 + warm * 1.6 + cool * 0.33,
      core * 0.83 + warm * 0.81 + cool * 0.64,
      core * 0.39 + warm * 0.36 + cool * 1.19,
    );
  }
function point(x, y, energy, size, temp) {
  const red = temp ? 1 : 0.57,
    green = temp ? 0.79 : 0.81,
    blue = temp ? 0.51 : 1.19;
  const range = Math.ceil(2 * size);
  for (let j = -range; j <= range; j++)
    for (let i = -range; i <= range; i++) {
      const v = energy * exp(-(i * i + j * j) / (size * size));
      emit(x + i, y + j, red * v, green * v, blue * v);
    }
}
const normal = () => sqrt(-2 * log(1 - random())) * cos(random() * PI * 2);
for (let i = 0; i < 400000; i++) {
  const r = abs(normal() * 0.46) + random() * 0.085;
  if (r > 1.18) continue;
  const arm = random() < 0.77;
  const a = arm
    ? twist(r) + PI * (random() < 0.5 ? 0 : 1) + normal() * 0.21
    : 2 * PI * random();
  const x = r * cos(a),
    z = r * sin(a),
    y = normal() * (arm ? 0.018 : 0.057) * (0.68 + r * 0.48);
  const v = z * slant + y * sqrt(1 - slant * slant);
  const u = cx + R * (x * ct - v * st),
    w = cy + R * (x * st + v * ct);
  const lum = pow(random(), 9);
  point(
    u,
    w,
    (0.04 + lum * 1.2) * (0.28 + 0.72 * gauss(r / 0.8)),
    0.49 + 0.51 * lum,
    random() < 0.34 + 0.54 * exp(-r * 3),
  );
}
for (let i = 0; i < 3900; i++) {
  const x = random() * width,
    y = random() * height,
    b = random() ** 6,
    warm = random() < 0.59;
  point(x, y, 0.08 + b * 2, 0.56 + b * 1.18, warm);
  if (b > 0.56) point(x, y, b * 0.065, 3.8, warm);
  if (b > 0.94) {
    point(x, y, 0.025, 10, warm);
    for (let q = -17; q <= 17; q++) {
      const e = 0.55 * exp(-abs(q) / 4);
      emit(x, y + q, e, e, e);
      emit(x + q * 0.67, y, e * 0.7, e * 0.7, e * 0.7);
    }
  }
}
const bytes = Buffer.alloc(light.length);
for (let i = 0; i < light.length; i++) {
  const v = light[i];
  bytes[i] = Math.round(255 * pow(1 - exp(-1.4 * v), 0.78));
}
mkdirSync("public", { recursive: true });
const disc = sharp(bytes, { raw: { width, height, channels: 3 } });
await Promise.all([
  disc.clone().webp({ quality: 93, effort: 4 }).toFile("public/andromeda.webp"),
  disc
    .clone()
    .resize(1024)
    .webp({ quality: 92 })
    .toFile("public/andromeda-small.webp"),
]);

// Orthographic sphere shading and analytic ray intersections with a tilted ring plane.
async function planet(name, palette, tilt, ring = false) {
  const w = 800,
    h = 400,
    buf = Buffer.alloc(w * h * 4),
    radius = ring ? 118 : 148;
  const ca = cos(tilt),
    sa = sin(tilt),
    e = 0.29,
    k = sqrt(1 - e * e);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = ((i - w / 2) * ca + (j - h / 2) * sa) / radius;
      const y = ((j - h / 2) * ca - (i - w / 2) * sa) / radius;
      const r = sqrt(x * x + y * y),
        rr = sqrt(x * x + (y / e) ** 2);
      const idx = (j * w + i) * 4;
      let shade = 0,
        opacity = 0,
        glow = 0;
      if (r <= 1) {
        const z = sqrt(1 - r * r),
          lat = y * k - z * e,
          lon = atan2(x, y * e + z * k);
        const f = fbm(lon * 3, lat * 27) * 0.006;
        const b = lat + 0.027 * sin(lon * 3 + 5 * lat) + f;
        const gas =
          0.72 +
          0.17 * noise(1, b * 15) +
          0.1 * noise(41, b * 50) +
          0.08 * noise(75, b * 115) +
          0.04 * fbm(lon * 50, lat * 100);
        const lambert = max(0, -0.91 * x - 0.35 * y - 0.2 * z);
        shade = 0.042 + gas * pow(lambert, 0.58) * 1.42;
        glow = pow(1 - z, 3) * (0.18 + 0.5 * lambert);
        opacity = 1;
      } else if (r < 1.14) {
        shade = 0.96;
        opacity = 0.4 * exp((1 - r) * 32) * max(0.05, -x - y * 0.38);
      }
      if (ring && rr > 1.25 && rr < 2.68 && (y > 0 || r > 1)) {
        const intensity =
          0.7 + 0.25 * noise(7, rr * 31) + 0.16 * noise(12, rr * 160);
        const inShadow = x > 0 && abs(y / e - 0.31 * x) < 0.82;
        const density =
          rr > 2.53
            ? 0.25
            : rr > 2.25
              ? 0.69
              : rr > 2.19
                ? 0.09
                : rr > 1.61
                  ? 0.93
                  : 0.39;
        const alpha = density * intensity;
        shade =
          shade * (1 - alpha) + (inShadow ? 0.16 : 1.14) * intensity * alpha;
        if (!opacity) {
          opacity = alpha;
          shade /= alpha;
        }
      }
      if (opacity) {
        for (let c = 0; c < 3; c++)
          buf[idx + c] = min(255, palette[c] * shade + 255 * glow);
        buf[idx + 3] = min(255, opacity * 255);
      }
    }
  await sharp(buf, { raw: { width: w, height: h, channels: 4 } })
    .webp({ quality: 94 })
    .toFile("public/" + name + ".webp");
}
await Promise.all([
  planet("saturn", [255, 208, 147], -0.39, true),
  planet("neptune", [115, 185, 255], 0.35),
  planet("jupiter", [255, 163, 115], -0.2),
]);
