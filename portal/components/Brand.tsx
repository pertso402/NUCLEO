/** Marca do portal = o negócio do cliente (inicial em Volt, ou o logo). Sem cliente: "Área do cliente". */
export function Brand({ name, logoUrl, size = "md" }: { name: string | null; logoUrl?: string | null; size?: "md" | "lg" }) {
  const label = name ?? "Área do cliente";
  const box = size === "lg" ? "size-12 text-xl" : "size-9 text-base";
  return (
    <span className="inline-flex min-w-0 items-center gap-3">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo externo definido pelo Peter
        <img src={logoUrl} alt="" className={`${box} shrink-0 rounded-sm bg-white object-contain p-1`} />
      ) : (
        <span aria-hidden className={`${box} flex shrink-0 items-center justify-center rounded-sm bg-volt font-display text-bg-0 shadow-glow-volt`}>
          {(name ?? "•").trim().charAt(0).toUpperCase()}
        </span>
      )}
      <span className={`min-w-0 truncate font-display text-text-0 ${size === "lg" ? "text-xl" : "text-base"}`}>{label}</span>
    </span>
  );
}
