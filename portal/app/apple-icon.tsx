import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ícone da tela de início do iPhone: fundo preto, faixa diagonal laranja, "Ae". */
export default function AppleIcon() {
  return new ImageResponse(<Mark size={180} />, size);
}

export function Mark({ size: s }: { size: number }) {
  return (
    <div style={{ width: s, height: s, background: "#0A0A0A", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
      <div style={{ position: "absolute", left: -s * 0.2, top: s * 0.5, width: s * 1.4, height: s * 0.16, background: "#FF4D00", transform: "rotate(-15deg)" }} />
      <div style={{ display: "flex", fontSize: s * 0.42, fontWeight: 900, color: "#FFFFFF", letterSpacing: -2 }}>
        A<span style={{ color: "#FF4D00" }}>e</span>
      </div>
    </div>
  );
}
