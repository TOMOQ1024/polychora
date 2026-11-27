import type { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import type {
  PolychoronMeshData,
  PolychoronMeshMode,
} from "./PolychoronMeshData";

export type PolychoronBuildInput = Pick<
  CoxeterDynkinDiagram,
  "labels" | "nodeMarks"
> & { mode: PolychoronMeshMode };

export type PolychoronBuildResult =
  | { status: "success"; mesh: PolychoronMeshData; durationMs: number }
  | { status: "error"; message: string };
