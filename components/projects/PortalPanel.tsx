"use client";

import { useState, useTransition } from "react";
import { CalendarRange, Check, Copy, Eye, KeyRound, Lock, MessageCircle, Send, Trash2, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { ProjectPortal } from "@/lib/data/portal";
import { seenAgo } from "@/lib/metrics/portal";
import {
  createPortalLogin,
  deleteUpdate,
  linkProjectClient,
  planProjectWeek,
  publishUpdate,
  resetPortalPassword,
  setPortalLoginActive,
  unlinkProjectClient,
  updatePortalClient,
  type LoginResult,
} from "@/app/(app)/trabalho/portal-actions";

const field =
  "h-10 w-full min-w-0 rounded-sm border border-line bg-white/[0.04] px-3 text-sm text-text-0 placeholder:text-text-2 focus:border-volt/50 focus:outline-none";

/**
 * Portal do Cliente dentro do projeto (Fase C.2): quem acompanha, logins, módulos, recados e "planejar a semana".
 * Linguagem curta: o Peter precisa entender em 3 segundos o que o cliente vê.
 */
export function PortalPanel({
  projectId,
  projectName,
  portal,
  visibleCount,
  plannedThisWeek,
  serverNow,
}: {
  projectId: string;
  projectName: string;
  portal: ProjectPortal;
  /** Tarefas abertas + entregues que o cliente vê neste projeto. */
  visibleCount: number;
  plannedThisWeek: number;
  serverNow: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [secret, setSecret] = useState<{ password: string; message: string } | null>(null);
  const now = new Date(serverNow);
  const c = portal.client;

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, ok?: string) => {
    setError(null);
    setNotice(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Não deu certo.");
      else if (ok) setNotice(ok);
    });
  };
  const withSecret = (fn: () => Promise<LoginResult>) => {
    setError(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error);
      else if (r.password && r.message) setSecret({ password: r.password, message: r.message });
    });
  };

  if (!c) return <LinkClient projectId={projectId} projectName={projectName} portal={portal} />;

  const hasResults = c.modules.includes("resultados");

  return (
    <section aria-label="Portal do cliente" className="edge-light flex flex-col gap-4 rounded-md border border-ion/30 bg-bg-2/80 p-4">
      <header className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-ion/10 text-ion">
          <Users size={18} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-text-0">Portal · {c.name}</h2>
          <p className="text-xs text-text-2">
            <Eye size={12} className="mr-1 inline" aria-hidden />
            vê {visibleCount} {visibleCount === 1 ? "tarefa" : "tarefas"}
            {plannedThisWeek > 0 && ` · ${plannedThisWeek} planejadas nesta semana`}
            {!c.active && " · portal desligado"}
          </p>
        </div>
      </header>

      {/* planejar a semana */}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await planProjectWeek(projectId);
            if (!r.ok) setError(r.error);
            else setNotice(r.planned ? `${r.planned} etapas planejadas até sexta.` : "Nada novo para planejar: a semana já está cheia ou sem etapas.");
          })
        }
        className="flex h-11 items-center justify-center gap-2 rounded-sm border border-ion/40 bg-ion/10 text-sm font-semibold text-ion transition-transform duration-150 active:scale-[0.98]"
      >
        <CalendarRange size={16} strokeWidth={1.75} /> Planejar a semana
      </button>

      {/* logins */}
      <div>
        <h3 className="label-instrument mb-2">Quem acessa</h3>
        {portal.logins.length === 0 && <p className="mb-2 text-sm text-text-2">Ninguém ainda. Crie o primeiro acesso abaixo.</p>}
        <ul className="flex flex-col divide-y divide-line">
          {portal.logins.map((l) => {
            const locked = l.locked_until && new Date(l.locked_until) > now;
            return (
              <li key={l.id} className={cn("flex items-center gap-2 py-2", !l.active && "opacity-50")}>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm text-text-0">
                    {l.username}
                    {l.display_name && <span className="text-text-2"> · {l.display_name}</span>}
                  </span>
                  <span className="text-xs text-text-2">
                    {seenAgo(l.last_seen_at, now)}
                    {l.must_change_password && " · senha provisória"}
                    {locked && (
                      <span className="text-ember">
                        {" "}
                        · <Lock size={10} className="inline" aria-hidden /> bloqueado
                      </span>
                    )}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => withSecret(() => resetPortalPassword(l.id))}
                  aria-label={`Nova senha para ${l.username}`}
                  className="flex h-8 items-center gap-1 rounded-full px-2.5 text-xs text-text-1 hover:text-text-0"
                >
                  <KeyRound size={14} strokeWidth={1.75} /> <span className="hidden sm:inline">Nova senha</span>
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => act(() => setPortalLoginActive(l.id, !l.active))}
                  className="h-8 rounded-full px-2.5 text-xs text-text-2 hover:text-flare"
                >
                  {l.active ? "Desativar" : "Reativar"}
                </button>
              </li>
            );
          })}
        </ul>
        <NewLogin clientId={c.id} suggestion={c.slug} onCreated={(s) => setSecret(s)} onError={setError} />
      </div>

      {secret && (
        <div className="rounded-md border border-volt/40 bg-volt/5 p-3">
          <p className="text-sm text-text-0">
            Senha provisória: <span className="num font-semibold text-volt">{secret.password}</span>
          </p>
          <p className="mt-0.5 text-xs text-text-2">Ela só aparece agora. O cliente troca no 1º acesso.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(secret.message).then(() => setNotice("Mensagem copiada."))}
              className="flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-xs text-text-0"
            >
              <Copy size={13} /> Copiar mensagem
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(secret.message)}`}
              target="_blank"
              rel="noreferrer"
              className="flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-xs text-text-0"
            >
              <MessageCircle size={13} /> Mandar no WhatsApp
            </a>
            <button type="button" onClick={() => setSecret(null)} className="h-9 px-2 text-xs text-text-2">
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* recados */}
      <UpdatesBlock clientId={c.id} projectId={projectId} updates={portal.updates} onError={setError} onDelete={(id) => act(() => deleteUpdate(id))} now={now} />

      {/* módulos e ajustes */}
      <details className="group rounded-md border border-line">
        <summary className="cursor-pointer list-none px-3 py-2.5 text-sm text-text-1 hover:text-text-0">Ajustes do portal</summary>
        <div className="flex flex-col gap-3 border-t border-line p-3">
          <ClientSettings key={c.id + c.modules.join() + c.active} client={c} onSave={(input) => act(() => updatePortalClient(c.id, input), "Salvo.")} pending={pending} />
          <button
            type="button"
            disabled={pending}
            onClick={() => act(() => unlinkProjectClient(projectId, c.id))}
            className="self-start text-xs text-text-2 hover:text-flare"
          >
            Tirar este projeto do portal de {c.name}
          </button>
          {hasResults && <p className="text-xs text-text-2">Resultados chegam na fase C.5 (ERP: {c.erp_source}).</p>}
        </div>
      </details>

      {notice && <p className="text-sm text-volt">{notice}</p>}
      {error && (
        <p role="alert" className="text-sm text-flare">
          {error}
        </p>
      )}
    </section>
  );
}

function LinkClient({ projectId, projectName, portal }: { projectId: string; projectName: string; portal: ProjectPortal }) {
  const [name, setName] = useState(projectName);
  const [existing, setExisting] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <section aria-label="Portal do cliente" className="rounded-md border border-dashed border-ion/40 p-4">
      <h2 className="flex items-center gap-2 text-base font-semibold text-text-0">
        <Users size={17} className="text-ion" aria-hidden /> Mostrar para o cliente
      </h2>
      <p className="mt-1 text-sm text-text-2">O cliente acompanha o cronograma e as entregas deste projeto num app da ARTe.</p>
      <form
        className="mt-3 flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => {
            const r = await linkProjectClient(projectId, existing ? { clientId: existing } : { name });
            if (!r.ok) setError(r.error);
          });
        }}
      >
        {portal.clients.length > 0 && (
          <select value={existing} onChange={(e) => setExisting(e.target.value)} aria-label="Cliente" className={cn(field, "appearance-none")}>
            <option value="">Cliente novo…</option>
            {portal.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        {!existing && <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do cliente" aria-label="Nome do cliente" maxLength={80} className={field} />}
        <Button type="submit" disabled={pending || (!existing && !name.trim())}>
          Ligar ao portal
        </Button>
        {error && <p className="text-sm text-flare">{error}</p>}
      </form>
    </section>
  );
}

function NewLogin({
  clientId,
  suggestion,
  onCreated,
  onError,
}: {
  clientId: string;
  suggestion: string;
  onCreated: (s: { password: string; message: string }) => void;
  onError: (e: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState(suggestion.replace(/-/g, "."));
  const [display, setDisplay] = useState("");
  const [pending, start] = useTransition();
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 flex h-9 items-center gap-1.5 text-sm text-ion">
        <UserPlus size={15} strokeWidth={1.75} /> Novo acesso
      </button>
    );
  return (
    <form
      className="mt-2 flex flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        onError(null);
        start(async () => {
          const r = await createPortalLogin(clientId, { username, display_name: display || null });
          if (!r.ok) onError(r.error);
          else if (r.password && r.message) {
            onCreated({ password: r.password, message: r.message });
            setOpen(false);
            setDisplay("");
          }
        });
      }}
    >
      <input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} placeholder="usuário" aria-label="Usuário" maxLength={32} className={field} />
      <input value={display} onChange={(e) => setDisplay(e.target.value)} placeholder="Nome (opcional)" aria-label="Nome" maxLength={60} className={field} />
      <Button type="submit" disabled={pending || username.trim().length < 3} className="h-10 shrink-0">
        Criar
      </Button>
    </form>
  );
}

function UpdatesBlock({
  clientId,
  projectId,
  updates,
  onError,
  onDelete,
  now,
}: {
  clientId: string;
  projectId: string;
  updates: ProjectPortal["updates"];
  onError: (e: string | null) => void;
  onDelete: (id: string) => void;
  now: Date;
}) {
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [pending, start] = useTransition();
  return (
    <div>
      <h3 className="label-instrument mb-2">Recado para o cliente</h3>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onError(null);
          start(async () => {
            const r = await publishUpdate(clientId, { body, link_url: link || null, project_id: projectId });
            if (!r.ok) onError(r.error);
            else {
              setBody("");
              setLink("");
            }
          });
        }}
      >
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} maxLength={500} placeholder="Ex.: Subi a campanha de dezembro" aria-label="Recado" className={cn(field, "h-auto py-2")} />
        <div className="flex gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link (opcional)" aria-label="Link" className={field} />
          <Button type="submit" disabled={pending || !body.trim()} aria-label="Publicar recado" className="h-10 w-11 shrink-0 px-0">
            <Send size={16} />
          </Button>
        </div>
      </form>
      {updates.length > 0 && (
        <ul className="mt-2 flex flex-col divide-y divide-line">
          {updates.map((u) => (
            <li key={u.id} className="flex items-start gap-2 py-2">
              <Check size={14} className="mt-0.5 shrink-0 text-volt" aria-hidden />
              <span className="min-w-0 flex-1 text-sm text-text-1">
                {u.body}
                <span className="block text-xs text-text-2">{seenAgo(u.created_at, now).replace("nunca entrou", "")}</span>
              </span>
              <button type="button" aria-label="Apagar recado" onClick={() => onDelete(u.id)} className="text-text-2 hover:text-flare">
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ClientSettings({
  client,
  onSave,
  pending,
}: {
  client: NonNullable<ProjectPortal["client"]>;
  onSave: (input: { name: string; modules: string[]; erp_source: string | null; active: boolean }) => void;
  pending: boolean;
}) {
  const [name, setName] = useState(client.name);
  const [results, setResults] = useState(client.modules.includes("resultados"));
  const [erp, setErp] = useState(client.erp_source ?? "");
  const [active, setActive] = useState(client.active);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ name, modules: results ? ["tarefas", "resultados"] : ["tarefas"], erp_source: erp.trim() || null, active });
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Nome do cliente" className={field} />
      <label className="flex items-center gap-2 text-sm text-text-1">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-4 accent-[var(--volt)]" />
        Portal ligado
      </label>
      <label className="flex items-center gap-2 text-sm text-text-1">
        <input type="checkbox" checked={results} onChange={(e) => setResults(e.target.checked)} className="size-4 accent-[var(--volt)]" />
        Mostrar resultados do negócio (vendas, custos, líquido)
      </label>
      {results && <input value={erp} onChange={(e) => setErp(e.target.value.toLowerCase())} placeholder="ERP (ex.: chapelao)" aria-label="ERP" className={field} />}
      <Button type="submit" variant="secondary" disabled={pending} className="self-start">
        Salvar
      </Button>
    </form>
  );
}
