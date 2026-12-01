-- ============================================================
-- Fase C.1 — Portal do Cliente (docs/PORTAL-CLIENTES.md)
-- Clientes, logins próprios do portal (NÃO usam o Supabase Auth do NÚCLEO, que é de usuário único),
-- o que cada cliente pode ver e o schema `portal`: as únicas coisas que o app do portal enxerga,
-- pelo papel `portal_reader` (sem acesso às tabelas-base).
-- ============================================================

-- ------------------------------------------------------------
-- clientes do portal
-- ------------------------------------------------------------
create table public.portal_clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  -- tarefas = cronograma (todos) · resultados = números do negócio (só quem tem ERP ligado)
  modules text[] not null default '{tarefas}' check (modules <@ array['tarefas', 'resultados']::text[] and cardinality(modules) > 0),
  erp_source text check (erp_source is null or erp_source ~ '^[a-z0-9_]{2,40}$'),
  brand_color text check (brand_color is null or brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  logo_url text check (logo_url is null or logo_url like 'https://%'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, slug)
);

-- projetos que o cliente acompanha
create table public.portal_client_projects (
  client_id uuid not null references public.portal_clients (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (client_id, project_id)
);

-- logins do portal: usuário simples + hash (argon2id gerado no servidor do portal/NÚCLEO)
create table public.portal_logins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id uuid not null references public.portal_clients (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9][a-z0-9._-]{2,31}$'),
  password_hash text not null check (password_hash like '$argon2id$%'),
  display_name text check (display_name is null or length(trim(display_name)) between 1 and 60),
  must_change_password boolean not null default true,
  failed_attempts int not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  last_seen_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index portal_logins_client_idx on public.portal_logins (client_id);

-- recados curtos que o Peter publica ("subi a campanha de dezembro")
create table public.portal_updates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id uuid not null references public.portal_clients (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  body text not null check (length(trim(body)) between 1 and 500),
  link_url text check (link_url is null or link_url like 'https://%'),
  created_at timestamptz not null default now()
);
create index portal_updates_client_idx on public.portal_updates (client_id, created_at desc);

-- quem viu o quê, quando (NÚCLEO mostra "viu ontem às 21h")
create table public.portal_access_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  login_id uuid not null references public.portal_logins (id) on delete cascade,
  at timestamptz not null default now(),
  path text check (path is null or length(path) <= 200)
);
create index portal_access_log_login_idx on public.portal_access_log (login_id, at desc);

-- ------------------------------------------------------------
-- o que o cliente vê dentro do projeto
-- ------------------------------------------------------------
alter table public.project_areas
  add column client_visible boolean not null default true;

alter table public.tasks
  -- null = herda do departamento (tarefa sem departamento ou que mexe no faturamento: escondida)
  add column client_visible boolean,
  add column client_title text check (client_title is null or length(trim(client_title)) between 1 and 200),
  add column deliverable_url text check (deliverable_url is null or deliverable_url like 'https://%'),
  -- dia planejado no cronograma (≠ prazo)
  add column planned_on date;
create index tasks_planned_idx on public.tasks (user_id, planned_on) where planned_on is not null;

-- ------------------------------------------------------------
-- dono: referências cruzadas só do mesmo usuário
-- ------------------------------------------------------------
create or replace function public.nucleo_check_portal_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.portal_clients c where c.id = new.client_id and c.user_id = new.user_id) then
    raise exception 'cliente do portal não pertence ao usuário';
  end if;
  return new;
end;
$$;

create trigger portal_client_projects_owner before insert or update on public.portal_client_projects
  for each row execute function public.nucleo_check_portal_owner();
create trigger portal_client_projects_project_owner before insert or update of project_id on public.portal_client_projects
  for each row execute function public.nucleo_check_project_owner();
create trigger portal_logins_owner before insert or update of client_id on public.portal_logins
  for each row execute function public.nucleo_check_portal_owner();
create trigger portal_updates_owner before insert or update of client_id on public.portal_updates
  for each row execute function public.nucleo_check_portal_owner();
create trigger portal_updates_project_owner before insert or update of project_id on public.portal_updates
  for each row execute function public.nucleo_check_project_owner();

-- ------------------------------------------------------------
-- updated_at + RLS (o NÚCLEO gerencia tudo com a sessão do Peter)
-- ------------------------------------------------------------
create trigger portal_clients_updated_at before update on public.portal_clients
  for each row execute function public.nucleo_set_updated_at();
create trigger portal_logins_updated_at before update on public.portal_logins
  for each row execute function public.nucleo_set_updated_at();

do $$
declare
  t text;
