-- ============================================================
-- ERP do Chapelão (Supabase qlswjefuinhbtlhauhgj) — relatórios para o Portal do Cliente
-- Roda no SQL Editor DO ERP. Cria só leitura: schema `relatorio` com views SEM dados pessoais
-- (sem nome, telefone, endereço) e o papel `relatorio_reader`, que só enxerga esse schema.
-- A senha do papel é definida à parte (arquivo gerado localmente, fora do repositório).
-- ============================================================

create schema if not exists relatorio;

-- Um pedido por linha, só números e categorias. Dia/hora no fuso de São Paulo, dinheiro em centavos.
-- cliente_pedido_n = 1º, 2º, 3º… pedido daquele cliente (para recompra), contando só pedidos não cancelados.
create or replace view relatorio.pedidos with (security_barrier) as
select
  p.id,
  (p.created_at at time zone 'America/Sao_Paulo')::date as dia,
  extract(hour from p.created_at at time zone 'America/Sao_Paulo')::int as hora,
  coalesce(p.canal, 'outro') as canal,
  p.tipo_entrega,
  coalesce(p.forma_pagamento, 'nao_informado') as forma_pagamento,
  p.status,
  round(coalesce(p.total, 0) * 100)::bigint as total_cents,
  round(coalesce(p.subtotal, 0) * 100)::bigint as subtotal_cents,
  round(coalesce(p.taxa_entrega, 0) * 100)::bigint as taxa_entrega_cents,
  round(coalesce(p.desconto, 0) * 100)::bigint as desconto_cents,
  (p.cupom_id is not null) as usou_cupom,
  (p.company_id is not null) as empresa,
  case when p.status = 'cancelado' then null
       else row_number() over (partition by p.cliente_id, (p.status = 'cancelado') order by p.created_at) end as cliente_pedido_n,
  coalesce(c.veio_de_anuncio, false) as cliente_veio_de_anuncio
from public.pedidos p
left join public.clientes c on c.id = p.cliente_id;

-- Itens vendidos (produto e quantidade), para "mais vendidos".
create or replace view relatorio.itens as
select
  i.pedido_id,
  (p.created_at at time zone 'America/Sao_Paulo')::date as dia,
  i.nome_produto as produto,
  i.quantidade,
  round(coalesce(i.total, 0) * 100)::bigint as total_cents
from public.itens_pedido i
join public.pedidos p on p.id = i.pedido_id
where p.status <> 'cancelado';

-- Estrutura (só nomes de colunas) das tabelas de custo e iFood, para montar a próxima parte
-- (custos e lucro líquido) sem precisar de acesso às tabelas em si.
create or replace view relatorio._estrutura as
select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name in ('ifood_relatorio', 'payables', 'receivables', 'cash_movements', 'cost_centers', 'purchases',
                     'suppliers', 'recipes', 'recipe_items', 'inventory_items', 'stock_movements', 'option_ingredients',
                     'combos', 'company_invoices')
order by table_name, ordinal_position;

-- Papel do portal: só lê `relatorio`.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'relatorio_reader') then
    create role relatorio_reader nologin;
  end if;
end;
$$;
revoke all on schema relatorio from public;
grant usage on schema relatorio to relatorio_reader;
grant select on all tables in schema relatorio to relatorio_reader;
alter default privileges in schema relatorio grant select on tables to relatorio_reader;
