import { ImageResponse } from "next/og";
import { Mark } from "../apple-icon";

/** Ícone 512 do PWA (Android/instalação). */
export function GET() {
  return new ImageResponse(<Mark size={512} />, { width: 512, height: 512 });
}
