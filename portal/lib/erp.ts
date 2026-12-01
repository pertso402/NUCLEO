import "server-only";
import postgres from "postgres";
import type { ItemRow, PedidoRow, Range } from "./resultados";

/**
 * ERPs dos clientes (só leitura). Cada `erp_source` do cliente aponta para uma variável
 * `ERP_<SOURCE>_DB_URL` com o papel `relatorio_reader`, que só enxerga o schema `relatorio`
 * (sem dados pessoais). Cache de 60 s: os números não mudam a cada segundo.
 */
const pools = new Map<string, ReturnType<typeof postgres>>();

function pool(source: string): ReturnType<typeof postgres> | null {
  if (!/^[a-z0-9_]{2,40}$/.test(source)) return null;
  const url = process.env[`ERP_${source.toUpperCase()}_DB_URL`];
  if (!url) return null;
  let p = pools.get(source);
  if (!p) {
    p = postgres(url, { prepare: false, max: 2, idle_timeout: 20, connect_timeout: 10, ssl: "require" });
    pools.set(source, p);
  }
  return p;
}

export function erpConfigured(source: string | null): boolean {
  return Boolean(source && pool(source));
}

const cache = new Map<string, { at: number; data: unknown }>();
async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.data as T;
  const data = await fn();
  cache.set(key, { at: Date.now(), data });
  return data;
}

export async function loadPedidos(source: string, from: string, to: string): Promise<PedidoRow[]> {
  const sql = pool(source);
  if (!sql) return [];
  return cached(`p:${source}:${from}:${to}`, async () => {
    const rows = await sql<PedidoRow[]>`
      select dia::text as dia, canal, tipo_entrega, forma_pagamento, status, total_cents::int as total_cents, cliente_pedido_n::int as cliente_pedido_n
      from relatorio.pedidos where dia between ${from} and ${to}`;
    return [...rows];
  });
}

export async function loadTopItens(source: string, r: Range, limit = 5): Promise<ItemRow[]> {
  const sql = pool(source);
  if (!sql) return [];
  return cached(`i:${source}:${r.start}:${r.end}`, async () => {
    const rows = await sql<ItemRow[]>`
      select produto, sum(quantidade)::int as quantidade, sum(total_cents)::int as total_cents
      from relatorio.itens where dia between ${r.start} and ${r.end}
      group by produto order by sum(quantidade) desc limit ${limit}`;
    return [...rows];
  });
}
