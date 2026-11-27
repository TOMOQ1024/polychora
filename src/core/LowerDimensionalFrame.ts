import {
  CylinderGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Vector4,
} from "three";
import type { Polytope } from "@/maths/Polytope";
import type { PolychoronMeshData } from "./PolychoronMeshData";

export function createPointMarker(): PolychoronMeshData {
  const marker = new SphereGeometry(0.09, 12, 8);
  const position = marker.getAttribute("position");
  return {
    positions: new Float32Array(position.array),
    colors: new Float32Array(position.count * 4).fill(1),
    indices: new Uint32Array(marker.getIndex()?.array ?? []),
  };
}

export function createLowerDimensionalFrame(
  polytope: Polytope,
  points: Record<string, Vector4>,
  project: (point: Vector4) => Vector3,
): PolychoronMeshData {
  const positions: number[] = [];
  const indices: number[] = [];
  const vertices = new Map(
    [...polytope.identicalNodeSets].map((nodes) => {
      const node = nodes.values().next().value;
      if (!node) throw new Error("A frame vertex has no representative");
      return [nodes, project(points[node.coordinate])];
    }),
  );

  const topology = new Set([polytope]);
  const edges: [Vector3, Vector3][] = [];
  let shortest = Infinity;
  for (const part of topology) {
    if (part.diagram.getDimension() !== 1) {
      for (const child of part.children) topology.add(child);
      continue;
    }
    const [start, end] = part.identicalNodeSets;
    const a = vertices.get(start);
    const b = vertices.get(end);
    if (!a || !b || part.identicalNodeSets.size !== 2)
      throw new Error("Invalid frame edge");
    const length = a.distanceTo(b);
    if (length > 0) {
      shortest = Math.min(length, shortest);
      edges.push([a, b]);
    }
  }
  if (edges.length === 0) throw new Error("No edges to display");

  const radius = Math.min(0.035, shortest * 0.12);
  const cylinder = new CylinderGeometry(radius, radius, 1, 8, 1, true);
  const sphere = new SphereGeometry(radius, 8, 6);
  const rotation = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const direction = new Vector3();
  const center = new Vector3();
  const point = new Vector3();

  function append(
    geometry: CylinderGeometry | SphereGeometry,
    origin: Vector3,
    length = 1,
  ) {
    const offset = positions.length / 3;
    const source = geometry.getAttribute("position");
    for (let i = 0; i < source.count; i++) {
      point.fromBufferAttribute(source, i);
      point.y *= length;
      point.applyQuaternion(rotation).add(origin);
      positions.push(point.x, point.y, point.z);
    }
    for (const index of geometry.getIndex()?.array ?? [])
      indices.push(offset + index);
  }

  for (const [a, b] of edges) {
    direction.subVectors(b, a);
    const length = direction.length();
    rotation.setFromUnitVectors(up, direction.divideScalar(length));
    center.addVectors(a, b).multiplyScalar(0.5);
    append(cylinder, center, length);
  }
  rotation.identity();
  for (const vertex of vertices.values()) append(sphere, vertex);

  return {
    positions: new Float32Array(positions),
    colors: new Float32Array((positions.length / 3) * 4).fill(1),
    indices: new Uint32Array(indices),
  };
}
