-- ============================================================
-- ERP do Chapelão — lançamento diário do iFood/Keeta (substitui painel.apps_dia do 005).
-- Fica em public porque o robô que lança todo dia às 14h usa a API REST, que só enxerga public.
-- RLS ligado e sem policies: anon/authenticated não leem nem gravam; só a service_role (servidor) grava.
-- O app lê pela view relatorio.apps_dia. Dias sem fechamento entram direto; com fechamento, o
-- fechamento é o oficial e o dia a dia só distribui pelos dias.
-- ============================================================
create table if not exists public.apps_dia (
  canal text not null check (canal in ('ifood', 'keeta')),
  dia date not null,
  pedidos int not null default 0 check (pedidos >= 0),   -- concluídos
  itens numeric(12, 2) not null default 0,               -- valor dos itens (R$)
  liquido numeric(12, 2),                                -- repasse do dia, se a plataforma mostrar
  taxas numeric(12, 2),                                  -- se vazio, usa itens − líquido; se os dois vazios, estima pelo último fechamento
  marmitas_p int not null default 0,
  marmitas_m int not null default 0,
  marmitas_g int not null default 0,
  cancelados int not null default 0,
  fonte text,
  atualizado_em timestamptz not null default now(),
  primary key (canal, dia)
);
alter table public.apps_dia enable row level security;
revoke all on public.apps_dia from anon, authenticated;
grant all on public.apps_dia to service_role;

create or replace function public.apps_dia_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists apps_dia_touch on public.apps_dia;
create trigger apps_dia_touch before update on public.apps_dia for each row execute function public.apps_dia_touch();

drop view if exists relatorio.apps_dia;
create view relatorio.apps_dia as
select canal, dia, pedidos,
       round(itens * 100)::bigint as itens_cents,
       case when taxas is not null then round(taxas * 100)::bigint
            when liquido is not null then round((itens - liquido) * 100)::bigint end as taxas_cents,
       marmitas_p, marmitas_m, marmitas_g
from public.apps_dia;
grant select on relatorio.apps_dia to relatorio_reader;

-- (a carga inicial veio de painel.apps_dia, que foi removida em seguida)
drop table if exists painel.apps_dia;
