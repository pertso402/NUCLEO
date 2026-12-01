import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { NAV_MORE } from "@/components/ui/nav";

export default function MaisPage() {
  return (
    <>
      <PageHeader title="Mais" />
      <ul className="overflow-hidden rounded-md border border-line bg-bg-2">
        {NAV_MORE.map(({ href, label, hint, icon: Icon }) => (
          <li key={href} className="border-b border-line last:border-b-0">
            <Link href={href} className="flex min-h-16 items-center gap-3 px-4 py-2 transition-colors duration-150 hover:bg-bg-3">
              <Icon size={20} strokeWidth={1.5} className="shrink-0 text-text-2" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm text-text-0">{label}</span>
                {hint && <span className="truncate text-xs text-text-2">{hint}</span>}
              </span>
              <ChevronRight size={18} strokeWidth={1.5} className="text-text-2" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
