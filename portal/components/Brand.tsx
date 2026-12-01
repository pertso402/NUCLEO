/** Marca ARTe tipográfica: "ART" + "e" em laranja, com o corte diagonal da identidade. */
export function Brand({ tone = "dark", sub }: { tone?: "dark" | "light"; sub?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`text-xl font-extrabold tracking-tight ${tone === "light" ? "text-white" : "text-ink"}`}>
        ART<span className="text-brand">e</span>
      </span>
      <span aria-hidden className="h-4 w-0.5 rotate-12 bg-brand" />
      <span className={`text-xs font-semibold tracking-[0.2em] uppercase ${tone === "light" ? "text-white/70" : "text-ink-3"}`}>{sub ?? "Clientes"}</span>
    </span>
  );
}
