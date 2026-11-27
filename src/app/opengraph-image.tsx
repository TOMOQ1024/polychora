import { ImageResponse } from "next/og";
import {
  createTesseractDiagram,
  renderPolychoronDataUrl,
} from "./og-polychoron";
import { SITE_NAME } from "./site";

export const alt = "Polychora — 4次元一様多胞体を観察するWebアプリケーション";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const POLYCHORON_SIZE = 420;

export default function OpenGraphImage() {
  const polychoronSrc = renderPolychoronDataUrl({
    diagram: createTesseractDiagram(),
    mode: "face-frame",
    size: POLYCHORON_SIZE,
    padding: 0.05,
    rotation: [0.42, -0.58, 0.14],
  });

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        backgroundColor: "#000000",
        color: "#ffffff",
        fontFamily: "monospace",
        padding: "56px 76px",
        justifyContent: "space-between",
        alignItems: "center",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "24px",
          left: "24px",
          right: "24px",
          bottom: "24px",
          border: "2px solid rgba(255, 255, 255, 0.22)",
          display: "flex",
        }}
      />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          height: "468px",
          width: "520px",
          paddingTop: "12px",
          paddingBottom: "12px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            marginTop: "96px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "92px",
              fontWeight: 700,
              letterSpacing: "-0.03em",
              lineHeight: 1,
            }}
          >
            {SITE_NAME}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "24px",
              letterSpacing: "0.06em",
              color: "rgba(255, 255, 255, 0.72)",
            }}
          >
            4D Uniform Polychora Viewer
          </div>
        </div>

        <div
          style={{
            display: "flex",
            fontSize: "22px",
            color: "rgba(255, 255, 255, 0.5)",
            letterSpacing: "0.04em",
          }}
        >
          polychora.tomoq.net
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "24px",
          width: "460px",
        }}
      >
        {/* biome-ignore lint/performance/noImgElement: ImageResponse requires plain img elements */}
        <img
          src={polychoronSrc}
          width={POLYCHORON_SIZE}
          height={POLYCHORON_SIZE}
          alt="Stereographically projected x x x x polychoron frame"
        />

        <svg
          width="244"
          height="32"
          viewBox="0 0 244 32"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Coxeter-Dynkin diagram for x x x x"
        >
          {[20, 88, 156, 224].map((cx) => (
            <g key={cx}>
              <circle
                cx={cx}
                cy="16"
                r="12"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.2"
              />
              <circle cx={cx} cy="16" r="5.5" fill="#ffffff" />
            </g>
          ))}
        </svg>
      </div>
    </div>,
    { ...size },
  );
}
