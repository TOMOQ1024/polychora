import { Vector4 } from "three";
import type { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";

/**
 * 鏡の Gram 行列を Cholesky 分解し、S³ 上の基本領域を定める。
 */
export function GetFundamentalDomain(diagram: CoxeterDynkinDiagram) {
  if (diagram.gens.length !== 4) {
    throw new Error("A spherical polychoron requires four mirrors");
  }

  // 鏡 B, C, D を先に置き、これらの交点 A を従来と同じ射影原点にする。
  const [first, ...rest] = diagram.gens;
  const generators = [...rest, first];
  const lower: number[][] = [];
  const seedCoordinates: number[] = [];
  const normals: Record<string, Vector4> = {};

  for (const [i, generator] of generators.entries()) {
    const row = [0, 0, 0, 0];
    lower.push(row);

    for (let j = 0; j < i; j++) {
      const other = generators[j];
      const label =
        diagram.labels[generator + other] ?? diagram.labels[other + generator];
      const angle = label ? (Math.PI * label[1]) / label[0] : NaN;
      if (!(angle > 0 && angle < Math.PI)) {
        throw new Error(
          `Invalid angle between mirrors ${generator} and ${other}`,
        );
      }

      let gramEntry = -Math.cos(angle);
      for (let k = 0; k < j; k++) {
        gramEntry -= row[k] * lower[j][k];
      }
      row[j] = gramEntry / lower[j][j];
    }

    let squaredDiagonal = 1;
    let seedDot = diagram.nodeMarks[generator] === "x" ? 1 : 0;
    for (let j = 0; j < i; j++) {
      squaredDiagonal -= row[j] * row[j];
      seedDot -= row[j] * seedCoordinates[j];
    }
    if (squaredDiagonal <= 1e-12) {
      throw new Error("The mirror Gram matrix must be positive definite");
    }
    row[i] = Math.sqrt(squaredDiagonal);
    seedCoordinates.push(seedDot / row[i]);
    normals[generator] = orientCoordinates(row);
  }

  const seed = orientCoordinates(seedCoordinates);
  if (seed.lengthSq() === 0) {
    throw new Error("At least one mirror must be marked x");
  }
  return { normals, seed: seed.normalize() };
}

function orientCoordinates([x, y, z, w]: number[]) {
  return new Vector4(-x, -y, -z, -w);
}
