import { Vector3, Vector4 } from "three";
import type { Polytope } from "@/maths/Polytope";

/** S³ 上の頂点を描画用のジャイロベクトル座標に射影する。 */
export function ProjectPositions(
  positions: Record<string, Vector4>,
  polytope: Polytope,
) {
  const vertices = Object.entries(positions);
  const poleMoved = vertices.some(([, point]) => point.w > 0.99);
  const pole = poleMoved
    ? chooseCellPole(positions, polytope)
    : new Vector4(0, 0, 0, 1);
  const axis = new Vector3(pole.x, pole.y, pole.z);
  const sin = axis.length();
  const cos = pole.w;
  if (sin === 0 && cos < 0) axis.set(1, 0, 0);
  axis.normalize();
  const projected: Record<string, Vector3> = {};

  for (const [coordinate, point] of vertices) {
    const xyz = new Vector3(point.x, point.y, point.z);
    const parallel = xyz.dot(axis);
    const w = sin * parallel + cos * point.w;
    xyz.addScaledVector(axis, (cos - 1) * parallel - sin * point.w);
    // 単位球面上では 1 - w は極までの弦長の二乗の半分に等しい。
    const denominator = (xyz.lengthSq() + (1 - w) ** 2) / 2;
    projected[coordinate] = xyz.divideScalar(denominator);
  }
  return { projected, poleMoved };
}

// 頂点が極に近い場合は、もとの極に最も近い胞の中心から射影する。
function chooseCellPole(
  positions: Record<string, Vector4>,
  polytope: Polytope,
) {
  let pole: Vector4 | undefined;
  for (const cell of polytope.children) {
    const center = new Vector4(0, 0, 0, 0);
    for (const nodeSet of cell.identicalNodeSets) {
      const representative = nodeSet.values().next().value;
      if (representative) center.add(positions[representative.coordinate]);
    }
    if (center.lengthSq() === 0) continue;
    center.normalize();
    if (!pole || center.w > pole.w) pole = center;
  }
  if (!pole)
    throw new Error("Could not choose a stereographic projection pole");
  return pole;
}
