import "server-only";
import { randomInt } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";

/**
 * Senhas do Portal do Cliente (Fase C). argon2id com os parâmetros recomendados pela OWASP
 * (19 MiB, 2 iterações). O cliente troca a senha no 1º acesso.
 */
const OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, OPTS);
}

export async function verifyPassword(stored: string, plain: string): Promise<boolean> {
  try {
    return await verify(stored, plain);
  } catch {
    return false;
  }
}

const WORDS = ["sol", "mar", "rio", "lua", "pao", "cafe", "flor", "brisa", "cacau", "limao", "manga", "uva", "trigo", "mel"];

/** Senha provisória fácil de ditar: "manga-4821". Forte o bastante porque vale até o 1º acesso. */
export function provisionalPassword(): string {
  return `${WORDS[randomInt(WORDS.length)]}-${String(randomInt(1000, 10000))}`;
}
