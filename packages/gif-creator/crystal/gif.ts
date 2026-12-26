// 复用项目锁定版本的 LZW，实现固定色表和局部透明帧，避免重新量化。
// @ts-expect-error gif-encoder-2 没有类型声明
import LZWEncoder from "gif-encoder-2/src/LZWEncoder";

export const WIDTH = 1254;
export const HEIGHT = 413;

/** 将无符号尺寸或厘秒数转换成 GIF 小端字节。 */
const word = (value: number) => [value & 255, value >> 8];

/** 将逐帧索引图编码成无限循环 GIF。索引零保留给未变化像素。 */
export function encode(
  palette: number[],
  frames: Iterator<Uint8Array>,
  duration: number
) {
  const chunks = [
    Buffer.from("GIF89a"),
    Buffer.from([...word(WIDTH), ...word(HEIGHT), 247, 0, 0]),
    Buffer.from(palette),
    Buffer.from([33, 255, 11]),
    Buffer.from("NETSCAPE2.0"),
    Buffer.from([3, 1, 0, 0, 0]),
  ];
  let previous: Uint8Array | undefined;
  const delta = new Uint8Array(WIDTH * HEIGHT);
  for (let next = frames.next(); !next.done; next = frames.next()) {
    const pixels: Uint8Array = next.value;
    let left = 0,
      right = WIDTH - 1,
      top = 0,
      bottom = HEIGHT - 1;
    if (previous) {
      left = WIDTH;
      right = -1;
      top = HEIGHT;
      bottom = -1;
      for (let i = 0; i < pixels.length; i++) {
        if (previous[i] === pixels[i]) continue;
        const x = i % WIDTH;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, Math.floor(i / WIDTH));
        bottom = Math.max(bottom, Math.floor(i / WIDTH));
      }
      // 静止帧保留时长。
      if (right < 0) left = right = top = bottom = 0;
      let k = 0;
      for (let y = top; y <= bottom; y++) {
        for (let i = y * WIDTH + left; i <= y * WIDTH + right; i++)
          delta[k++] = pixels[i] === previous[i] ? 0 : pixels[i];
      }
    }
    const width = right - left + 1;
    const height = bottom - top + 1;
    chunks.push(
      Buffer.from([
        33,
        249,
        4,
        5,
        ...word(Math.round(duration / 10)),
        0,
        0,
        44,
        ...word(left),
        ...word(top),
        ...word(width),
        ...word(height),
        0,
      ])
    );
    const bytes: number[] = [];
    new LZWEncoder(width, height, previous ? delta : pixels, 8).encode({
      /** 追加编码器输出的单字节。 */
      writeByte(value: number) {
        bytes.push(value);
      },
      /** 复制指定范围的压缩数据块。 */
      writeBytes(data: number[], start: number, length: number) {
        for (let i = start; i < start + length; i++) bytes.push(data[i]);
      },
    });
    chunks.push(Buffer.from(bytes));
    previous = pixels;
  }
  chunks.push(Buffer.from([59]));
  return Buffer.concat(chunks);
}
