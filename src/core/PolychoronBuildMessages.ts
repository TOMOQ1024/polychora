import type { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import type { PolychoronMeshData } from "./PolychoronMeshData";

export type PolychoronBuildInput = Pick<
  CoxeterDynkinDiagram,
  "labels" | "nodeMarks"
>;

export type PolychoronBuildResult =
  | { status: "success"; mesh: PolychoronMeshData; durationMs: number }
  | { status: "error"; message: string };
