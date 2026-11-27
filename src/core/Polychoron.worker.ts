/// <reference lib="webworker" />

import { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import { CreatePolychoronMeshData } from "./Geometry";
import type {
  PolychoronBuildInput,
  PolychoronBuildResult,
} from "./PolychoronBuildMessages";

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = ({ data }: MessageEvent<PolychoronBuildInput>) => {
  try {
    const start = performance.now();
    const diagram = new CoxeterDynkinDiagram(data.labels, data.nodeMarks);
    const mesh = CreatePolychoronMeshData(diagram, undefined, data.mode);
    const result: PolychoronBuildResult = {
      status: "success",
      mesh,
      durationMs: performance.now() - start,
    };
    scope.postMessage(result, [
      mesh.positions.buffer,
      mesh.colors.buffer,
      mesh.indices.buffer,
    ]);
  } catch (error) {
    const result: PolychoronBuildResult = {
      status: "error",
      message: error instanceof Error ? error.message : String(error),
    };
    scope.postMessage(result);
  }
};
