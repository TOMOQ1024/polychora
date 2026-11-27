import type { Vector4 } from "three";
import type { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import type { CoxeterNode } from "@/maths/CoxeterNode";
import { GetFundamentalDomain } from "./FundamentalDomain";

/**
 * 基本領域の初期点に鏡映を適用し、S³ 上の頂点座標を得る。
 */
export function GetPositions(
  representativeNodes: Set<CoxeterNode>,
  diagram: CoxeterDynkinDiagram,
): Record<string, Vector4> {
  const { normals, seed } = GetFundamentalDomain(diagram);
  const positions: Record<string, Vector4> = { "": seed };

  for (const { coordinate } of representativeNodes) {
    let point = seed;
    for (let j = coordinate.length - 1; j >= 0; j--) {
      const suffix = coordinate.slice(j);
      const cached = positions[suffix];
      if (cached) {
        point = cached;
        continue;
      }
      const normal = normals[coordinate[j]];
      point = point.clone().addScaledVector(normal, -2 * normal.dot(point));
      positions[suffix] = point;
    }
  }
  return positions;
}
