# Portal do Cliente — arquitetura

> Pedido do Peter (01/12): cada cliente acompanha em tempo real o que está sendo feito para ele
> (cronograma da semana/mês, o que já foi entregue). O Chapelão ainda vê os **resultados do negócio**
> (vendas por canal, recompra, iFood, custos, lucro líquido) vindos do ERP dele.
> Para o cliente: app separado, login simples. Para o Peter: tudo continua no NÚCLEO.
>
> **Decidido em 01/12:** marca **ARTe** · cliente **só acompanha** (sem comentar/aprovar) · ERP do Chapelão
> mapeado (§6).

---

## 1. Visão geral

```
                         ┌───────────────────────────────┐
  Peter (NÚCLEO)         │  Supabase do NÚCLEO           │
  app de sempre ───────▶ │  projects · project_areas     │
  WhatsApp / Siri        │  tasks (client_visible…)      │
                         │  portal_* (clientes, logins,  │
                         │   atualizações, acessos)      │
                         │  schema `portal` = só views   │◀──┐ papel `portal_reader`
                         └───────────────────────────────┘   │ (só lê o schema portal)
                                                             │
                         ┌───────────────────────────────┐   │
  Clientes ────────────▶ │  Portal (Next.js separado)    │───┘
  login simples          │  clientes.<domínio>           │
                         │  sessão própria (cookie)      │───┐ papel `portal_reader`
                         └───────────────────────────────┘   │ (só lê views de relatório)
                                                             ▼
                         ┌───────────────────────────────┐
                         │  Supabase do erp-chapelao     │
                         │  schema `relatorio` = views   │
                         └───────────────────────────────┘
```

**Três peças, um dono:**

| Peça | Quem usa | Escreve? | Lê |
|---|---|---|---|
| NÚCLEO | Peter | tudo (tarefas, projetos, quem vê o quê) | tudo, inclusive os números do Chapelão |
| Portal | clientes | só o próprio login (troca de senha) e "visto em" | só o schema `portal` do NÚCLEO e o `relatorio` do ERP do cliente dele |
| ERP do Chapelão | operação do Chapelão | (continua como é) | — |

---

## 2. Decisões (e por quê)

1. **Portal é um app separado** (outro projeto na Vercel, mesmo repositório em `apps/portal` ou repo próprio).
   O cliente nunca carrega código, rotas ou dados do NÚCLEO. Um bug no portal não expõe as finanças do Peter.

2. **Clientes NÃO entram pelo Supabase Auth do NÚCLEO.**
   O NÚCLEO é de usuário único: cada usuário novo cria uma linha em `settings` e o `/api/ingest`, os crons
   e o WhatsApp exigem exatamente uma (`resolveOwnerId`). Além disso, RLS por `auth.uid()` foi pensado para um dono.
   → O portal tem **login próprio**: tabela `portal_logins` (usuário + hash da senha), sessão em cookie
   `httpOnly` assinado. É o "usuário simples, senha simples" pedido.

3. **Menor privilégio no banco.** O portal não usa a `service_role`.
   Ele conecta com um papel Postgres `portal_reader` que só tem `SELECT` nas **views** do schema `portal`
   (e `INSERT` em `portal_access_log`). As views já filtram o que é público. Mesmo que o portal tenha um bug,
   ele não consegue ler `transactions`, `crm_leads`, tempo, notas etc.

4. **O que o cliente vê é opt-in.** Projeto só aparece no portal se estiver ligado a um cliente; dentro dele,
   cada departamento/tarefa tem `client_visible`. Padrão: departamentos visíveis, tarefas herdando do departamento.
   Notas internas, prioridade "urgente", tempo registrado e estimativa **nunca** saem.

5. **"Tempo real" sem complicar.** O portal revalida a cada 30 s com a aba aberta e ao voltar para ela
   (SWR/`router.refresh`). Realtime do Supabase exigiria JWT do Supabase para o cliente — não vale a
   complexidade para um painel que muda poucas vezes por dia. Peter marca "feito" no NÚCLEO → cliente vê em até 30 s.

