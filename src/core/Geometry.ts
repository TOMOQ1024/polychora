import { type Vector3, Vector4 } from "three";
import type { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import { CoxeterNode } from "@/maths/CoxeterNode";
import { CreateAttributes } from "./Attributes";
import { createCellFrame } from "./CellFrame";
import { GetFundamentalDomain } from "./FundamentalDomain";
import {
  createLowerDimensionalFrame,
  createPointMarker,
} from "./LowerDimensionalFrame";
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

  const { reduced, domain } = measure("domain", () => {
    const reduced = diagram.mergeCoincidentMirrors();
    const domain =
      reduced.getDimension() === 0 ? null : GetFundamentalDomain(reduced);
    return { reduced, domain };
  });
  // 0次元の頂点は R⁴ の原点にあるため、単位球面への正規化は不要。
  if (!domain) return measure("mesh", createPointMarker);
  const active = reduced.getActiveGenerators();
  const inactive = reduced.gens.filter((gen) => !active.includes(gen));
  let activeDiagram = reduced;
  for (const gen of inactive) activeDiagram = activeDiagram.withoutGen(gen);
  const graph = measure("graph", () => new CoxeterNode(activeDiagram).build());
  const positions = measure("positions", () =>
    GetPositions(GetRepresentativeNodes(graph.nodes()), domain),
  );
  const polytope = measure("topology", () => graph.buildPolytope());

  return measure("mesh", () => {
    if (active.length < 4) {
      // 余った軸、または非活性な成分の法線は、軌道に直交する。
      const pole =
        reduced.gens.length < 4
          ? new Vector4(0, 0, 0, 1)
          : domain.normals[inactive[0]].clone().normalize();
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
