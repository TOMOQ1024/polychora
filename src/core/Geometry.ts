import { Vector3 } from "three";
import type { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import { CoxeterNode } from "@/maths/CoxeterNode";
import { CreateAttributes } from "./Attributes";
import { GetFundamentalDomain } from "./FundamentalDomain";
import {
  geometryFromMeshData,
  type PolychoronMeshData,
} from "./PolychoronMeshData";
import { GetPositions } from "./Positions";
import { GetRepresentativeNodes } from "./RepresentativeNodes";
import { ProjectPositions } from "./StereographicProjection";

type BuildStage = "domain" | "graph" | "positions" | "topology" | "mesh";
type StageObserver = (stage: BuildStage, durationMs: number) => void;

/** 基本領域を検証してから、群・座標・接続関係・描画メッシュを構築する。 */
export function CreatePolychoronMeshData(
  diagram: CoxeterDynkinDiagram,
  onStage?: StageObserver,
): PolychoronMeshData {
  function measure<T>(stage: BuildStage, work: () => T): T {
    if (!onStage) return work();
    const start = performance.now();
    const value = work();
    onStage(stage, performance.now() - start);
    return value;
  }

  if (diagram.isVolumeless()) {
    throw new Error("この図形の次元は4未満です。");
  }
  const domain = measure("domain", () => GetFundamentalDomain(diagram));
  const graph = measure("graph", () => new CoxeterNode(diagram).build());
  const positions = measure("positions", () =>
    GetPositions(GetRepresentativeNodes(graph.nodes()), domain),
  );
  const polytope = measure("topology", () => graph.buildPolytope());

  return measure("mesh", () => {
    const { projected, poleMoved } = ProjectPositions(positions, polytope);
    const mesh = CreateAttributes(projected, polytope);
    if (poleMoved) orientProjectedFrame(mesh.indices, mesh.positions);
    return mesh;
  });
}

export function CreatePolychoronGeometry(
  diagram: CoxeterDynkinDiagram,
  onStage?: StageObserver,
) {
  return geometryFromMeshData(CreatePolychoronMeshData(diagram, onStage));
}

// 射影の極を移した場合、閉じたフレームの外向きを射影後の符号付き体積で判定する。
function orientProjectedFrame(
  triangles: PolychoronMeshData["indices"],
  positions: PolychoronMeshData["positions"],
) {
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  let volume = 0;
  for (let i = 0; i < triangles.length; i += 3) {
    a.fromArray(positions, 3 * triangles[i]);
    b.fromArray(positions, 3 * triangles[i + 1]);
    c.fromArray(positions, 3 * triangles[i + 2]);
    volume += a.dot(b.cross(c));
  }
  if (volume < 0) {
    for (let i = 0; i < triangles.length; i += 3) {
      [triangles[i + 1], triangles[i + 2]] = [
        triangles[i + 2],
        triangles[i + 1],
      ];
    }
  }
}
