import { Vector3 } from "three";
import { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import { CreatePolychoronMeshData } from "./Geometry";

test("the tesseract has one closed cell frame with an open center on every face", () => {
  const diagram = new CoxeterDynkinDiagram(
    { ab: [2, 1], ac: [2, 1], ad: [2, 1], bc: [2, 1], bd: [2, 1], cd: [2, 1] },
    { a: "x", b: "x", c: "x", d: "x" },
  );
  const { positions, colors, indices } = CreatePolychoronMeshData(
    diagram,
    undefined,
    "cell-frame",
  );
  expect(positions.length).toBe(8 * 8 * 3);
  expect(colors.length).toBe(8 * 8 * 4);
  // 24個の正方形の各辺を、両側の胞をつなぐ二枚の三角形で囲む。
  expect(indices.length).toBe(24 * 4 * 2 * 3);
  expect(positions.every(Number.isFinite)).toBe(true);

  // 同じ元頂点でも、縮小先の胞ごとに座標が分かれる。
  const distinct = new Set<string>();
  for (let i = 0; i < positions.length; i += 3) {
    distinct.add(positions.slice(i, i + 3).join(","));
  }
  expect(distinct.size).toBe(64);

  const directed = new Set<string>();
  const neighbors = Array.from({ length: 64 }, () => new Set<number>());
  let volume = 0;
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  for (let i = 0; i < indices.length; i += 3) {
    const [u, v, w] = indices.slice(i, i + 3);
    expect(
      new Set([u, v, w].map((vertex) => Math.floor(vertex / 8))).size,
    ).toBe(2);
    neighbors[u].add(v).add(w);
    neighbors[v].add(u).add(w);
    neighbors[w].add(u).add(v);
    a.fromArray(positions, 3 * u);
    b.fromArray(positions, 3 * v);
    c.fromArray(positions, 3 * w);
    volume += a.dot(b.cross(c));

    for (const edge of [`${u}:${v}`, `${v}:${w}`, `${w}:${u}`]) {
      expect(directed.has(edge)).toBe(false);
      directed.add(edge);
    }
  }
  for (const edge of directed) {
    const [u, v] = edge.split(":");
    expect(directed.has(`${v}:${u}`)).toBe(true);
  }
  expect(volume).toBeGreaterThan(0);

  const connected = new Set([0]);
  for (const vertex of connected) {
    for (const adjacent of neighbors[vertex]) connected.add(adjacent);
  }
  expect(connected.size).toBe(64);
});
