"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Core from "@/core/Core";
import { LatestPolychoronBuild } from "@/core/LatestPolychoronBuild";
import type { PolychoronMeshMode } from "@/core/PolychoronMeshData";
import { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import Canvas from "./Canvas";
import ControlButtons from "./ControlButtons";
import ControlPanel, { type BuildStatus } from "./ControlPanel";

interface MeshBuildRequest {
  diagram: CoxeterDynkinDiagram;
  mode: PolychoronMeshMode;
  paused: boolean;
  revision: number;
}

function initialDiagram() {
  return new CoxeterDynkinDiagram(
    { ab: [4, 1], bc: [3, 1], cd: [3, 1], ac: [2, 1], ad: [2, 1], bd: [2, 1] },
    { a: "x", b: "x", c: "x", d: "x" },
  );
}

export default function Main() {
  const [core, setCore] = useState<Core | null>(null);
  const [builder] = useState(
    () =>
      new LatestPolychoronBuild(
        () =>
          new Worker(new URL("../core/Polychoron.worker.ts", import.meta.url), {
            type: "module",
          }),
      ),
  );
  const latestRevision = useRef(0);
  const [buildRequest, setBuildRequest] = useState<MeshBuildRequest>(() => ({
    diagram: initialDiagram(),
    mode: "face-frame",
    revision: 0,
    paused: false,
  }));
  const [status, setStatus] = useState<BuildStatus>({ state: "pending" });
  const [dimension, setDimension] = useState(0);
  const [rotationMode, setRotationMode] = useState(false);

  const reportError = useCallback((error: unknown) => {
    setStatus({
      state: "error",
      message: error instanceof Error ? error.message : String(error),
    });
  }, []);

  const updateBuildRequest = useCallback(
    (update: (previous: MeshBuildRequest) => MeshBuildRequest) => {
      const revision = ++latestRevision.current;
      builder.cancel();
      setBuildRequest((previous) => ({ ...update(previous), revision }));
    },
    [builder],
  );

  const requestBuild = useCallback(
    (diagram?: CoxeterDynkinDiagram | null) => {
      updateBuildRequest((previous) => ({
        ...previous,
        diagram: diagram ?? previous.diagram,
        paused: diagram === undefined ? previous.paused : diagram === null,
      }));
    },
    [updateBuildRequest],
  );

  function toggleMeshMode() {
    updateBuildRequest((previous) => ({
      ...previous,
      mode: previous.mode === "face-frame" ? "cell-frame" : "face-frame",
    }));
  }

  useEffect(() => {
    if (
      !core ||
      buildRequest.paused ||
      buildRequest.revision !== latestRevision.current
    )
      return;
    setStatus({ state: "pending" });

    const { labels, nodeMarks } = buildRequest.diagram;
    return builder.schedule(
      { labels, nodeMarks, mode: buildRequest.mode },
      (result) => {
        if (result.status === "error") {
          reportError(result.message);
          return;
        }
        try {
          const rank = buildRequest.diagram
            .mergeCoincidentMirrors()
            .getDimension();
          core.setPolychoron(result.mesh, rank);
          setDimension(rank);
          setStatus({ state: "success", durationMs: result.durationMs });
        } catch (error) {
          reportError(error);
        }
      },
    );
  }, [builder, core, buildRequest, reportError]);

  const handleToggleVR = async () => {
    if (!core) return;
    if (!(await core.checkWebXRSupport())) {
      alert("お使いのブラウザまたはデバイスはWebXRをサポートしていません。");
      return;
    }
    try {
      await core.toggleVRMode();
    } catch (error) {
      console.error("VRモードの切り替えに失敗しました:", error);
      alert(
        "VRモードの切り替えに失敗しました。ヘッドセットの接続をご確認ください。",
      );
    }
  };

  return (
    <main className="relative w-screen h-[calc(100vh-var(--header-height))] overflow-hidden">
      <h1 className="sr-only">
        Polychora — 4次元一様多胞体を観察するWebアプリケーション
      </h1>
      <ControlPanel
        diagram={buildRequest.diagram}
        onDiagramEdit={requestBuild}
        status={status}
      />
      <Canvas
        onReady={setCore}
        onError={reportError}
        onRebuild={requestBuild}
      />
      <ControlButtons
        canRotateIn4D={dimension === 4}
        rotationMode={rotationMode}
        onToggleRotationMode={() => {
          if (!core) return;
          core.dragRotatesIn4D = !rotationMode;
          setRotationMode(!rotationMode);
        }}
        mode={buildRequest.mode}
        onToggleMeshMode={toggleMeshMode}
        onDownloadGLB={() => core?.downloadGLB()}
        onReset={() => core?.resetView()}
        onToggleVR={handleToggleVR}
      />
    </main>
  );
}
