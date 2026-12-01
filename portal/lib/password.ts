import "server-only";
import { hash, verify } from "@node-rs/argon2";

/** argon2id com os mesmos parâmetros do NÚCLEO (OWASP: 19 MiB, 2 iterações). */
const OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (plain: string) => hash(plain, OPTS);

export async function verifyPassword(stored: string, plain: string): Promise<boolean> {
  try {
    return await verify(stored, plain);
  } catch {
    return false;
  }
}

/** Hash fixo para comparar quando o usuário não existe (mesmo tempo de resposta → não revela usuários). */
export const DUMMY_HASH = "$argon2id$v=19$m=19456,t=2,p=1$Awd4cGndeptdIS1S2ZOrOg$Tn2SAseffWNXqSbDsGrNrf35+yhq9oj9/gjSneySZHU";
