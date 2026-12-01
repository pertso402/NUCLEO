import { ImageResponse } from "next/og";
import { currentClient } from "@/lib/brand";
import { Mark } from "./apple-icon";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** Favicon com a inicial do negócio. */
export default async function Icon() {
  const c = await currentClient();
  return new ImageResponse(<Mark size={64} letter={c?.name} color={c?.brand_color} />, size);
}
