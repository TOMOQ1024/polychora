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
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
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
