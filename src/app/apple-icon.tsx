import { ImageResponse } from "next/og";
import {
  createTesseractDiagram,
  renderPolychoronDataUrl,
} from "./og-polychoron";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

const ICON_SIZE = 156;

export default function AppleIcon() {
  const iconSrc = renderPolychoronDataUrl({
    diagram: createTesseractDiagram(),
    mode: "face-frame",
    size: ICON_SIZE,
    padding: 0.04,
    rotation: [0.42, -0.58, 0.14],
  });

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#000000",
      }}
    >
      {/* biome-ignore lint/performance/noImgElement: ImageResponse requires plain img elements */}
      <img src={iconSrc} width={ICON_SIZE} height={ICON_SIZE} alt="" />
    </div>,
    { ...size },
  );
}
