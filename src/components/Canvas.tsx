import { useEffect, useRef } from "react";
import Core from "@/core/Core";

interface CanvasProps {
  onReady: (core: Core) => void;
  onError: (error: unknown) => void;
  onRebuild: () => void;
}

export default function Canvas({ onReady, onError, onRebuild }: CanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = canvas?.parentElement;
    if (!canvas || !wrapper) return;

    let core: Core;
    try {
      core = new Core(canvas);
    } catch (error) {
      onError(error);
      return;
    }

    const observer = new ResizeObserver(() => core.resizeCanvas());
    observer.observe(wrapper);
    core.resizeCanvas();
    onReady(core);

    let drag:
      | { id: number; x: number; y: number; orbitEnabled: boolean }
      | undefined;

    function startRotation(event: PointerEvent) {
      if (
        drag ||
        event.button !== 0 ||
        !event.isPrimary ||
        !core.shouldRotateIn4D(event.shiftKey)
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        orbitEnabled: core.ctrls.enabled,
      };
      core.ctrls.enabled = false;
      canvas?.setPointerCapture(event.pointerId);
    }

    function moveRotation(event: PointerEvent) {
      if (!drag || drag.id !== event.pointerId) return;
      core.rotateIn4D(event.clientX - drag.x, event.clientY - drag.y);
      drag.x = event.clientX;
      drag.y = event.clientY;
    }

    function stopRotation(event: PointerEvent) {
      if (!drag || drag.id !== event.pointerId) return;
      core.ctrls.enabled = drag.orbitEnabled;
      drag = undefined;
      if (canvas?.hasPointerCapture(event.pointerId))
        canvas.releasePointerCapture(event.pointerId);
    }

    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (
        event.shiftKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.repeat ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            target.matches("input, textarea, select")))
      )
        return;

      if (event.key === "f") {
        const fullscreen = document.fullscreenElement
          ? document.exitFullscreen()
          : wrapper?.requestFullscreen();
        fullscreen?.catch(onError);
      } else if (event.key === "e") {
        core.downloadGLB();
      } else if (event.key === "p") {
        onRebuild();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    canvas.addEventListener("pointerdown", startRotation, true);
    canvas.addEventListener("pointermove", moveRotation);
    const stopEvents = [
      "pointerup",
      "pointercancel",
      "lostpointercapture",
    ] as const;
    for (const event of stopEvents)
      canvas.addEventListener(event, stopRotation);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      canvas.removeEventListener("pointerdown", startRotation, true);
      canvas.removeEventListener("pointermove", moveRotation);
      for (const event of stopEvents)
        canvas.removeEventListener(event, stopRotation);
      if (drag && canvas.hasPointerCapture(drag.id))
        canvas.releasePointerCapture(drag.id);
      observer.disconnect();
      core.dispose();
    };
  }, [onReady, onError, onRebuild]);

  return (
    <div className="fixed top-[var(--header-height)] left-0 w-screen h-[calc(100vh-var(--header-height))] z-0">
      <canvas
        ref={canvasRef}
        width={800}
        height={600}
        className="w-full h-full block"
      />
    </div>
  );
}
