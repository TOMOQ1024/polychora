import type { Vector3 } from "three";
import type { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import { CoxeterNode } from "@/maths/CoxeterNode";
import { CreateAttributes } from "./Attributes";
import { createCellFrame } from "./CellFrame";
import { GetFundamentalDomain } from "./FundamentalDomain";
import { createLowerDimensionalFrame } from "./LowerDimensionalFrame";
import {
  geometryFromMeshData,
  orientClosedMeshOutward,
  type PolychoronMeshData,
  type PolychoronMeshMode,
} from "./PolychoronMeshData";
import { GetPositions } from "./Positions";
import { GetRepresentativeNodes } from "./RepresentativeNodes";
import {
  createStereographicProjector,
  selectStereographicProjection,
} from "./StereographicProjection";

type BuildStage = "domain" | "graph" | "positions" | "topology" | "mesh";
type StageObserver = (stage: BuildStage, durationMs: number) => void;

/** 基本領域を検証してから、群・座標・接続関係・描画メッシュを構築する。 */
export function CreatePolychoronMeshData(
  diagram: CoxeterDynkinDiagram,
  onStage?: StageObserver,
  mode: PolychoronMeshMode = "face-frame",
): PolychoronMeshData {
  function measure<T>(stage: BuildStage, work: () => T): T {
    if (!onStage) return work();
    const start = performance.now();
    const value = work();
    onStage(stage, performance.now() - start);
    return value;
  }

  const domain = measure("domain", () => GetFundamentalDomain(diagram));
  const active = diagram.getActiveGenerators();
  const inactive = diagram.gens.filter((gen) => !active.includes(gen));
  let activeDiagram = diagram;
  for (const gen of inactive) activeDiagram = activeDiagram.withoutGen(gen);
  const graph = measure("graph", () => new CoxeterNode(activeDiagram).build());
  const positions = measure("positions", () =>
    GetPositions(GetRepresentativeNodes(graph.nodes()), domain),
  );
  const polytope = measure("topology", () => graph.buildPolytope());

  return measure("mesh", () => {
    if (inactive.length > 0) {
      // 非活性な成分の法線は軌道に直交するため、頂点が射影の極に来ない。
      const pole = domain.normals[inactive[0]].clone().normalize();
      if (pole.w < 0) pole.negate();
      return createLowerDimensionalFrame(
        polytope,
        positions,
        createStereographicProjector(pole),
      );
    }
    const { project, poleMoved } = selectStereographicProjection(
      positions,
      polytope,
    );
    if (mode === "cell-frame")
      return createCellFrame(polytope, positions, project);
    const projected: Record<string, Vector3> = {};
    for (const [key, point] of Object.entries(positions)) {
      projected[key] = project(point);
    }
    const mesh = CreateAttributes(projected, polytope);
    if (poleMoved) orientClosedMeshOutward(mesh.indices, mesh.positions);
    return mesh;
  });
}

export function CreatePolychoronGeometry(
  diagram: CoxeterDynkinDiagram,
  onStage?: StageObserver,
  mode?: PolychoronMeshMode,
) {
  return geometryFromMeshData(CreatePolychoronMeshData(diagram, onStage, mode));
}
