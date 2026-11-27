import {
  CoxeterDynkinDiagram,
  type NodeMark,
} from "@/maths/CoxeterDynkinDiagram";
import { CreatePolychoronMeshData } from "./Geometry";

test.each([
  { groups: [0, 0, 1, 2], edges: 12, vertices: 8 },
  { groups: [0, 0, 1, 1], edges: 4, vertices: 4 },
  { groups: [0, 0, 0, 0], edges: 1, vertices: 2 },
])(
  "renders the quotient with mirror groups $groups",
  ({ groups, edges, vertices }) => {
    const diagram = CoxeterDynkinDiagram.fromStringMatrix(
      groups.map((row) => groups.map((col) => (row === col ? "1" : "2"))),
      ["o", "x", "x", "x"],
    );
    const mesh = CreatePolychoronMeshData(diagram);
    expect(mesh.indices.length).toBe(edges * 48 + vertices * 240);
    expect(mesh.positions.every(Number.isFinite)).toBe(true);
  },
);

test.each([
  { ab: [1, 1], ac: [2, 1], bc: [3, 1] },
  { ab: [1, 1], ac: [2, 1], bc: [1, 1] },
] as Record<string, readonly [number, number]>[])(
  "rejects conflicting angles for coincident mirrors",
  (labels) => {
    const diagram = new CoxeterDynkinDiagram(
      { ad: [2, 1], bd: [2, 1], cd: [2, 1], ...labels },
      { a: "x", b: "x", c: "x", d: "x" },
    );
    expect(() => CreatePolychoronMeshData(diagram)).toThrow(
      "重なる鏡の角度条件が一致しません",
    );
  },
);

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
