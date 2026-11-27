import { deflateSync } from "node:zlib";
import { Euler, Matrix4, Vector3 } from "three";
import { CreatePolychoronMeshData } from "@/core/Geometry";
import type { PolychoronMeshMode } from "@/core/PolychoronMeshData";
import { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";

const LIGHT_DIRECTION = new Vector3(-0.45, 0.65, 1.0).normalize();
const TONE_E = 0.2;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const typeBytes = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([length, typeBytes, data, crc]);
}

function encodeRgbaPng(
  width: number,
  height: number,
  rgba: Uint8Array,
): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type: None
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowStart + 1);
  }

  const compressed = deflateSync(raw, { level: 6 });

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function toneMapChannel(value: number): number {
  return 1 - TONE_E + TONE_E * Math.tanh(10 * (value - 1 + TONE_E));
}

function toByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value * 255)));
}

/**
 * x x x x（対称性を A1^4 に落とした正八胞体 / テッセラクト）のコクセター・ディンキン図。
 * すべての鏡の組が異なる面軌道になるため、6 色のパステルカラーがすべて現れる。
 */
export function createTesseractDiagram(): CoxeterDynkinDiagram {
  return new CoxeterDynkinDiagram(
    { ab: [2, 1], bc: [2, 1], cd: [2, 1], ac: [2, 1], ad: [2, 1], bd: [2, 1] },
    { a: "x", b: "x", c: "x", d: "x" },
  );
}

/**
 * アプリ本体と同じ CreatePolychoronMeshData・正射影・FragmentShader の
 * 頂点カラー補間＋tanh トーンマッピング＋ライティングを Z バッファ付きで
 * ピクセル単位にラスタライズし、透過 PNG の Data URL を返す。
 */
