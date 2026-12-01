"use client";

import type { ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisMoney, brl, brlCompact } from "./ui";

const TICK = { fill: "var(--text-2)", fontSize: 11, fontFamily: "var(--font-geist-mono), monospace" };
const GRID = "var(--line)";

function Tip({ active, payload, label, fmtLabel }: { active?: boolean; payload?: readonly { name?: string | number; value?: number | string; color?: string }[]; label?: ReactNode; fmtLabel?: (l: ReactNode) => ReactNode }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-sm border border-line-strong bg-bg-3 px-3 py-2 text-xs">
      <p className="mb-1 text-text-2">{fmtLabel ? fmtLabel(label) : label}</p>
      {payload
        .filter((p) => typeof p.value === "number")
        .map((p) => (
          <p key={String(p.name)} className="num flex items-center gap-2 text-text-0">
            <span className="size-2 rounded-full" style={{ background: p.color }} />
            <span className="text-text-1">{p.name}</span>
            <span className="ml-auto pl-3">{brl(p.value as number)}</span>
          </p>
        ))}
    </div>
  );
}

/** Hoje × mesmo dia da semana passada, acumulado hora a hora. */
export function HojeChart({ data, horaAgora }: { data: { hora: number; hoje: number; semanaPassada: number }[]; horaAgora: number }) {
  // acumulado hora a hora (sem reatribuir variável no render)
  const shown = data.filter((d) => d.hora >= 9 && d.hora <= 23);
  const rows = shown.map((d, i) => {
    const upTo = shown.slice(0, i + 1);
    return {
      h: `${d.hora}h`,
      hoje: d.hora <= horaAgora ? upTo.reduce((s, x) => s + x.hoje, 0) : undefined,
      semana: upTo.reduce((s, x) => s + x.semanaPassada, 0),
    };
  });
  return (
    <div className="h-48" role="img" aria-label="Faturamento acumulado de hoje comparado com a semana passada">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="gVolt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--volt)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--volt)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />
          <XAxis dataKey="h" tick={TICK} axisLine={false} tickLine={false} interval={2} />
          <YAxis tickFormatter={axisMoney} tick={TICK} axisLine={false} tickLine={false} width={40} />
          <Tooltip content={<Tip />} cursor={{ stroke: "var(--line-strong)" }} />
          <Area type="monotone" dataKey="semana" name="Semana passada" stroke="var(--text-2)" strokeDasharray="4 4" fill="none" isAnimationActive={false} />
          <Area type="monotone" dataKey="hoje" name="Hoje" stroke="var(--volt)" strokeWidth={2} fill="url(#gVolt)" isAnimationActive={false} connectNulls={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barras por dia (ou semana), com destaque no último. */
export function Barras({ data, label, color = "var(--volt)", fmtLabel }: { data: { k: string; v: number }[]; label: (k: string) => string; color?: string; fmtLabel?: (k: string) => string }) {
  return (
    <div className="h-44" role="img" aria-label="Faturamento por período">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 0, bottom: 0, left: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />
          <XAxis dataKey="k" tickFormatter={label} tick={TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tickFormatter={axisMoney} tick={TICK} axisLine={false} tickLine={false} width={40} />
          <Tooltip content={<Tip fmtLabel={(l) => (fmtLabel ? fmtLabel(String(l)) : String(l))} />} cursor={{ fill: "var(--line)" }} />
          <Bar dataKey="v" name="Faturamento" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={d.k} fill={color} fillOpacity={i === data.length - 1 ? 1 : 0.55} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const PALETTE = ["var(--volt)", "var(--ion)", "var(--plasma)", "var(--ember)", "var(--gold)", "var(--flare)", "var(--text-2)"];

/** Rosca de participação (canais, categorias). */
export function Rosca({ data, total, center }: { data: { nome: string; v: number }[]; total: number; center: string }) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[11rem]" role="img" aria-label="Participação">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data.length ? data : [{ nome: "—", v: 1 }]} dataKey="v" nameKey="nome" innerRadius="70%" outerRadius="100%" paddingAngle={data.length > 1 ? 2 : 0} stroke="none" isAnimationActive={false}>
            {(data.length ? data : [{ nome: "—", v: 1 }]).map((_, i) => (
              <Cell key={i} fill={data.length ? PALETTE[i % PALETTE.length] : "var(--line)"} />
            ))}
          </Pie>
          {data.length > 0 && <Tooltip content={<Tip />} />}
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-lg text-text-0">{brlCompact(total)}</span>
        <span className="text-[11px] text-text-2">{center}</span>
      </div>
    </div>
  );
}
export const corDe = (i: number) => PALETTE[i % PALETTE.length]!;

/** Entradas × despesas por mês, com a linha do resultado. */
export function MesesChart({ data, label }: { data: { mes: string; entradas: number; despesas: number; resultado: number }[]; label: (k: string) => string }) {
  return (
    <div className="h-52" role="img" aria-label="Entradas, despesas e resultado por mês">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 6, right: 0, bottom: 0, left: 0 }} barGap={2} barCategoryGap="25%">
          <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />
          <XAxis dataKey="mes" tickFormatter={label} tick={TICK} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={axisMoney} tick={TICK} axisLine={false} tickLine={false} width={40} />
          <Tooltip content={<Tip fmtLabel={(l) => label(String(l))} />} cursor={{ fill: "var(--line)" }} />
          <Bar dataKey="entradas" name="Entradas" fill="var(--volt)" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
          <Bar dataKey="despesas" name="Despesas" fill="var(--flare)" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
          <Line dataKey="resultado" name="Resultado" stroke="var(--ion)" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

const WD = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

/** Mapa de calor dia × hora (só as horas com venda). */
export function Calor({ grid }: { grid: number[][] }) {
  const hours = Array.from({ length: 24 }, (_, h) => h).filter((h) => grid.some((r) => (r[h] ?? 0) > 0));
  const max = Math.max(1, ...grid.flat());
  if (!hours.length) return <p className="text-sm text-text-2">Sem vendas no período.</p>;
  const from = hours[0]!;
  const to = hours.at(-1)!;
  const cols = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  let best = { d: 0, h: from, v: 0 };
  grid.forEach((r, d) => cols.forEach((h) => ((r[h] ?? 0) > best.v ? (best = { d, h, v: r[h] ?? 0 }) : null)));
  return (
    <div>
      <div className="overflow-x-auto [scrollbar-width:none]">
        <table className="w-full border-separate border-spacing-[3px]" aria-label="Quando mais vende">
          <thead>
            <tr>
              <th className="w-7" />
              {cols.map((h) => (
                <th key={h} className="num p-0 text-[10px] font-normal text-text-2">
                  {h % 2 === 0 ? h : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((row, d) => (
              <tr key={d}>
                <th className="pr-1 text-left text-[10px] font-normal text-text-2">{WD[d]}</th>
                {cols.map((h) => {
                  const v = row[h] ?? 0;
                  const k = v / max;
                  return (
                    <td
                      key={h}
                      title={`${WD[d]} ${h}h: ${brl(v)}`}
                      className="h-5 min-w-3 rounded-[3px] p-0"
                      style={{ background: v > 0 ? `rgba(200,255,46,${0.12 + 0.88 * k})` : "rgba(255,255,255,0.04)", boxShadow: k > 0.75 ? "0 0 8px rgba(200,255,46,0.5)" : undefined }}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-text-1">
        Pico: <span className="text-text-0">{WD[best.d]} às {best.h}h</span>
      </p>
    </div>
  );
}
