import { BufferAttribute, BufferGeometry } from "three";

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
