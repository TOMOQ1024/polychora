import { type Vector3, Vector4 } from "three";
import type { CoxeterNode } from "@/maths/CoxeterNode";
import type { Polytope } from "@/maths/Polytope";
import {
  orientClosedMeshOutward,
  type PolychoronMeshData,
} from "./PolychoronMeshData";

type Vertex = Set<CoxeterNode>;
const CELL_INSET = 0.1;
const CELL_COLORS = [
  [1, 0.6, 0.6, 1],
  [0.6, 1, 0.6, 1],
  [0.6, 0.6, 1, 1],
  [1, 1, 0.6, 1],
];

export function createCellFrame(
  polytope: Polytope,
  positionMap: Record<string, Vector4>,
  project: (point: Vector4) => Vector3,
): PolychoronMeshData {
  function getPosition(vertex: Vertex) {
    const representative = vertex.values().next().value;
    if (!representative) throw new Error("A cell vertex has no representative");
    return positionMap[representative.coordinate];
  }

  const insetPoints: Vector4[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const cellIndices = new Map<Polytope, Map<Vertex, number>>();
  const faceCells = new Map<Polytope, Polytope[]>();

  for (const cell of polytope.children) {
    const vertices = [...cell.identicalNodeSets];
    const points = vertices.map(getPosition);
    const centroid = new Vector4(0, 0, 0, 0);
    for (const point of points) centroid.add(point);
    if (centroid.lengthSq() === 0)
      throw new Error("A cell has no spherical center");
    centroid.normalize();

    const vertexOffset = insetPoints.length;
    const vertexIndices = new Map(
      vertices.map((vertex, index) => [vertex, vertexOffset + index]),
    );
    cellIndices.set(cell, vertexIndices);
    const cellType = polytope.diagram.gens.findIndex(
      (gen) => !cell.diagram.gens.includes(gen),
    );
    const color = CELL_COLORS[cellType] ?? [1, 1, 1, 1];
    for (const point of points) {
      insetPoints.push(insetVertex(point, centroid));
      colors.push(...color);
    }

    for (const face of cell.children) {
      const cells = faceCells.get(face);
      if (cells) cells.push(cell);
      else faceCells.set(face, [cell]);
    }
  }

  // 共有面を塞がず、その境界にだけ両側の胞を結ぶ四角形を張る。
  const panels: number[][] = [];
  for (const [face, cells] of faceCells) {
    if (cells.length !== 2)
      throw new Error("A face must have two incident cells");
    const boundary = orderFaceBoundary(face);
    const [sideA, sideB] = cells.map((cell) =>
      boundary.map((vertex) => {
        const index = cellIndices.get(cell)?.get(vertex);
        if (index === undefined)
          throw new Error("A face vertex is missing from its cell");
        return index;
      }),
    );
    for (let i = 0; i < boundary.length; i++) {
      const next = (i + 1) % boundary.length;
      panels.push([sideA[i], sideA[next], sideB[next], sideB[i]]);
    }
  }

  const reverse = getPanelWinding(panels);
  for (const [index, [a, b, c, d]] of panels.entries()) {
    if (reverse[index]) indices.push(a, c, b, a, d, c);
    else indices.push(a, b, c, a, c, d);
  }
  const positions = new Float32Array(insetPoints.length * 3);
  for (const [i, point] of insetPoints.entries()) {
    const projected = project(point);
    if (!Number.isFinite(projected.lengthSq()))
      throw new Error("A cell frame vertex cannot be projected");
    projected.toArray(positions, i * 3);
  }
  orientClosedMeshOutward(indices, positions);

  return {
    positions,
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  };
}

// 大円に沿って頂点から胞の中心へ角距離の一定割合だけ移動する。
function insetVertex(point: Vector4, center: Vector4) {
  const angle = Math.acos(Math.max(-1, Math.min(1, point.dot(center))));
  const sinAngle = Math.sin(angle);
  if (sinAngle <= Number.EPSILON)
    return point.clone().lerp(center, CELL_INSET).normalize();
  return point
    .clone()
    .multiplyScalar(Math.sin((1 - CELL_INSET) * angle) / sinAngle)
    .addScaledVector(center, Math.sin(CELL_INSET * angle) / sinAngle);
}

function orderFaceBoundary(face: Polytope): Vertex[] {
  const neighbors = new Map(
    [...face.identicalNodeSets].map((vertex) => [vertex, [] as Vertex[]]),
  );
  for (const edge of face.children) {
    if (edge.identicalNodeSets.size !== 2) continue;
    const [a, b] = edge.identicalNodeSets;
    neighbors.get(a)?.push(b);
    neighbors.get(b)?.push(a);
  }

  const start = face.identicalNodeSets.values().next().value;
  if (!start || neighbors.size < 3)
    throw new Error("A face needs at least three vertices");
  const ordered: Vertex[] = [];
  const visited = new Set<Vertex>();
  let current = start;
  let previous: Vertex | undefined;
  for (let i = 0; i < neighbors.size; i++) {
    const adjacent = neighbors.get(current);
    if (adjacent?.length !== 2 || visited.has(current))
      throw new Error("A face boundary is not a single cycle");
    ordered.push(current);
    visited.add(current);
    const next = adjacent[0] === previous ? adjacent[1] : adjacent[0];
    previous = current;
    current = next;
  }
  if (current !== start) throw new Error("A face boundary did not close");
  return ordered;
}

function getPanelWinding(faces: number[][]) {
  if (faces.length === 0) throw new Error("A cell frame needs panels");
  const edges = new Map<string, { face: number; forward: boolean }[]>();
  for (const [faceIndex, boundary] of faces.entries()) {
    for (const [i, from] of boundary.entries()) {
      const to = boundary[(i + 1) % boundary.length];
      const forward = from < to;
      const key = forward ? `${from}:${to}` : `${to}:${from}`;
      const use = { face: faceIndex, forward };
      const uses = edges.get(key);
      if (uses) uses.push(use);
      else edges.set(key, [use]);
    }
  }

  const neighbors = faces.map(() => [] as { face: number; flip: boolean }[]);
  for (const uses of edges.values()) {
    if (uses.length !== 2)
      throw new Error("A frame edge must have two incident panels");
    const [a, b] = uses;
    const flip = a.forward === b.forward;
    neighbors[a.face].push({ face: b.face, flip });
    neighbors[b.face].push({ face: a.face, flip });
  }

  const reverse: (boolean | undefined)[] = [false];
  const queue = [0];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    for (const { face, flip } of neighbors[current]) {
      const expected = reverse[current] !== flip;
      if (reverse[face] === undefined) {
        reverse[face] = expected;
        queue.push(face);
      } else if (reverse[face] !== expected) {
        throw new Error("Frame panels cannot be oriented consistently");
      }
    }
  }
  if (queue.length !== faces.length)
    throw new Error("The cell frame is disconnected");
  return reverse;
}
