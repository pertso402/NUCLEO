"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Esconde o secundário no celular atrás de um botão ("Ver números"); no desktop fica sempre aberto
 * e os filhos continuam participando do grid da página (`lg:contents`).
 */
export function MobileFold({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex h-11 w-full items-center justify-center gap-1.5 rounded-md border border-line text-sm text-text-1 transition-[color,transform] duration-150 hover:text-text-0 active:scale-[0.98] lg:hidden"
      >
        {open ? "Esconder" : label}
        <ChevronDown size={16} strokeWidth={1.75} className={cn("transition-transform duration-150", open && "rotate-180")} />
      </button>
      <div className={cn(open ? "flex flex-col gap-4" : "hidden", "lg:contents", className)}>{children}</div>
    </>
  );
}
