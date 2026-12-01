import Link from "next/link";
import { BarChart3, FolderKanban, ListTodo } from "lucide-react";
import { cn } from "@/lib/cn";
import type { RotinaTab } from "@/lib/data/routine";

/** Trabalho: 3 abas. Foco (pela pílula/▶) e Hábitos (pelo "Mais") abrem por URL, sem aba própria. */
const TABS: { value: RotinaTab; label: string; icon: typeof ListTodo }[] = [
  { value: "projetos", label: "Projetos", icon: FolderKanban },
  { value: "tarefas", label: "Tarefas", icon: ListTodo },
  { value: "tempo", label: "Tempo", icon: BarChart3 },
];

/** Abas da Rotina em pílula. Cada aba é uma URL (`?aba=`), com prefetch: troca instantânea.  */
export function RotinaTabs({ active, base = "/trabalho" }: { active: RotinaTab; base?: string }) {
  return (
    <nav aria-label="Seções da rotina" className="glass mb-5 flex w-full gap-0.5 rounded-full border border-line p-1 sm:w-auto sm:self-start">
      {TABS.map(({ value, label, icon: Icon }) => {
        const on = value === active;
        return (
          <Link
            key={value}
            href={value === "projetos" ? base : `${base}?aba=${value}`}
            prefetch
            scroll={false}
            aria-current={on ? "page" : undefined}
            className={cn(
              "flex h-9 min-w-0 flex-auto items-center justify-center gap-1.5 rounded-full px-2 text-sm transition-[background-color,color,transform] duration-150 active:scale-95 sm:flex-none sm:px-4",
              on
                ? "bg-volt/15 text-volt shadow-[inset_0_0_0_1px_rgba(200,255,46,0.4),0_0_12px_rgba(200,255,46,0.2)]"
                : "text-text-2 hover:text-text-1",
            )}
          >
            <Icon size={15} strokeWidth={1.5} aria-hidden className="hidden shrink-0 sm:block" />
            <span className="truncate">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
