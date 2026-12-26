import { WIDTH, HEIGHT } from "./gif";
import { palette, noise, slate, gold, gems, bounce, warm } from "./material";
import type { Point } from "@snk/types/point";

/** 预计算各材质叠加不同强度光照后的最近色，避免逐帧搜索整张色表。 */
function lighting(red: number, green: number, blue: number) {
  const table = new Uint8Array(256 * 32);
  for (let c = 1; c < 256; c++) {
    table[c * 32] = c;
    for (let s = 1; s < 32; s++) {
      const r = Math.min(255, palette[c * 3] + (red * s) / 31);
      const g = Math.min(255, palette[c * 3 + 1] + (green * s) / 31);
      const b = Math.min(255, palette[c * 3 + 2] + (blue * s) / 31);
      let best = Infinity;
      for (let j = 1; j < 256; j++) {
        const d =
          (r - palette[j * 3]) ** 2 +
          (g - palette[j * 3 + 1]) ** 2 +
          (b - palette[j * 3 + 2]) ** 2;
        if (d < best) {
          best = d;
          table[c * 32 + s] = j;
        }
      }
    }
  }
  return table;
}
const amber = lighting(147, 82, 18);
const green = lighting(83, 132, 22);

/** 在指定中心叠加椭圆光斑。地面反射用固定颗粒打散边缘。 */
export function glow(
  pixels: Uint8Array,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  intensity: number,
  emerald = false,
  reflection = false
) {
  const table = emerald ? green : amber;
  for (let y = Math.max(0, cy - ry); y <= Math.min(HEIGHT - 1, cy + ry); y++) {
    const v = ((y - cy) / ry) ** 2;
    for (let x = Math.max(0, cx - rx); x <= Math.min(WIDTH - 1, cx + rx); x++) {
      const f = 1 - v - ((x - cx) / rx) ** 2;
      if (f <= 0) continue;
      const i = y * WIDTH + x;
      const strength =
        f * f * intensity * (reflection ? 0.88 + noise(x, y) * 0.24 : 1);
      if (reflection) {
        const base = palette[pixels[i] * 3 + 1];
        // 反射边缘保留地面原色，抖动阈值消除索引色的硬轮廓。
        if (strength > noise(y, x) * 0.075)
          pixels[i] = (emerald ? bounce : warm)(
            (base + strength * 103) / (emerald ? 184 : 161)
          );
        continue;
      }
      pixels[i] =
        table[pixels[i] * 32 + Math.min(31, Math.round(strength * 31))];
    }
  }
}

/** 在蛇头中心绘制带切角的象牙金方块，按运动方向在朝前的面上绘制双眼。 */
export function segment(pixels: Uint8Array, p: Point, direction?: Point) {
  const size = direction ? 17 : 10;
  const height = direction ? size : 13;
  for (let y = -height; y <= height; y++) {
    for (let x = -size; x <= size; x++) {
      const bevel = direction
        ? Math.round(Math.abs(x) * 0.4)
        : Math.abs(x) === size
        ? 2
        : 0;
      if (Math.abs(y) > height - bevel) continue;
      const top = y < (direction ? 3 - bevel : 5);
      const edge = Math.abs(x) === size || Math.abs(y) === height - bevel;
      const light = top
        ? 0.98 - (0.049 * (y + size)) / size
        : 0.87 - (0.21 * y) / height + ((direction ? 0.1 : 0.045) * x) / size;
      pixels[(p.y + y) * WIDTH + p.x + x] = gold(light - (edge ? 0.1 : 0));
    }
  }
  if (!direction) return;
  for (const side of [-1, 1]) {
    const cx = direction.x ? direction.x * (8 + side * 4) : side * 6;
    const cy = direction.x ? 5 - side * 2 : direction.y * 7;
    for (let y = -3; y <= 3; y++) {
      for (let x = -2; x <= 2; x++) {
        pixels[(p.y + cy + y) * WIDTH + p.x + cx + x] = slate(0.04);
      }
    }
  }
}

/** 吃格后晶屑向前散射，再随帧龄缩小、下落。 */
export function burst(pixels: Uint8Array, p: Point, dir: Point, age: number) {
  for (let k = 0; k < 7; k++) {
    const angle = Math.atan2(dir.y, dir.x) + (noise(p.x, k) - 0.5) * 2.9;
    const radius = 23 + age * 7 + noise(k, p.y) * 21;
    const cx = Math.round(p.x + Math.cos(angle) * radius);
    const cy = Math.round(p.y + Math.sin(angle) * radius - 6 + age * age);
    const size = Math.max(1, (k < 3 ? 8 : 2) - age);
    if (cx < size || cy < size || cx >= WIDTH - size || cy >= HEIGHT - size)
      continue;
    glow(pixels, cx, cy, 14, 14, 0.32, true);
    for (let y = -size; y <= size; y++) {
      for (let x = -size; x <= size; x++) {
        if (Math.abs(y) + Math.abs(x) * 0.65 > size) continue;
        pixels[(cy + y) * WIDTH + cx + x] = gems[1](
          Math.abs(y) + Math.abs(x) * 0.65 > size - 1
            ? 0.97
            : y < -Math.abs(x) * 0.4
            ? 0.81
            : x > 0
            ? 0.48
            : 0.62
        );
      }
    }
  }
}

// 等宽折线字形，避免 Linux 容器字体和本机字体差异。
const strokes: Record<string, string> = {
  "0": "103041453616050110 0442",
  "1": "112026 0636",
  "2": "0110304142050646",
  "3": "0040233445361605",
  "4": "36300444",
  "5": "400003334445361605",
  "6": "40301001051636443303",
  "7": "004016",
  "8": "103041423313020110 1304051636454433",
  "9": "43130201103041453616",
  ":": "2121 2525",
  "|": "2026",
  "/": "0640",
  L: "000646",
  A: "060110304146 0343",
  D: "06003041453606",
  Y: "002340 2326",
  E: "40000646 0333",
  N: "06004640",
  C: "4130100105163645",
  O: "103041453616050110",
  M: "0600234046",
  I: "0040 2026 0646",
  T: "0040 2026",
  S: "4030100102133344451605",
};

/** 将每日窗口与进度写入晶体上方的留白，长数字按可用宽度收缩。 */
export function title(pixels: Uint8Array, progress: string) {
  let left = 40;
  const advance = Math.min(
    16,
    Math.floor((WIDTH - left * 2) / progress.length)
  );
  const scale = advance / 6;
  for (const char of progress.toUpperCase()) {
    if (char !== " ") {
      for (const path of strokes[char].split(" ")) {
        for (let i = 2; i < path.length; i += 2) {
          const x0 = Number(path[i - 2]) * scale;
          const y0 = Number(path[i - 1]) * scale;
          const dx = Number(path[i]) * scale - x0;
          const dy = Number(path[i + 1]) * scale - y0;
          // 冒号的两个点是零长度笔画。
          const lengthSquared = dx * dx + dy * dy;
          for (let y = -2; y <= 24; y++) {
            for (let x = -2; x <= 15; x++) {
              const t =
                lengthSquared === 0
                  ? 0
                  : Math.max(
                      0,
                      Math.min(
                        1,
                        ((x - x0) * dx + (y - y0) * dy) / lengthSquared
                      )
                    );
              const dist = Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
              const index = (19 + y) * WIDTH + left + x;
              if (dist < 2)
                pixels[index] = Math.max(pixels[index], slate(2 - dist));
            }
          }
        }
      }
    }
    left += advance;
  }
}
