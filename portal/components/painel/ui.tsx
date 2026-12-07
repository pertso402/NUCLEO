import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

/** Peças visuais do painel no estilo do NÚCLEO (cards com borda de luz, números mono, sinais em neon). */

const brl0 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const brl2 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
export const brl = (cents: number, decimals = false) => (decimals ? brl2 : brl0).format(cents / 100);
export const brlCompact = (cents: number) => `R$ ${compact.format(cents / 100)}`;
/** Eixo dos gráficos: só o número curto (o "R$" fica no título/tooltip). */
export const axisMoney = (cents: number) => compact.format(cents / 100);
export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const dm = (iso: string) => `${Number(iso.slice(8, 10))}/${iso.slice(5, 7)}`;
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const mesCurto = (iso: string) => MESES[Number(iso.slice(5, 7)) - 1]!;

export type Accent = "volt" | "plasma" | "ion" | "ember" | "flare" | "gold" | "none";
const EDGE: Record<Accent, string> = {
  volt: "bg-volt shadow-glow-volt",
  plasma: "bg-plasma shadow-glow-plasma",
  ion: "bg-ion shadow-glow-ion",
  ember: "bg-ember",
  flare: "bg-flare",
  gold: "bg-gold",
  none: "bg-white/15",
};

export function Card({ children, accent = "none", className = "", label, action }: { children: ReactNode; accent?: Accent; className?: string; label?: string; action?: ReactNode }) {
  return (
    <section className={`card relative overflow-hidden p-4 ${className}`}>
      {accent !== "none" && <span aria-hidden className={`absolute inset-x-0 top-0 h-px ${EDGE[accent]}`} />}
      {(label || action) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          {label && <h2 className="label-instrument">{label}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Delta({ cur, prev, invert = false, suffix = "vs anterior" }: { cur: number; prev: number; invert?: boolean; suffix?: string }) {
  if (!(prev > 0)) return <span className="text-xs text-text-2">sem base de comparação</span>;
  const d = (cur - prev) / prev;
  if (Math.abs(d) < 0.005) return <span className="text-xs text-text-2">igual {suffix}</span>;
  const good = invert ? d < 0 : d > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${good ? "text-volt" : "text-flare"}`}>
      {d > 0 ? <ArrowUpRight size={13} strokeWidth={2} /> : <ArrowDownRight size={13} strokeWidth={2} />}
      <span className="num">
        {d > 0 ? "+" : ""}
        {Math.round(d * 100)}%
      </span>
      <span className="font-normal text-text-2">{suffix}</span>
    </span>
  );
}

export function Kpi({
  label,
  value,
  sub,
  delta,
  accent = "none",
  hero,
}: {
  label: string;
  value: string;
  sub?: ReactNode;
  delta?: ReactNode;
  accent?: Accent;
  hero?: boolean;
}) {
  return (
    <Card accent={accent} className={hero ? "col-span-2" : ""}>
      <p className="label-instrument">{label}</p>
      <p className={`num mt-1.5 leading-none text-text-0 ${hero ? "neon-white text-4xl" : "text-2xl"} ${accent === "volt" && hero ? "neon-volt" : ""}`}>{value}</p>
      {sub && <p className="mt-1.5 text-xs text-text-2">{sub}</p>}
      {delta && <p className="mt-1.5">{delta}</p>}
    </Card>
  );
}

export function Bar({ value, max, accent = "volt", color }: { value: number; max: number; accent?: Accent; color?: string }) {
  const w = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-white/5">
      <span
        className={`block h-full origin-left rounded-full transition-transform duration-500 ${color ? "" : EDGE[accent].split(" ")[0]}`}
        style={{ transform: `scaleX(${w})`, background: color }}
      />
    </span>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="flex rounded-full border border-line bg-bg-1/80 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={`h-8 flex-1 rounded-full px-3 text-sm transition-[background-color,color] duration-150 ${o.value === value ? "bg-volt/15 text-volt shadow-[inset_0_0_0_1px_rgba(200,255,46,0.4)]" : "text-text-2"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-dashed border-line px-4 py-6 text-center text-sm text-text-2">{children}</p>;
}

/** Duas datas (início e fim) para escolher um período livre. Ajusta sozinho se o início passar do fim. */
export function DatasPicker({ value, onChange, max, min }: { value: { start: string; end: string }; onChange: (r: { start: string; end: string }) => void; max: string; min?: string }) {
  const set = (k: "start" | "end", v: string) => {
    if (!v) return;
    const r = { ...value, [k]: v > max ? max : v };
    onChange(r.start > r.end ? (k === "start" ? { start: r.start, end: r.start } : { start: r.end, end: r.end }) : r);
  };
  const cls =
    "num h-10 w-full min-w-0 rounded-sm border border-line bg-bg-1/80 px-3 text-sm text-text-0 [color-scheme:dark] focus:border-volt/50 focus:outline-none";
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-[11px] text-text-2">De</span>
        <input type="date" className={cls} value={value.start} min={min} max={max} onChange={(e) => set("start", e.target.value)} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] text-text-2">Até</span>
        <input type="date" className={cls} value={value.end} min={min} max={max} onChange={(e) => set("end", e.target.value)} />
      </label>
    </div>
  );
}
