import {
  Box,
  Download,
  Home,
  Layers2,
  Orbit,
  RectangleGoggles,
} from "lucide-react";
import type { PolychoronMeshMode } from "@/core/PolychoronMeshData";

export interface ControlButtonsProps {
  mode: PolychoronMeshMode;
  canRotateIn4D: boolean;
  rotationMode: boolean;
  onToggleRotationMode: () => void;
  onToggleMeshMode: () => void;
  onDownloadGLB: () => void;
  onReset: () => void;
  onToggleVR: () => void;
}

export default function ControlButtons({
  mode,
  canRotateIn4D,
  rotationMode,
  onToggleRotationMode,
  onToggleMeshMode,
  onDownloadGLB,
  onReset,
  onToggleVR,
}: ControlButtonsProps) {
  const cellFrame = mode === "cell-frame";
  return (
    <div className="absolute top-4 right-4 flex flex-col gap-2">
      <button
        type="button"
        className="w-10 h-10 border-2 border-[var(--border-color)] bg-[var(--background-color)] text-[var(--text-color)] cursor-pointer flex items-center justify-center hover:scale-95 active:invert aria-pressed:invert disabled:opacity-40 disabled:cursor-default"
        onClick={onToggleRotationMode}
        disabled={!canRotateIn4D}
        aria-label="4次元回転モード"
        aria-pressed={canRotateIn4D && rotationMode}
        title="4次元回転モード（Shift＋ドラッグでも回転）"
      >
        <Orbit size={16} />
      </button>
      <button
        type="button"
        className="w-10 h-10 border-2 border-[var(--border-color)] bg-[var(--background-color)] text-[var(--text-color)] cursor-pointer flex items-center justify-center hover:scale-95 active:invert"
        onClick={onDownloadGLB}
        title="GLBファイルとしてダウンロード"
      >
        <Download size={16} />
      </button>
      <button
        type="button"
        className="w-10 h-10 border-2 border-[var(--border-color)] bg-[var(--background-color)] text-[var(--text-color)] cursor-pointer flex items-center justify-center hover:scale-95 active:invert"
        onClick={onReset}
        title="描画設定をリセット"
      >
        <Home size={16} />
      </button>
      <button
        type="button"
        className="w-10 h-10 border-2 border-[var(--border-color)] bg-[var(--background-color)] text-[var(--text-color)] cursor-pointer flex items-center justify-center hover:scale-95 active:invert"
        onClick={onToggleMeshMode}
        aria-label="胞フレームで表示"
        aria-pressed={cellFrame}
        title={cellFrame ? "面フレームに切り替え" : "胞フレームに切り替え"}
      >
        {cellFrame ? <Box size={16} /> : <Layers2 size={16} />}
      </button>
      <button
        type="button"
        className="w-10 h-10 border-2 border-[var(--border-color)] bg-[var(--background-color)] text-[var(--text-color)] cursor-pointer flex items-center justify-center hover:scale-95 active:invert"
        onClick={onToggleVR}
        title="VRモードに切り替え"
      >
        <RectangleGoggles size={16} />
      </button>
    </div>
  );
}
