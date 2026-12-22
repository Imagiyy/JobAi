import { ImageResponse } from "next/og";

export const alt = "JobAI India — Verified Jobs, Internships & Gov/PSU Notices";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #0f172a 0%, #312e81 100%)",
          color: "#ffffff",
          padding: "72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "16px",
              background: "#6366f1",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "34px",
              fontWeight: 700,
            }}
          >
            J
          </div>
          <div style={{ fontSize: "36px", fontWeight: 700 }}>JobAI India</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ fontSize: "58px", fontWeight: 800, lineHeight: 1.1 }}>
            Legitimate internships, jobs &amp; Gov/PSU notices across India
          </div>
          <div style={{ fontSize: "26px", color: "#cbd5e1" }}>
            Electrical • Embedded • VLSI • Software • AI/Data • Finance • Operations
          </div>
        </div>

        <div style={{ fontSize: "22px", color: "#94a3b8" }}>
          Permitted company career boards &amp; official portals • Free guest browsing
        </div>
      </div>
    ),
    { ...size }
  );
}
