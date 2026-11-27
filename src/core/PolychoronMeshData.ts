import { BufferAttribute, BufferGeometry, Vector3 } from "three";

export type PolychoronMeshMode = "face-frame" | "cell-frame";

export interface PolychoronMeshData {
  positions: Float32Array<ArrayBuffer>;
  colors: Float32Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
}

export function geometryFromMeshData(data: PolychoronMeshData) {
  return new BufferGeometry()
    .setIndex(new BufferAttribute(data.indices, 1))
    .setAttribute("position", new BufferAttribute(data.positions, 3))
    .setAttribute("color", new BufferAttribute(data.colors, 4));
}

/** 整合した閉メッシュが外を向くよう、符号付き体積で全三角形の向きを揃える。 */
export function orientClosedMeshOutward(
  triangles: number[] | Uint32Array,
  positions: number[] | Float32Array,
) {
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  let volume = 0;
  for (let i = 0; i < triangles.length; i += 3) {
    a.fromArray(positions, 3 * triangles[i]);
    b.fromArray(positions, 3 * triangles[i + 1]);
    c.fromArray(positions, 3 * triangles[i + 2]);
    volume += a.dot(b.cross(c));
  }
  if (volume < 0) {
    for (let i = 0; i < triangles.length; i += 3) {
      [triangles[i + 1], triangles[i + 2]] = [
        triangles[i + 2],
        triangles[i + 1],
      ];
    }
  }
}