begin
  foreach t in array array['portal_clients', 'portal_client_projects', 'portal_logins', 'portal_updates', 'portal_access_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t || '_delete_own', t);
  end loop;
end;
$$;

-- o hash da senha nunca é lido pelo NÚCLEO (só gravado ao criar/resetar):
-- revogar só a coluna não basta quando há grant na tabela inteira, então o SELECT vira por coluna.
revoke select on public.portal_logins from anon, authenticated;
grant select (id, user_id, client_id, username, display_name, must_change_password, failed_attempts,
              locked_until, last_seen_at, active, created_at, updated_at)
  on public.portal_logins to authenticated;

-- ============================================================
-- schema `portal`: o que o app do portal pode ler
-- O filtro por cliente vem SEMPRE da sessão do portal (servidor), nunca da URL.
-- As views rodam com o dono (ignoram RLS), por isso o papel do portal só enxerga ESTAS views.
-- ============================================================
create schema portal;

create view portal.clients with (security_barrier) as
select c.id, c.name, c.slug, c.modules, c.erp_source, c.brand_color, c.logo_url
from public.portal_clients c
where c.active;

create view portal.logins with (security_barrier) as
select l.id, l.client_id, l.username, l.password_hash, l.display_name, l.must_change_password,
       l.failed_attempts, l.locked_until
from public.portal_logins l
join public.portal_clients c on c.id = l.client_id
where l.active and c.active;

create view portal.projects with (security_barrier) as
select cp.client_id, p.id as project_id, p.name, p.color, p.status
from public.portal_client_projects cp
join public.projects p on p.id = cp.project_id
where p.status <> 'archived';

-- Tarefas que o cliente vê. Visível = escolha da tarefa; sem escolha: departamento visível
-- e não mexe em faturamento (cobrança/proposta é assunto interno). Sem departamento: escondida.
create view portal.tasks with (security_barrier) as
select cp.client_id,
       t.id,
       t.project_id,
       p.name as project_name,
       t.area_id,
       a.name as area_name,
       a.position as area_position,
       a.sequential as area_sequential,
       coalesce(t.client_title, t.title) as title,
       case t.status when 'done' then 'entregue' when 'doing' then 'em_andamento' else 'planejado' end as status,
       t.planned_on,
       t.due_on,
       t.completed_at,
       t.deliverable_url,
       t.sequence
from public.tasks t
join public.portal_client_projects cp on cp.project_id = t.project_id
join public.projects p on p.id = t.project_id
left join public.project_areas a on a.id = t.area_id
where t.status in ('todo', 'doing', 'done')
  and p.status <> 'archived'
  and coalesce(t.client_visible, case when t.moves_revenue then false else a.client_visible end, false);

create view portal.updates with (security_barrier) as
select u.id, u.client_id, u.project_id, u.body, u.link_url, u.created_at
from public.portal_updates u;

-- ------------------------------------------------------------
-- escritas do portal: só por estas funções (login, troca de senha, "visto em")
-- ------------------------------------------------------------
create or replace function portal.login_result(p_login uuid, p_ok boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_ok then
    update public.portal_logins set failed_attempts = 0, locked_until = null, last_seen_at = now() where id = p_login;
  else
    -- 5 erros seguidos = 15 min bloqueado
    update public.portal_logins
       set failed_attempts = failed_attempts + 1,
           locked_until = case when failed_attempts + 1 >= 5 then now() + interval '15 minutes' else locked_until end
     where id = p_login;
  end if;
end;
$$;

create or replace function portal.set_password(p_login uuid, p_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_hash not like '$argon2id$%' then
    raise exception 'hash inválido';
  end if;
  update public.portal_logins set password_hash = p_hash, must_change_password = false where id = p_login and active;
end;
$$;

create or replace function portal.touch(p_login uuid, p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.portal_logins set last_seen_at = now() where id = p_login;
  insert into public.portal_access_log (user_id, login_id, path)
  select l.user_id, l.id, left(p_path, 200) from public.portal_logins l where l.id = p_login;
end;
$$;

revoke all on function portal.login_result(uuid, boolean) from public;
revoke all on function portal.set_password(uuid, text) from public;
revoke all on function portal.touch(uuid, text) from public;

-- ------------------------------------------------------------
-- papel do app do portal (sem login aqui: senha é definida fora do repositório, na C.3)
-- ------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'portal_reader') then
    create role portal_reader nologin;
  end if;
end;
$$;

revoke all on schema portal from public;
grant usage on schema portal to portal_reader;
grant select on all tables in schema portal to portal_reader;
grant execute on function portal.login_result(uuid, boolean), portal.set_password(uuid, text), portal.touch(uuid, text) to portal_reader;
