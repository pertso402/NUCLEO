-- ============================================================
-- ERP do Chapelão — custos e vendas dos apps (iFood e Keeta) para o painel.
-- Roda no SQL Editor DO ERP. Cria o schema `painel` (só o dono do banco escreve) e views em `relatorio`
-- para o app ler. Valores em reais (numeric), como no resto do ERP.
--
-- Regras (combinadas com o Peter em 06/12):
--   · CMV das marmitas = 35% do PREÇO DE BALCÃO (P R$19 · M R$21 · G R$23), em qualquer canal.
--   · Isopor R$ 0,60/marmita, sacola e lacre por pedido de app: DENTRO dos 35% (detalhados à parte, não somam de novo).
--   · Sacola R$ 0,50 + lacre R$ 0,049 por pedido, só nos apps (iFood/Keeta).
--   · Entrega própria do WhatsApp: cobrada do cliente e repassada 100% ao entregador (margem zero).
-- ============================================================

create schema if not exists painel;

-- Premissas de custo (a linha mais recente com vigente_desde <= dia vale para aquele dia)
create table if not exists painel.premissas (
  id uuid primary key default gen_random_uuid(),
  vigente_desde date not null unique,
  cmv_pct numeric(5, 4) not null check (cmv_pct between 0 and 1),
  preco_p numeric(10, 2) not null,
  preco_m numeric(10, 2) not null,
  preco_g numeric(10, 2) not null,
  isopor_un numeric(10, 4) not null,
  sacola_pedido_app numeric(10, 4) not null,
  lacre_pedido_app numeric(10, 4) not null,
  observacao text,
  created_at timestamptz not null default now()
);

-- Fechamentos dos apps por período (o que a plataforma pagou e cobrou)
create table if not exists painel.fechamentos (
  id uuid primary key default gen_random_uuid(),
  canal text not null check (canal in ('ifood', 'keeta')),
  periodo_inicio date not null,
  periodo_fim date not null check (periodo_fim >= periodo_inicio),
  pedidos int not null check (pedidos >= 0),
  itens numeric(12, 2) not null,           -- valor dos itens vendidos
  taxas numeric(12, 2) not null,           -- comissão, taxas, promoções da loja e outras despesas da plataforma
  liquido numeric(12, 2) not null,         -- o que a plataforma repassou
  marmitas_p int not null default 0,
  marmitas_m int not null default 0,
  marmitas_g int not null default 0,
  bebidas_doces numeric(12, 2) not null default 0, -- receita de bebidas e doces (custo ainda não informado)
  fonte text,
  created_at timestamptz not null default now(),
  unique (canal, periodo_inicio, periodo_fim)
);

-- Outros custos do período (despesas fixas, bebidas, impostos…) até entrarem em contas a pagar
create table if not exists painel.custos_extras (
  id uuid primary key default gen_random_uuid(),
  competencia date not null,
  categoria text not null,
  descricao text,
  valor numeric(12, 2) not null check (valor >= 0),
  created_at timestamptz not null default now()
);

-- Ninguém de fora grava ou lê as tabelas; o app só lê pelas views abaixo.
revoke all on schema painel from public, anon, authenticated;
revoke all on all tables in schema painel from public, anon, authenticated;

-- ---------------------------------------------------------------- dados iniciais (planilha de fechamento 14/10–14/11)
insert into painel.premissas (vigente_desde, cmv_pct, preco_p, preco_m, preco_g, isopor_un, sacola_pedido_app, lacre_pedido_app, observacao)
values ('2026-10-14', 0.35, 19, 21, 23, 0.60, 0.50, 0.049,
        'CMV 35% do preço de balcão inclui isopor R$0,60/marmita; sacola+lacre por pedido de app (NF 30476)')
on conflict (vigente_desde) do update set
  cmv_pct = excluded.cmv_pct, preco_p = excluded.preco_p, preco_m = excluded.preco_m, preco_g = excluded.preco_g,
  isopor_un = excluded.isopor_un, sacola_pedido_app = excluded.sacola_pedido_app,
  lacre_pedido_app = excluded.lacre_pedido_app, observacao = excluded.observacao;

-- Fechamentos de iFood/Keeta: inseridos à parte (valores do cliente não ficam no repositório).
-- Modelo: insert into painel.fechamentos (canal, periodo_inicio, periodo_fim, pedidos, itens, taxas, liquido, marmitas_p, marmitas_m, marmitas_g, bebidas_doces, fonte) values (...);

-- ---------------------------------------------------------------- views para o app (centavos)
create or replace view relatorio.premissas as
select vigente_desde, cmv_pct::float8 as cmv_pct,
       round(preco_p * 100)::int as preco_p_cents, round(preco_m * 100)::int as preco_m_cents, round(preco_g * 100)::int as preco_g_cents,
       (isopor_un * 100)::float8 as isopor_cents, (sacola_pedido_app * 100)::float8 as sacola_cents, (lacre_pedido_app * 100)::float8 as lacre_cents
from painel.premissas;

create or replace view relatorio.fechamentos as
select canal, periodo_inicio, periodo_fim, pedidos,
       round(itens * 100)::bigint as itens_cents, round(taxas * 100)::bigint as taxas_cents, round(liquido * 100)::bigint as liquido_cents,
       marmitas_p, marmitas_m, marmitas_g, round(bebidas_doces * 100)::bigint as bebidas_doces_cents
from painel.fechamentos;

create or replace view relatorio.custos_extras as
select competencia, categoria, round(valor * 100)::bigint as valor_cents from painel.custos_extras;

-- entrega cobrada nas vendas diretas (repassada ao entregador) e marmitas vendidas por tamanho, por dia
create or replace view relatorio.marmitas_dia as
select
  (p.created_at at time zone 'America/Sao_Paulo')::date as dia,
  sum(i.quantidade) filter (where i.nome_produto ~* '(pequen|\mP\M)') ::int as p,
  sum(i.quantidade) filter (where i.nome_produto ~* '(m[eé]dia|\mM\M)')::int as m,
  sum(i.quantidade) filter (where i.nome_produto ~* '(grande|\mG\M)') ::int as g
from public.itens_pedido i
join public.pedidos p on p.id = i.pedido_id
where p.status <> 'cancelado' and i.nome_produto ~* 'marmit'
group by 1;

grant usage on schema relatorio to relatorio_reader;
grant select on relatorio.premissas, relatorio.fechamentos, relatorio.custos_extras, relatorio.marmitas_dia to relatorio_reader;
