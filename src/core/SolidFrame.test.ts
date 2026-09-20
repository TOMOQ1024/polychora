import { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import { CreatePolychoronGeometry } from "./Geometry";

/**
 * メッシュの有向辺の一貫性を評価する
 * 閉じた2多様体（あるいは各胞のソリッドフレーム）において、
 * 向きが正しく揃っていれば、共有辺 (u, v) に対する逆向き (v, u) が現れ、
 * 同じ向き (u, v) が2回現れる衝突（conflictEdges）は 0 となる。
 */
function evaluateMeshOrientation(indices: ArrayLike<number>): {
  totalFaces: number;
  conflictEdges: number;
  matchedPairs: number;
} {
  const directedEdges = new Map<string, number>();

  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = `${u}->${v}`;
      directedEdges.set(key, (directedEdges.get(key) ?? 0) + 1);
    }
  }

  let conflictEdges = 0;
  let matchedPairs = 0;
  const visited = new Set<string>();

  for (const [key, count] of directedEdges) {
    if (visited.has(key)) continue;
    const [u, v] = key.split("->");
    const revKey = `${v}->${u}`;
    const revCount = directedEdges.get(revKey) ?? 0;
    visited.add(key);
    visited.add(revKey);

    if (count > 1 || revCount > 1) {
      conflictEdges += Math.max(0, count - 1) + Math.max(0, revCount - 1);
    }
    matchedPairs += Math.min(count, revCount);
  }

  return {
    totalFaces: indices.length / 3,
    conflictEdges,
    matchedPairs,
  };
}

describe("SolidFrame Geometry test", () => {
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  test("default polychora (x x x x) builds without errors", () => {
    const diag = new CoxeterDynkinDiagram(
      {
        ab: [2, 1],
        ba: [2, 1],
        bc: [2, 1],
        cb: [2, 1],
        cd: [2, 1],
        dc: [2, 1],
        ad: [2, 1],
        da: [2, 1],
        ac: [2, 1],
        ca: [2, 1],
        bd: [2, 1],
        db: [2, 1],
      },
      { a: "x", b: "x", c: "x", d: "x" },
    );
    const geometry = CreatePolychoronGeometry(diag, false);
    expect(errorSpy).not.toHaveBeenCalled();

    const indices = geometry.getIndex()?.array ?? [];
    const orientation = evaluateMeshOrientation(indices);
    expect(orientation.totalFaces).toBeGreaterThan(0);
    expect(orientation.conflictEdges).toBe(0);
  });

  test("target polychora with unringed node (x x o x) builds without errors", () => {
    const diag = new CoxeterDynkinDiagram(
      {
        ab: [4, 1],
        ba: [4, 1],
        bc: [3, 1],
        cb: [3, 1],
        cd: [3, 1],
        dc: [3, 1],
        ad: [2, 1],
        da: [2, 1],
        ac: [2, 1],
        ca: [2, 1],
        bd: [2, 1],
        db: [2, 1],
      },
      { a: "x", b: "x", c: "o", d: "x" },
    );
    const geometry = CreatePolychoronGeometry(diag, false);
    expect(errorSpy).not.toHaveBeenCalled();

    const indices = geometry.getIndex()?.array ?? [];
    const orientation = evaluateMeshOrientation(indices);
    expect(orientation.totalFaces).toBeGreaterThan(0);
    expect(orientation.conflictEdges).toBe(0);
  });

  test("target polychora with unringed node (x x o x) builds with 0 conflict edges", () => {
    const diag = new CoxeterDynkinDiagram(
      {
        ab: [4, 1],
        ba: [4, 1],
        bc: [3, 1],
        cb: [3, 1],
        cd: [3, 1],
        dc: [3, 1],
        ad: [2, 1],
        da: [2, 1],
        ac: [2, 1],
        ca: [2, 1],
        bd: [2, 1],
        db: [2, 1],
      },
      { a: "x", b: "x", c: "o", d: "x" },
    );
    const geometry = CreatePolychoronGeometry(diag, false);
    expect(errorSpy).not.toHaveBeenCalled();

    const indices = geometry.getIndex()?.array ?? [];
    const orientation = evaluateMeshOrientation(indices);
    expect(orientation.totalFaces).toBeGreaterThan(0);
    expect(orientation.conflictEdges).toBe(0);
  });

  test("polychora with (x o x x) builds with 0 conflict edges", () => {
    const diag = new CoxeterDynkinDiagram(
      {
        ab: [4, 1],
        ba: [4, 1],
        bc: [3, 1],
        cb: [3, 1],
        cd: [3, 1],
        dc: [3, 1],
        ad: [2, 1],
        da: [2, 1],
        ac: [2, 1],
        ca: [2, 1],
        bd: [2, 1],
        db: [2, 1],
      },
      { a: "x", b: "o", c: "x", d: "x" },
    );
    const geometry = CreatePolychoronGeometry(diag, false);
    expect(errorSpy).not.toHaveBeenCalled();

    const indices = geometry.getIndex()?.array ?? [];
    const orientation = evaluateMeshOrientation(indices);
    expect(orientation.totalFaces).toBeGreaterThan(0);
    expect(orientation.conflictEdges).toBe(0);
  });

  test("polychora with (o x x o) builds with 0 conflict edges", () => {
    const diag = new CoxeterDynkinDiagram(
      {
        ab: [3, 1],
        ba: [3, 1],
        bc: [3, 1],
        cb: [3, 1],
        cd: [3, 1],
        dc: [3, 1],
        ad: [2, 1],
        da: [2, 1],
        ac: [2, 1],
        ca: [2, 1],
        bd: [2, 1],
        db: [2, 1],
      },
      { a: "o", b: "x", c: "x", d: "o" },
    );
    const geometry = CreatePolychoronGeometry(diag, false);
    expect(errorSpy).not.toHaveBeenCalled();

    const indices = geometry.getIndex()?.array ?? [];
    const orientation = evaluateMeshOrientation(indices);
    expect(orientation.totalFaces).toBeGreaterThan(0);
    expect(orientation.conflictEdges).toBe(0);
  });
});
