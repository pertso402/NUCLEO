import { NextResponse, type NextRequest } from "next/server";
import { clearSession } from "@/lib/session";

/** Sair: apaga a sessão e volta pro login. POST pelo botão; GET para links antigos/sessão inválida. */
async function out(request: NextRequest) {
  await clearSession();
  return NextResponse.redirect(new URL("/login", request.url), 303);
}
export const GET = out;
export const POST = out;
