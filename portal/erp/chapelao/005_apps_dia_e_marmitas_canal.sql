-- ============================================================
-- ERP do Chapelão — vendas dos apps dia a dia e marmitas por canal.
-- · painel.apps_dia: pedidos e valor dos itens por dia (iFood/Keeta), tirados dos relatórios das plataformas.
--   O fechamento continua sendo o número oficial; o dia a dia só diz COMO distribuir o fechamento pelos dias
--   (antes era proporcional ao número de dias, o que fazia um dia sem venda aparecer com venda).
-- · relatorio.marmitas_dia ganha a coluna canal (vendas diretas por canal do pedido).
-- Valores reais ficam fora do repositório: os dias são inseridos à parte.
-- ============================================================

create table if not exists painel.apps_dia (
  canal text not null check (canal in ('ifood', 'keeta')),
  dia date not null,
  pedidos int not null check (pedidos >= 0),
  itens numeric(12, 2) not null default 0,
  created_at timestamptz not null default now(),
  primary key (canal, dia)
);
revoke all on painel.apps_dia from public, anon, authenticated;

create or replace view relatorio.apps_dia as
select canal, dia, pedidos, round(itens * 100)::bigint as itens_cents from painel.apps_dia;

drop view if exists relatorio.marmitas_dia;
create view relatorio.marmitas_dia as
select
  (p.created_at at time zone 'America/Sao_Paulo')::date as dia,
  p.canal::text as canal,
  coalesce(sum(i.quantidade) filter (where i.nome_produto ~* '(pequen|\mP\M)'), 0)::int as p,
  coalesce(sum(i.quantidade) filter (where i.nome_produto ~* '(m[eé]dia|\mM\M)'), 0)::int as m,
  coalesce(sum(i.quantidade) filter (where i.nome_produto ~* '(grande|\mG\M)'), 0)::int as g
from public.itens_pedido i
join public.pedidos p on p.id = i.pedido_id
where p.status <> 'cancelado' and i.nome_produto ~* 'marmit'
group by 1, 2;

grant select on relatorio.apps_dia, relatorio.marmitas_dia to relatorio_reader;
