import { ImageResponse } from "next/og";
import {
  createTesseractDiagram,
  renderPolychoronDataUrl,
} from "./og-polychoron";

export const size = {
  width: 64,
  height: 64,
};
export const contentType = "image/png";

export default function Icon() {
  const iconSrc = renderPolychoronDataUrl({
    diagram: createTesseractDiagram(),
    mode: "face-frame",
    size: size.width,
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
        backgroundColor: "transparent",
      }}
    >
      {/* biome-ignore lint/performance/noImgElement: ImageResponse requires plain img elements */}
      <img src={iconSrc} width={size.width} height={size.height} alt="" />
    </div>,
    { ...size },
  );
}