export function renderPolychoronDataUrl(options: {
  diagram: CoxeterDynkinDiagram;
  mode?: PolychoronMeshMode;
  size: number;
  padding?: number;
  rotation?: [number, number, number];
}): string {
  const {
    diagram,
    mode = "face-frame",
    size,
    padding = 0.05,
    rotation = [0.42, -0.58, 0.14],
  } = options;

  const mesh = CreatePolychoronMeshData(diagram, undefined, mode);
  const { positions, colors, indices } = mesh;

  const rotationMatrix = new Matrix4().makeRotationFromEuler(
    new Euler(rotation[0], rotation[1], rotation[2], "YXZ"),
  );

  const vertexCount = positions.length / 3;
  const transformed: Vector3[] = new Array(vertexCount);
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < vertexCount; i++) {
    const v = new Vector3(
      positions[i * 3],
      positions[i * 3 + 1],
      positions[i * 3 + 2],
    ).applyMatrix4(rotationMatrix);
    transformed[i] = v;
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
  }

  // 2x2 スーパーサンプリングでエッジを滑らかにする
  const ss = 2;
  const width = size * ss;
  const height = size * ss;
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;
  const extent = Math.max(maxX - minX, maxY - minY, 1e-6);
  const scale = (width * (1 - padding * 2)) / extent;
  const half = width * 0.5;

  const ssRgba = new Uint8Array(width * height * 4);
  const depthBuffer = new Float32Array(width * height);
  depthBuffer.fill(Number.NEGATIVE_INFINITY);

  const edge1 = new Vector3();
  const edge2 = new Vector3();
  const normal = new Vector3();

  for (let t = 0; t < indices.length; t += 3) {
    const i0 = indices[t];
    const i1 = indices[t + 1];
    const i2 = indices[t + 2];

    const p0 = transformed[i0];
    const p1 = transformed[i1];
    const p2 = transformed[i2];

    edge1.subVectors(p1, p0);
    edge2.subVectors(p2, p0);
    normal.crossVectors(edge1, edge2);

    // Core.ts と同じく FrontSide（背面カリング）
    if (normal.z <= 0) continue;
    const lenSq = normal.lengthSq();
    if (lenSq <= 1e-12) continue;
    normal.multiplyScalar(1 / Math.sqrt(lenSq));

    const diffuse = Math.max(normal.dot(LIGHT_DIRECTION), 0);
    const brightness = 0.48 + 0.52 * diffuse;

    const x0 = half + (p0.x - centerX) * scale;
    const y0 = half - (p0.y - centerY) * scale;
    const x1 = half + (p1.x - centerX) * scale;
    const y1 = half - (p1.y - centerY) * scale;
    const x2 = half + (p2.x - centerX) * scale;
    const y2 = half - (p2.y - centerY) * scale;

    const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
    if (Math.abs(area) <= 1e-6) continue;
    const invArea = 1 / area;

    const bx0 = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const bx1 = Math.min(width - 1, Math.ceil(Math.max(x0, x1, x2)));
    const by0 = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const by1 = Math.min(height - 1, Math.ceil(Math.max(y0, y1, y2)));

    const c0r = colors[i0 * 4];
    const c0g = colors[i0 * 4 + 1];
    const c0b = colors[i0 * 4 + 2];
    const c1r = colors[i1 * 4];
    const c1g = colors[i1 * 4 + 1];
    const c1b = colors[i1 * 4 + 2];
    const c2r = colors[i2 * 4];
    const c2g = colors[i2 * 4 + 1];
    const c2b = colors[i2 * 4 + 2];

    for (let py = by0; py <= by1; py++) {
      const cy = py + 0.5;
      for (let px = bx0; px <= bx1; px++) {
        const cx = px + 0.5;

        const w0 = ((x1 - cx) * (y2 - cy) - (y1 - cy) * (x2 - cx)) * invArea;
        if (w0 < -1e-6) continue;
        const w1 = ((x2 - cx) * (y0 - cy) - (y2 - cy) * (x0 - cx)) * invArea;
        if (w1 < -1e-6) continue;
        const w2 = 1 - w0 - w1;
        if (w2 < -1e-6) continue;

        const z = w0 * p0.z + w1 * p1.z + w2 * p2.z;
        const idx = py * width + px;
        if (z <= depthBuffer[idx]) continue;
        depthBuffer[idx] = z;

        // FragmentShader.ts と同じくピクセルごとに vColor を補間してから tanh を適用
        const vr = w0 * c0r + w1 * c1r + w2 * c2r;
        const vg = w0 * c0g + w1 * c1g + w2 * c2g;
        const vb = w0 * c0b + w1 * c1b + w2 * c2b;

        const out = idx * 4;
        ssRgba[out] = toByte(toneMapChannel(vr) * brightness);
        ssRgba[out + 1] = toByte(toneMapChannel(vg) * brightness);
        ssRgba[out + 2] = toByte(toneMapChannel(vb) * brightness);
        ssRgba[out + 3] = 255;
      }
    }
  }

  // 2x2 ボックスフィルタでダウンサンプル（透過境界のにじみを防ぐためアルファ重み付き平均）
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aCount = 0;

      for (let dy = 0; dy < ss; dy++) {
        for (let dx = 0; dx < ss; dx++) {
          const src = ((y * ss + dy) * width + (x * ss + dx)) * 4;
          if (ssRgba[src + 3] > 0) {
            rSum += ssRgba[src];
            gSum += ssRgba[src + 1];
            bSum += ssRgba[src + 2];
            aCount++;
          }
        }
      }

      const dst = (y * size + x) * 4;
      if (aCount > 0) {
        rgba[dst] = Math.round(rSum / aCount);
        rgba[dst + 1] = Math.round(gSum / aCount);
        rgba[dst + 2] = Math.round(bSum / aCount);
        rgba[dst + 3] = Math.round((aCount / (ss * ss)) * 255);
      }
    }
  }

  const png = encodeRgbaPng(size, size, rgba);
  return `data:image/png;base64,${png.toString("base64")}`;
}