6. **Resultados do Chapelão ficam no ERP, calculados lá.** No ERP cria-se o schema `relatorio` com views
   (vendas por canal, recompra, custos, líquido por dia). Portal e NÚCLEO só leem essas views com um papel
   somente-leitura. Regra de negócio (o que é custo, o que é recompra) fica em SQL versionado no ERP, num lugar só.

7. **Módulos por cliente.** `portal_clients.modules` = `{tarefas}` para todos; `{tarefas, resultados}` para o
   Chapelão. Liga/desliga no NÚCLEO sem deploy.

---

## 3. Modelo de dados (NÚCLEO — migration nova)

```sql
-- quem é cliente e o que ele pode ver
portal_clients (
  id, user_id,                          -- dono = Peter
  name text,                            -- "Chapelão"
  slug text unique,                     -- usado em URLs internas
  modules text[] default '{tarefas}',   -- tarefas | resultados
  erp_source text null,                 -- 'chapelao' → qual conexão de relatório usar
  brand_color text, logo_url text,
  active bool default true
)
portal_client_projects (client_id, project_id)   -- um cliente pode ter 1+ projetos

-- logins do portal (vários por cliente: dono, sócio, gerente)
portal_logins (
  id, client_id, username citext unique,          -- "chapelao", "chapelao.gerente"
  password_hash text,                              -- argon2id
  display_name text,
  must_change_password bool default true,
  failed_attempts int, locked_until timestamptz,
  last_seen_at timestamptz
)

-- o que o Peter publica além das tarefas
portal_updates (id, client_id, project_id, body text, link_url text, created_at)  -- "Subi a campanha de dezembro"
portal_access_log (login_id, at, path)            -- para o NÚCLEO mostrar "viu ontem às 21h"

-- tarefas e departamentos ganham:
project_areas.client_visible bool default true
tasks.client_visible bool null      -- null = herda do departamento
tasks.client_title text null        -- título "para cliente" (sem jargão interno)
tasks.deliverable_url text null     -- link da entrega (arte, relatório, post)
tasks.planned_on date null          -- dia planejado no cronograma (≠ prazo)
```

**Views do schema `portal`** (as únicas coisas que o portal enxerga):

- `portal.tasks` — tarefas visíveis dos projetos do cliente: `client_id, project, area, title (client_title ?? title),
  status_cliente ('planejado' | 'em andamento' | 'entregue'), planned_on, due_on, completed_at, deliverable_url, sequence`.
- `portal.updates`, `portal.clients` (nome, módulos, marca), `portal.login_lookup` (para checar senha).

Segurança extra: `portal_reader` sem acesso às tabelas-base; views com `security_barrier`; todo filtro por `client_id`
vem da sessão (servidor), nunca da URL.

---

## 4. Portal — o que o cliente vê

Mobile-first, uma tela só por módulo, quase sem texto.

**Login:** usuário + senha. 1º acesso pede senha nova (mín. 6, sem regra chata). Bloqueio de 15 min após 5 erros.
"Esqueci a senha" = falar com o Peter (ele reseta no NÚCLEO). Sessão de 30 dias.

**Aba Cronograma (todos):**
- Topo: "Esta semana" — barra de progresso (3 de 7 entregues) e "atualizado há 2 min".
- Lista da semana por dia (`planned_on`), cada item com o status em cor: cinza planejado, roxo em andamento, verde entregue (com link).
- "Próximas semanas" e "Este mês" recolhidos.
- "Entregas recentes": linha do tempo das últimas entregues + `portal_updates` do Peter.
- Agrupa por departamento quando o projeto tiver (Marketing, Comercial…).

**Aba Resultados (só Chapelão):**
- Período: Hoje · Semana · Mês (com ← →) e comparação com o anterior.
- 4 números grandes: **Faturamento**, **Custos**, **Líquido no bolso**, **Recompra (%)**.
- Faturamento por canal (Anúncios/Meta, iFood, balcão/direto…) em barras; evolução diária.
- Custos por grupo (insumos, taxas iFood, anúncios, fixos) e margem.
- Cada número com "de onde vem" em uma linha (confiança do cliente no dado).

