import {
  Briefcase,
  Flag,
  MoreHorizontal,
  NotebookPen,
  Repeat,
  Settings,
  Sun,
  Target,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Uma linha curta explicando a tela (só no menu "Mais"). */
  hint?: string;
}

/** As 4 telas principais (repaginada de 01/12): o resto vive em "Mais". */
export const NAV_MAIN: NavItem[] = [
  { href: "/", label: "Hoje", icon: Sun },
  { href: "/trabalho", label: "Trabalho", icon: Briefcase },
  { href: "/dinheiro", label: "Dinheiro", icon: Wallet },
  { href: "/pipeline", label: "Clientes", icon: Users },
];

/** Secundárias: hábitos, metas, revisão e ajustes. */
export const NAV_MORE: NavItem[] = [
  { href: "/trabalho?aba=habitos", label: "Hábitos", icon: Repeat, hint: "Academia, leitura… o que você repete" },
  { href: "/marcos", label: "Marcos", icon: Flag, hint: "Metas de receita do mês" },
  { href: "/objetivos", label: "Objetivos", icon: Target, hint: "Onde você quer chegar" },
  { href: "/revisao", label: "Revisão", icon: NotebookPen, hint: "Fechar o dia e a semana" },
  { href: "/ajustes", label: "Ajustes", icon: Settings, hint: "Conta, metas e integrações" },
];

export const NAV_ALL: NavItem[] = [...NAV_MAIN, ...NAV_MORE];

/** Tab bar mobile: Hoje · Trabalho · Dinheiro · Clientes · Mais */
export const NAV_TABS: NavItem[] = [...NAV_MAIN, { href: "/mais", label: "Mais", icon: MoreHorizontal }];

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  const base = href.split("?")[0]!;
  if (href === "/mais") {
    return pathname === "/mais" || NAV_MORE.some((i) => !i.href.startsWith("/trabalho") && pathname.startsWith(i.href));
  }
  return pathname === base || pathname.startsWith(`${base}/`);
}
