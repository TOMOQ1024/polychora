"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Core from "@/core/Core";
import { LatestPolychoronBuild } from "@/core/LatestPolychoronBuild";
import { CoxeterDynkinDiagram } from "@/maths/CoxeterDynkinDiagram";
import Canvas from "./Canvas";
import ControlButtons from "./ControlButtons";
import ControlPanel, { type BuildStatus } from "./ControlPanel";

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
  const [buildRequest, setBuildRequest] = useState(() => ({
    diagram: initialDiagram(),
    revision: 0,
    paused: false,
  }));
  const [status, setStatus] = useState<BuildStatus>({ state: "pending" });

  const reportError = useCallback((error: unknown) => {
    setStatus({
      state: "error",
      message: error instanceof Error ? error.message : String(error),
    });
  }, []);

  const requestBuild = useCallback(
    (diagram?: CoxeterDynkinDiagram | null) => {
      const revision = ++latestRevision.current;
      builder.cancel();
      setBuildRequest((previous) => ({
        diagram: diagram ?? previous.diagram,
        revision,
        paused: diagram === undefined ? previous.paused : diagram === null,
      }));
    },
    [builder],
  );

  useEffect(() => {
    if (
      !core ||
      buildRequest.paused ||
      buildRequest.revision !== latestRevision.current
    )
      return;
    setStatus({ state: "pending" });

    return builder.schedule(buildRequest.diagram, (result) => {
      if (result.status === "error") {
        reportError(result.message);
        return;
      }
      try {
        core.setPolychoron(result.mesh);
        setStatus({ state: "success", durationMs: result.durationMs });
      } catch (error) {
        reportError(error);
      }
    });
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
        onDownloadGLB={() => core?.downloadGLB()}
        onReset={() => core?.resetView()}
        onToggleVR={handleToggleVR}
      />
    </main>
  );
}
