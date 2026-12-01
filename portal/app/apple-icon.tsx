import { ImageResponse } from "next/og";
import { currentClient } from "@/lib/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ícone da tela de início: inicial do negócio na cor dele (padrão laranja), com a faixa diagonal. */
export default async function AppleIcon() {
  const c = await currentClient();
  return new ImageResponse(<Mark size={180} letter={c?.name} color={c?.brand_color} />, size);
}

export function Mark({ size: s, letter, color }: { size: number; letter?: string | null; color?: string | null }) {
  const brand = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#C8FF2E";
  const l = (letter ?? "•").trim().charAt(0).toUpperCase() || "•";
  return (
    <div style={{ width: s, height: s, background: "#05060A", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
      <div style={{ position: "absolute", left: -s * 0.2, top: s * 0.62, width: s * 1.4, height: s * 0.14, background: brand, transform: "rotate(-15deg)" }} />
      <div style={{ display: "flex", fontSize: s * 0.52, fontWeight: 900, color: "#FFFFFF" }}>{l}</div>
    </div>
  );
}
