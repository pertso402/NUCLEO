-- ============================================================
-- ERP do Chapelão — corrige `relatorio._estrutura` (só nomes de colunas das tabelas de custo e iFood).
-- information_schema esconde o que o papel não pode ler; pg_catalog não. Roda no SQL Editor DO ERP.
-- Nenhum dado é exposto: só nome da tabela, da coluna e o tipo.
-- ============================================================
-- a versão anterior tinha outros tipos de coluna: recria do zero
drop view if exists relatorio._estrutura;
create view relatorio._estrutura as
select c.relname::text as table_name, a.attname::text as column_name, format_type(a.atttypid, a.atttypmod) as data_type
from pg_catalog.pg_attribute a
join pg_catalog.pg_class c on c.oid = a.attrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('ifood_relatorio', 'payables', 'receivables', 'cash_movements', 'cost_centers', 'purchases',
                    'suppliers', 'recipes', 'recipe_items', 'inventory_items', 'stock_movements', 'option_ingredients',
                    'combos', 'company_invoices')
  and a.attnum > 0 and not a.attisdropped
order by c.relname, a.attnum;
grant select on relatorio._estrutura to relatorio_reader;
