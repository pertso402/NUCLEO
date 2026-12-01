/**
 * Marca do portal = o negócio do cliente (nome + inicial na cor dele, ou laranja padrão).
 * Sem cliente conhecido (login genérico): "Área do cliente".
 */
export function Brand({
  name,
  logoUrl,
  tone = "dark",
  size = "md",
}: {
  name: string | null;
  logoUrl?: string | null;
  tone?: "dark" | "light";
  size?: "md" | "lg";
}) {
  const label = name ?? "Área do cliente";
  const initial = (name ?? "•").trim().charAt(0).toUpperCase();
  const box = size === "lg" ? "size-12 text-2xl rounded-xl" : "size-9 text-lg rounded-lg";
  return (
    <span className="inline-flex min-w-0 items-center gap-3">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo do cliente vem de URL externa definida pelo Peter
        <img src={logoUrl} alt="" className={`${box} shrink-0 bg-white object-contain p-1`} />
      ) : (
        <span aria-hidden className={`${box} flex shrink-0 items-center justify-center bg-brand font-extrabold text-white`}>
          {initial}
        </span>
      )}
      <span className={`min-w-0 truncate font-bold tracking-tight ${size === "lg" ? "text-2xl" : "text-lg"} ${tone === "light" ? "text-white" : "text-ink"}`}>
        {label}
      </span>
    </span>
  );
}

/** Cor do cliente sobrescreve o laranja padrão em tudo que usa `brand`. */
export function brandStyle(color: string | null | undefined): React.CSSProperties | undefined {
  return color && /^#[0-9a-fA-F]{6}$/.test(color) ? ({ "--color-brand": color, "--color-brand-dark": color } as React.CSSProperties) : undefined;
}
