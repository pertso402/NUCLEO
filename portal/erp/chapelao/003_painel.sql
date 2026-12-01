-- ============================================================
-- ERP do Chapelão — views do painel completo (Hoje, Vendas, Cardápio, Clientes, iFood, Financeiro).
-- Roda no SQL Editor DO ERP. Nenhum dado pessoal: cliente vira um código (hash), sem nome/telefone/endereço;
-- despesas sem fornecedor nem descrição. Dinheiro em centavos, datas no fuso de São Paulo.
-- ============================================================

-- pedidos: agora com um código anônimo do cliente (para recompra, frequência e "sumidos")
drop view if exists relatorio.pedidos;
create view relatorio.pedidos with (security_barrier) as
select
  p.id,
  (p.created_at at time zone 'America/Sao_Paulo')::date as dia,
  extract(hour from p.created_at at time zone 'America/Sao_Paulo')::int as hora,
  extract(isodow from p.created_at at time zone 'America/Sao_Paulo')::int as dia_semana, -- 1 seg … 7 dom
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
  left(md5(coalesce(p.cliente_id::text, p.id::text)), 12) as cliente_ref,
  case when p.status = 'cancelado' then null
       else row_number() over (partition by p.cliente_id, (p.status = 'cancelado') order by p.created_at) end as cliente_pedido_n,
  coalesce(c.veio_de_anuncio, false) as cliente_veio_de_anuncio,
  (c.foi_indicado_por is not null) as cliente_indicado
from public.pedidos p
left join public.clientes c on c.id = p.cliente_id;

-- itens com a categoria do produto
drop view if exists relatorio.itens;
create view relatorio.itens as
select
  i.pedido_id,
  (p.created_at at time zone 'America/Sao_Paulo')::date as dia,
  i.nome_produto as produto,
  coalesce(pr.categoria, 'Outros') as categoria,
  i.quantidade,
  round(coalesce(i.total, 0) * 100)::bigint as total_cents
from public.itens_pedido i
join public.pedidos p on p.id = i.pedido_id
left join public.produtos pr on pr.id = i.produto_id
where p.status <> 'cancelado';

-- base de clientes (só código anônimo e origem)
create or replace view relatorio.clientes as
select
  left(md5(c.id::text), 12) as cliente_ref,
  (c.created_at at time zone 'America/Sao_Paulo')::date as cadastro_dia,
  coalesce(c.veio_de_anuncio, false) as veio_de_anuncio,
  (c.foi_indicado_por is not null) as indicado
from public.clientes c;

-- iFood (relatórios importados por período)
create or replace view relatorio.ifood as
select
  r.id,
  r.periodo_inicio,
  r.periodo_fim,
  r.servico,
  r.logistica,
  coalesce(r.pedidos, 0) as pedidos,
  round(coalesce(r.valor_total, 0) * 100)::bigint as valor_cents,
  round(coalesce(r.taxa_entrega, 0) * 100)::bigint as taxa_entrega_cents,
  round(coalesce(r.ticket_medio, 0) * 100)::bigint as ticket_cents,
  coalesce(r.novos_clientes, 0) as novos_clientes
from public.ifood_relatorio r;

-- despesas (contas a pagar) por centro de custo — sem fornecedor e sem descrição
create or replace view relatorio.despesas as
select
  p.id,
  p.vencimento as competencia,
  (p.pago_em at time zone 'America/Sao_Paulo')::date as pago_dia,
  p.status,
  round(coalesce(p.valor, 0) * 100)::bigint as valor_cents,
  coalesce(cc.nome, 'Sem centro de custo') as centro,
  coalesce(p.recorrente, false) as recorrente,
  (p.purchase_id is not null) as compra
from public.payables p
left join public.cost_centers cc on cc.id = p.cost_center_id;

-- recebimentos de empresas (faturas de marmita para empresas)
create or replace view relatorio.recebimentos as
select
  r.id,
  r.vencimento as competencia,
  (r.pago_em at time zone 'America/Sao_Paulo')::date as pago_dia,
  r.status,
  round(coalesce(r.valor, 0) * 100)::bigint as valor_cents
from public.receivables r;

grant usage on schema relatorio to relatorio_reader;
grant select on all tables in schema relatorio to relatorio_reader;
