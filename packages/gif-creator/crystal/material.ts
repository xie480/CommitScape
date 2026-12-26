import { WIDTH, HEIGHT } from "./gif";
import type { Point } from "@snk/types/point";

export const palette = [0, 0, 0];

/** 将连续亮度映射到一组分段线性的调色板索引，色标以 RGB 十六进制给出。 */
function ramp(size: number, ...colors: number[]) {
  const start = palette.length / 3;
  for (let i = 0; i < size; i++) {
    const f = (i * (colors.length - 1)) / (size - 1);
    const j = Math.min(colors.length - 2, Math.floor(f));
    for (const shift of [16, 8, 0]) {
      const a = (colors[j] >> shift) & 255;
      const b = (colors[j + 1] >> shift) & 255;
      palette.push(Math.round(a + (b - a) * (f - j)));
    }
  }
  /** 将材质亮度限于当前色带。 */
  return (value: number) =>
    start + Math.round(Math.max(0, Math.min(1, value)) * (size - 1));
}
export const slate = ramp(30, 0x030304, 0x151517, 0x34343c, 0x686e78, 0xffffff);
export const bounce = ramp(24, 0x030304, 0x30342a, 0x667e2e, 0xc8ef58);
export const warm = ramp(30, 0x030304, 0x302b26, 0x825923, 0xe6a849);
const basalt = ramp(15, 0x030303, 0x161311, 0x332b25, 0x564940);
export const gold = ramp(
  36,
  0x100c06,
  0x58330c,
  0xe69527,
  0xffda81,
  0xfff2cd,
  0xfffefe
);
export const gems = [
  ramp(30, 0x040c0c, 0x173733, 0x41796b, 0x8bc1ae, 0xe5fffa),
  ramp(30, 0x030d09, 0x10402a, 0x459c59, 0x97e6a4, 0xf2fff7),
  ramp(30, 0x0b1001, 0x2e550a, 0x75b31f, 0xc4ff60, 0xffffe5),
  ramp(30, 0x141501, 0x485702, 0xbdcf00, 0xf1ff38, 0xffffe4),
];

/** 对像素坐标做整数散列，让每个切面在动画中保持同一纹理。 */
export function noise(x: number, y: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 双线性插值生成成片的矿物杂质。 */
function cloud(x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = x - i;
  const v = y - j;
  return (
    (noise(i, j) * (1 - u) + noise(i + 1, j) * u) * (1 - v) +
    (noise(i, j + 1) * (1 - u) + noise(i + 1, j + 1) * u) * v
  );
}

/** 从远到近略微展宽。棋盘外的求解路径压在画布边缘之内。 */
export function project(p: Point, columns: number) {
  const pitch = Math.min(22.8, 1204 / columns);
  const y = p.y < 0 ? 84 + (p.y + 1) * 4 : 108 + Math.min(7.65, p.y) * 34;
  const width = pitch * (1 + (p.y - 6) * 0.003);
  return {
    x: Math.round(
      Math.max(
        17,
        Math.min(WIDTH - 18, WIDTH / 2 + (p.x - (columns - 1) / 2) * width)
      )
    ),
    y: Math.round(y),
    width,
  };
}

/** 生成有暗角、接触阴影和粗糙反射的石质背景。 */
export function floor() {
  const pixels = new Uint8Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const grain = noise(x, y) - 0.5;
      const texture = cloud(x / 3, y / 2) - 0.5;
      const rough = grain + texture + 0.28 * (cloud(x / 21, y / 24) - 0.5);
      const light =
        (0.5 + 0.5 * Math.sin(x / 47 + cloud(x / 40, y / 64)) ** 2) *
        Math.max(0, (y - 349) / 64) ** 0.48;
      pixels[y * WIDTH + x] = slate(
        0.17 +
          rough * 0.035 -
          0.07 * Math.hypot((x - 627) / 627, (y - 100) / 250) -
          0.15 * Math.exp(-((y - 347) ** 2) / 320) +
          light * (0.48 + rough * 0.105)
      );
    }
  }
  return pixels;
}

/** 烘焙单日石块或晶体。相邻列共享投影边界，侧面延伸到石座。 */
export function tile(
  p: ReturnType<typeof project>,
  count: number,
  peak: number
) {
  const power = count ? Math.log1p(count) / Math.log1p(peak) : 0;
  const tone = gems[Math.min(3, Math.floor(power * 3.7))];
  const rise = count
    ? Math.round(4 + (p.y === 108 && p.x < 385 ? 32 : 53) * power ** 1.8)
    : 0;
  const left = Math.round(p.x - p.width / 2) + 1;
  const width = Math.round(p.width) - 2;
  const top = p.y - 9 - rise + Math.round(noise(p.x, p.y) * 4) - 2;
  const depth = Math.round(16 + (p.y - 108) / 48);
  const height = 47 + rise;
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const v = (y - depth) / (height - depth);
      const a = x + left;
      const b = y + top;
      const grit = noise(a, b) - 0.5;
      const fleck = cloud((a + b * 0.44) / 2, b / 2) - 0.5;
      const vein = cloud((a - b * 0.7) / 6, b / 5) - 0.5;
      const grain = grit * 0.6 + fleck + vein * 0.85;
      const rim = x === 0 || x === width - 1;
      const face = y < depth;
      const side = (p.x < WIDTH / 2 ? x : width - 1 - x) < 2;
      if (rim && (y === 0 || y === height - 1)) continue;
      let color: number;
      if (!count) {
        color = face
          ? slate(
              0.58 +
                0.045 * Math.sin(a / 21 + b / 8) +
                grain * 0.13 +
                (y === 0 ? 0.09 : 0) -
                (rim ? 0.08 : 0) -
                u * 0.05
            )
          : basalt(
              0.51 -
                0.19 * v +
                grain * 0.21 -
                (rim ? 0.23 : side ? 0.105 : 0) -
                0.24 * Math.exp(-(y - depth) / 4)
            );
      } else {
        // 晶体内两条斜向断面叠加漫反射和窄亮边，底部吸光更强。
        const fracture = Math.abs(u - 0.7 * v - 0.23 + vein * 0.4);
        const caustic = fracture < 0.045 ? 0.09 : fracture < 0.27 ? 0.038 : 0;
        const light = face
          ? 0.56 + power * 0.19 + 0.065 * Math.sin(y / 2 + u * 3) + 0.06 * u
          : 0.34 +
            power ** 2 * 0.25 -
            v * 0.31 +
            0.052 * Math.sin(u * 9 + vein * 2) -
            0.095 * Math.exp(-v * 10);
        const edge = y === 0 || y === depth - 1 ? 0.13 : rim ? 0.085 : 0;
        color = tone(
          light -
            (side && !face ? 0.076 : 0) +
            grain * 0.098 +
            caustic +
            edge +
            (grit > 0.484 ? 0.16 : 0)
        );
      }
      pixels[y * width + x] = color;
    }
  }
  return { pixels, width, height, left, top, power };
}