---

## 5. NÚCLEO — o que muda para o Peter

- **Projeto › "Cliente"**: ligar o projeto a um cliente do portal, escolher módulos, criar logins
  (usuário + senha gerada, botão copiar mensagem de WhatsApp com o acesso), resetar senha, ver "último acesso".
- **Tarefa**: chave "cliente vê" (herdada do departamento), título para o cliente, link da entrega, dia planejado.
- **"Ver como cliente"**: abre o portal em modo prévia (token de 5 min, só leitura) para conferir antes de mandar.
- **Publicar atualização** (texto curto + link) — também pelo WhatsApp: "atualiza o Chapelão: subi a campanha".
- **Resultados do Chapelão dentro do projeto** no NÚCLEO (mesmas views do ERP) — Peter vê o que o cliente vê.
- **Planejar a semana**: na tela do projeto, arrastar/atribuir `planned_on` (seg–sex) às próximas etapas da sequência;
  sugestão automática = próximas N etapas distribuídas pelos dias úteis pela estimativa.
- Parser: "planeja reels do Chapelão pra quarta", "entreguei o relatório do Chapelão (link …)".

---

## 6. Integração com o erp-chapelao

Projeto Supabase `qlswjefuinhbtlhauhgj` (outra conta). Mapeado em 01/12 pela API pública (só nomes de colunas).

### 6.1 O que existe

| Assunto | Tabelas | Campos que importam |
|---|---|---|
| Vendas | `pedidos`, `itens_pedido`, `combos` | `pedidos.total, subtotal, taxa_entrega, desconto, status, canal, tipo_entrega, forma_pagamento, created_at`; itens com `produto_id, quantidade, preco_unitario` |
| iFood | `ifood_relatorio` | (protegida — ver colunas com acesso) |
| Clientes / recompra | `clientes` | `total_pedidos, total_gasto, primeiro_pedido, ultimo_pedido, veio_de_anuncio, anuncio_meta, foi_indicado_por` |
| Anúncios (origem) | `clientes.veio_de_anuncio / anuncio_meta` | venda "de anúncio" = pedido de cliente que veio de anúncio |
| Custos | `recipes`, `recipe_items`, `option_ingredients`, `inventory_items`, `stock_movements`, `purchases`, `suppliers` | CMV pela ficha técnica (receita × custo do insumo) |
| Financeiro | `payables`, `receivables`, `cash_movements`, `cost_centers` | contas pagas/a pagar por centro de custo (fixos, taxas, anúncios…) |
| Outros | `cupons`, `indicacoes`, `comandas`, `companies`, `company_invoices` | descontos, indicações, vendas para empresas (marmitas) |

### 6.2 Como vira número (views `relatorio.*` no ERP)

- **Faturamento** = `sum(pedidos.total)` de pedidos não cancelados, por dia e por `canal` (+ iFood via `ifood_relatorio`).
- **Vendas de anúncios** = faturamento de pedidos cujo cliente tem `veio_de_anuncio`.
- **Recompra** = clientes com 2+ pedidos no período ÷ clientes que compraram no período (e % de faturamento vindo de quem já era cliente).
- **Custos** = CMV (itens vendidos × custo da ficha técnica) + taxas (iFood, entrega) + despesas pagas (`payables`/`cash_movements` por `cost_centers`).
- **Líquido no bolso** = faturamento − custos. Tudo em centavos, dia no fuso `America/Sao_Paulo`.

A definição exata (quais `status` contam, quais centros de custo são "anúncios", o que é fixo) fecha com o Peter
olhando os dados reais na C.4 — fica em SQL versionado no ERP, num lugar só.

### 6.3 Acesso (sem chave secreta)

