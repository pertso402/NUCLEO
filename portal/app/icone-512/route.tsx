import { ImageResponse } from "next/og";
import { currentClient } from "@/lib/brand";
import { Mark } from "../apple-icon";

export const dynamic = "force-dynamic";

/** Ícone 512 do PWA com a inicial do negócio. */
export async function GET() {
  const c = await currentClient();
  return new ImageResponse(<Mark size={512} letter={c?.name} color={c?.brand_color} />, { width: 512, height: 512 });
}
