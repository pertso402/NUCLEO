# Portal do Cliente — arquitetura

> Pedido do Peter (01/12): cada cliente acompanha em tempo real o que está sendo feito para ele
> (cronograma da semana/mês, o que já foi entregue). O Chapelão ainda vê os **resultados do negócio**
> (vendas por canal, recompra, iFood, custos, lucro líquido) vindos do ERP dele.
> Para o cliente: app separado, login simples. Para o Peter: tudo continua no NÚCLEO.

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

Pré-requisito: acesso ao projeto Supabase do ERP (o conector desta sessão não enxerga — está em outra conta).

1. Mapear as tabelas reais do ERP (vendas/pedidos, canal, cliente, custos, taxas). **A confirmar.**
2. Migration no ERP: schema `relatorio` com views, por exemplo:
   - `relatorio.vendas_dia (dia, canal, pedidos, faturamento_cents)`
   - `relatorio.recompra_mes (mes, clientes, recorrentes, taxa)` — cliente que comprou de novo no período
   - `relatorio.custos_dia (dia, grupo, valor_cents)`
   - `relatorio.resultado_dia (dia, faturamento, custos, liquido)`
   Dinheiro em centavos (`bigint`), dias no fuso `America/Sao_Paulo` (mesmas regras do NÚCLEO).
3. Papel `portal_reader` no ERP com `SELECT` só em `relatorio.*`. Connection string guardada como
   `ERP_CHAPELAO_DB_URL` (Vercel do portal e do NÚCLEO), **nunca** no navegador.
4. Cache de 60 s no servidor (os números não mudam a cada segundo).
5. Anúncios: se "vendeu de anúncios" depender do Meta Ads (gasto/ROAS), entra numa fase posterior via API do Meta,
   gravando no ERP — o portal continua lendo só `relatorio`.

---

## 7. Boas práticas que entram desde o início

- **Senhas** argon2id; comparação em tempo constante; limite por IP e por usuário; cookie `httpOnly; Secure; SameSite=Lax`.
- **Nada sensível no cliente**: todo acesso a banco no servidor do portal; zero chaves no bundle.
- **Isolamento por cliente** testado: teste automático garante que login do cliente A nunca vê tarefa/resultado do B.
- **Log de acesso** (quem viu, quando) — útil comercialmente ("o cliente abriu ontem") e para auditoria.
- **LGPD**: o portal mostra só dados do negócio do próprio cliente; política curta de privacidade no rodapé.
- **PWA** do portal (ícone na tela do iPhone do cliente) e domínio próprio (`clientes.seudominio.com.br`) — passa profissionalismo.
- **Marca**: portal com a marca do Peter/agência e o logo do cliente no topo.
- **Observabilidade**: erros do portal no log da Vercel; alerta no WhatsApp do Peter se o ERP ficar fora do ar.

---

## 8. Fases

| Fase | Entrega | Depende de |
|---|---|---|
| **C.1** | Migration do NÚCLEO (clientes, logins, visibilidade, `planned_on`) + papel `portal_reader` + views `portal.*` | — |
| **C.2** | NÚCLEO: aba "Cliente" no projeto (logins, módulos, prévia), campos de tarefa, planejar semana | C.1 |
| **C.3** | Portal: login, Cronograma da semana/mês, entregas, atualizações, PWA, deploy | C.1 |
| **C.4** | ERP: mapear tabelas + views `relatorio.*` + papel somente-leitura | acesso ao Supabase do ERP |
| **C.5** | Portal e NÚCLEO: aba Resultados do Chapelão | C.3, C.4 |
| **C.6** | Extras: atualização pelo WhatsApp, aviso ao cliente quando algo é entregue, relatório mensal em PDF | C.3 |

## 9. Em aberto (decidir com o Peter)

1. Acesso ao Supabase do **erp-chapelao** (está em outra conta): convidar o conector ou passar a connection string do papel somente-leitura.
2. Domínio do portal e marca (nome pessoal "Peter" ou da agência ARTe?).
3. Quais canais de venda o ERP registra hoje (iFood, balcão, delivery próprio, anúncios?) e o que conta como "custo".
4. Cliente pode comentar/aprovar entregas pelo portal, ou é só leitura? (Recomendado começar só leitura.)