O portal e o NÚCLEO **não** usam a chave `service_role` do ERP. Na C.4 o Peter roda no SQL Editor do ERP um script
que cria o papel `relatorio_reader` (login próprio, senha forte, `SELECT` só no schema `relatorio`) e guarda a
connection string do pooler como `ERP_CHAPELAO_DB_URL` nas variáveis da Vercel (portal e NÚCLEO). Cache de 60 s no servidor.

### 6.4 ⚠️ Achado de segurança no ERP (corrigir antes do portal)

Com a **chave pública** (a que vai no navegador do cardápio), qualquer pessoa consegue ler `pedidos`, `itens_pedido`,
`cupons` e **`clientes` com nome, telefone e endereço**. É vazamento de dados pessoais (LGPD).
Correção recomendada (C.4.0): ligar RLS nessas tabelas e expor ao cardápio público só o necessário —
por exemplo, o cliente acompanha o próprio pedido por uma função `acompanhar_pedido(id, telefone)` e
nunca lê a tabela inteira. As tabelas financeiras (`payables`, `receivables`, `cash_movements`, `purchases`…) já estão protegidas.

---

## 7. Boas práticas que entram desde o início

- **Senhas** argon2id; comparação em tempo constante; limite por IP e por usuário; cookie `httpOnly; Secure; SameSite=Lax`.
- **Nada sensível no cliente**: todo acesso a banco no servidor do portal; zero chaves no bundle.
- **Isolamento por cliente** testado: teste automático garante que login do cliente A nunca vê tarefa/resultado do B.
- **Log de acesso** (quem viu, quando) — útil comercialmente ("o cliente abriu ontem") e para auditoria.
- **LGPD**: o portal mostra só dados do negócio do próprio cliente; política curta de privacidade no rodapé.
- **PWA** do portal (ícone na tela do iPhone do cliente) e domínio próprio (`clientes.seudominio.com.br`) — passa profissionalismo.
- **Marca ARTe**: portal com a identidade da ARTe (nome, cores, "por ARTe" no rodapé) e o logo do cliente no topo.
  Domínio sugerido: `clientes.<domínio da ARTe>` (ou `portal.`); até ter domínio, `arte-clientes.vercel.app`.
- **Só leitura para o cliente**: não há botão que mude nada (além da própria senha). Menos superfície de ataque e de confusão.
- **Observabilidade**: erros do portal no log da Vercel; alerta no WhatsApp do Peter se o ERP ficar fora do ar.

---

## 8. Fases

| Fase | Entrega | Depende de |
|---|---|---|
| **C.1** | Migration do NÚCLEO (clientes, logins, visibilidade, `planned_on`) + papel `portal_reader` + views `portal.*` | — |
| **C.2** | NÚCLEO: aba "Cliente" no projeto (logins, módulos, prévia), campos de tarefa, planejar semana | C.1 |
| **C.3** | Portal: login, Cronograma da semana/mês, entregas, atualizações, PWA, deploy | C.1 |
| **C.4.0** | ERP: fechar o vazamento de `clientes`/`pedidos` pela chave pública (RLS) sem quebrar o cardápio | acesso ao SQL Editor do ERP |
| **C.4** | ERP: views `relatorio.*` + papel `relatorio_reader` | C.4.0 |
| **C.5** | Portal e NÚCLEO: aba Resultados do Chapelão | C.3, C.4 |
| **C.6** | Extras: atualização pelo WhatsApp, aviso ao cliente quando algo é entregue, relatório mensal em PDF | C.3 |

## 9. Em aberto

1. ~~Marca~~ → **ARTe**. Falta o domínio (usa `*.vercel.app` até lá).
2. ~~Comentar/aprovar~~ → **só acompanha**.
3. Na C.4, com o Peter olhando os dados: quais `status` de pedido contam como venda, quais `cost_centers` são anúncios/fixos/taxas, e se o iFood entra só pelo `ifood_relatorio`.
4. Gasto com anúncios (Meta Ads): hoje o ERP só sabe que o cliente *veio* de anúncio, não quanto foi investido. Para ROAS, lançar o gasto em `payables` (centro de custo "Anúncios") ou integrar a API do Meta depois.
