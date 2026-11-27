import {
  CoxeterDynkinDiagram,
  type NodeMark,
} from "@/maths/CoxeterDynkinDiagram";
import { CreatePolychoronMeshData } from "./Geometry";

test.each([
  { marks: ["o", "x", "o", "o"], edges: 1, vertices: 2 },
  { marks: ["o", "x", "x", "o"], edges: 4, vertices: 4 },
  { marks: ["o", "x", "x", "x"], edges: 12, vertices: 8 },
] as { marks: NodeMark[]; edges: number; vertices: number }[])(
  "generates a triangle mesh for $marks",
  ({ marks, edges, vertices }) => {
    const diagram = CoxeterDynkinDiagram.fromStringMatrix(
      Array.from({ length: 4 }, () => ["2", "2", "2", "2"]),
      marks,
    );
    const mesh = CreatePolychoronMeshData(diagram);
    const alternate = CreatePolychoronMeshData(
      diagram,
      undefined,
      "cell-frame",
    );
    expect(mesh.indices.length).toBe(edges * 48 + vertices * 240);
    expect(mesh.positions.every(Number.isFinite)).toBe(true);
    expect(
      mesh.indices.every((index) => index < mesh.positions.length / 3),
    ).toBe(true);
    expect(alternate).toEqual(mesh);
  },
);
