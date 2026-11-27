import { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import { CreatePolychoronGeometry } from "./Geometry";

/**
 * メッシュの有向辺の一貫性を評価する
 * 閉じた2多様体（あるいは各胞のソリッドフレーム）において、
 * 向きが正しく揃っていれば、共有辺 (u, v) に対する逆向き (v, u) が現れ、
 * 同じ向き (u, v) が2回現れる衝突（conflictEdges）は 0 となる。
 */
function evaluateMeshOrientation(
  indices: ArrayLike<number>,
  positions?: ArrayLike<number>,
): {
  totalFaces: number;
  conflictEdges: number;
  matchedPairs: number;
  signedVolume: number;
} {
  const directedEdges = new Map<string, number>();

  let signedVolume = 0;
  if (positions) {
    for (let i = 0; i < indices.length; i += 3) {
      const ia = indices[i] * 3;
      const ib = indices[i + 1] * 3;
      const ic = indices[i + 2] * 3;
      const ax = positions[ia],
        ay = positions[ia + 1],
        az = positions[ia + 2];
      const bx = positions[ib],
        by = positions[ib + 1],
        bz = positions[ib + 2];
      const cx = positions[ic],
        cy = positions[ic + 1],
        cz = positions[ic + 2];

      // det([a, b, c]) = a . (b x c)
      const crossX = by * cz - bz * cy;
      const crossY = bz * cx - bx * cz;
      const crossZ = bx * cy - by * cx;
      signedVolume += (ax * crossX + ay * crossY + az * crossZ) / 6.0;
    }
  }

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
    signedVolume,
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

  test("default polychora (4 3 3) (x x x x) builds with outward orientation", () => {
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
      { a: "x", b: "x", c: "x", d: "x" },
    );
    const geometry = CreatePolychoronGeometry(diag, false);
    expect(errorSpy).not.toHaveBeenCalled();

    const indices = geometry.getIndex()?.array ?? [];
    const positions = geometry.getAttribute("position")?.array;
    const orientation = evaluateMeshOrientation(indices, positions);
    expect(orientation.totalFaces).toBeGreaterThan(0);
    expect(orientation.conflictEdges).toBe(0);
    expect(orientation.signedVolume).toBeGreaterThan(0);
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
    const positions = geometry.getAttribute("position")?.array;
    const orientation = evaluateMeshOrientation(indices, positions);
    expect(orientation.totalFaces).toBeGreaterThan(0);
    expect(orientation.conflictEdges).toBe(0);
    expect(orientation.signedVolume).toBeGreaterThan(0);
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
    const positions = geometry.getAttribute("position")?.array;
    const orientation = evaluateMeshOrientation(indices, positions);
    expect(orientation.totalFaces).toBeGreaterThan(0);
    expect(orientation.conflictEdges).toBe(0);
    expect(orientation.signedVolume).toBeGreaterThan(0);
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
    const positions = geometry.getAttribute("position")?.array;
    const orientation = evaluateMeshOrientation(indices, positions);
    expect(orientation.totalFaces).toBeGreaterThan(0);
    expect(orientation.conflictEdges).toBe(0);
    expect(orientation.signedVolume).toBeGreaterThan(0);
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
    const positions = geometry.getAttribute("position")?.array;
    const orientation = evaluateMeshOrientation(indices, positions);
    expect(orientation.totalFaces).toBeGreaterThan(0);
    expect(orientation.conflictEdges).toBe(0);
    expect(orientation.signedVolume).toBeGreaterThan(0);
  });

  test("polychora with (o x x x) - 1 unringed", () => {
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
      { a: "o", b: "x", c: "x", d: "x" },
    );
    const geometry = CreatePolychoronGeometry(diag, false);
    const indices = geometry.getIndex()?.array ?? [];
    const positions = geometry.getAttribute("position")?.array;
    const orientation = evaluateMeshOrientation(indices, positions);
    expect(orientation.conflictEdges).toBe(0);
    expect(orientation.signedVolume).toBeGreaterThan(0);
  });

  test("polychora with (x o o x) - 2 unringed", () => {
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
      { a: "x", b: "o", c: "o", d: "x" },
    );
    const geometry = CreatePolychoronGeometry(diag, false);
    const indices = geometry.getIndex()?.array ?? [];
    const positions = geometry.getAttribute("position")?.array;
    const orientation = evaluateMeshOrientation(indices, positions);
    expect(orientation.conflictEdges).toBe(0);
    expect(orientation.signedVolume).toBeGreaterThan(0);
  });

  test("regular 5-cell projects to a finite outward-facing frame", () => {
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
      { a: "o", b: "o", c: "o", d: "x" },
    );
    const geometry = CreatePolychoronGeometry(diag, false);
    const indices = geometry.getIndex()?.array ?? [];
    const positions = geometry.getAttribute("position").array;
    expect(positions.length).toBeGreaterThan(0);
    expect(positions.every(Number.isFinite)).toBe(true);
    const orientation = evaluateMeshOrientation(indices, positions);
    expect(orientation.conflictEdges).toBe(0);
    expect(orientation.signedVolume).toBeGreaterThan(0);
  });
});
