"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * "Tempo real" simples: busca de novo a cada 30 s com a aba visível e ao voltar para ela.
 * O Peter marca "feito" no NÚCLEO → aparece aqui em até 30 s.
 */
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const t = setInterval(tick, seconds * 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router, seconds]);
  return null;
}

/** Ponto "ao vivo" com a hora da última atualização. */
export function LiveDot() {
  const [label, setLabel] = useState("ao vivo");
  useEffect(() => {
    const at = Date.now();
    const t = setInterval(() => {
      const s = Math.round((Date.now() - at) / 1000);
      setLabel(s < 45 ? "ao vivo" : `há ${Math.round(s / 60)} min`);
    }, 15_000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="flex items-center gap-1.5 text-xs text-text-2">
      <span className="relative flex size-2">
        <span className="absolute inset-0 animate-ping rounded-full bg-volt/50 [animation-duration:2.4s]" />
        <span className="relative size-2 rounded-full bg-volt" />
      </span>
      {label}
    </span>
  );
}
