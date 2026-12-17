# Análise crítica e plano de implementação

> Branch: `melhorias/qualidade-seguranca` · análise feita sobre o commit `65fe061`.

## 1. Análise crítica do que existe

### O que está bom (manter)
- **Zero build, zero dependência em runtime.** Um `index.html` que abre em qualquer servidor estático e funciona offline. Para um app pessoal, esse é o ponto forte do projeto.
- **Merge do `CONFIG` sem perder dados** (`mergeList` / `applyConfigUpdate`): respeita o que o usuário adicionou, editou ou removeu no painel. É a parte mais sofisticada do código.
- **Acessibilidade acima da média:** `aria-pressed`, `role="progressbar"`, `aria-label` nos gráficos SVG, `prefers-reduced-motion`, foco preservado entre renders.
- **Privacidade bem pensada no widget:** só números vão para o Gist; o token não entra no backup.
- **Escape de texto (`esc`)** aplicado na grande maioria dos pontos de saída.

### Problemas encontrados (por gravidade)

| # | Gravidade | Problema | Onde |
|---|---|---|---|
| P1 | 🔴 Alta | **XSS via backup importado.** `icon` de hábitos/atividades vai para o HTML sem `esc()` (cards Saúde e Hábitos, tabela de hábitos, histórico). `id` de `studySplit`/metas entra em atributos `data-fk`/`data-rk` sem escape. Como o `maxlength=4` só vale na interface, um JSON importado (ou um `CONFIG` editado) executa script e pode **ler o token do GitHub** guardado em `localStorage` (`painelSemanal.widget`). | `index.html` (`cardHealth`, `cardHabits`, `renderCharts`, `renderHistory`, `counterRow`, `renderWeek`) |
| P2 | 🔴 Alta | **Validação de importação rasa.** `isValidState` só checa o formato de topo. Dias, listas, números e strings malformados passam e quebram o render (tela branca) ou corrompem o estado salvo. | `isValidState`, `hydrate`, import |
| P3 | 🟠 Média | **Nenhum teste automatizado nem CI.** A lógica crítica (sequência, % do dia, metas, merge do CONFIG, virada de semana, recompensa de jogo) só foi testada manualmente. Qualquer mudança é arriscada. | repo |
| P4 | 🟠 Média | **Service worker grava respostas de erro no cache.** Na navegação, faz `cache.put` sem checar `res.ok`: um 404/500 do Pages vira o "app offline". Além disso, `widget.js` é servido *cache-first*, então o botão "Copiar script" pode entregar um script antigo. | `sw.js` |
| P5 | 🟠 Média | **Sem Content-Security-Policy.** Em caso de XSS, nada limita para onde o token pode ser enviado. | `<head>` |
| P6 | 🟡 Baixa | **Versionamento manual do cache** (`painel-v10`): esquecer de aumentar deixa usuários com versão velha. | `sw.js`, README |
| P7 | 🟡 Baixa | **`CONFIG` desatualizado no código público** (`weekStart` 26/10, prova em 30/11 já passou). Funciona (o app pula para a semana atual), mas mostra que o fluxo "agente edita o CONFIG" cria dívida. | `CONFIG` |
| P8 | 🟡 Baixa | **Monólito de ~2.000 linhas** (CSS + 1.200 linhas de JS). Ainda é legível, mas cálculo, render e efeitos colaterais estão misturados. | `index.html` |
| P9 | 🟡 Baixa | Uso de `confirm()` nativo, destoando das *sheets* estilo iOS. | ações `remove`, `reset-all` etc. |

### Decisão de arquitetura
**Não** vou quebrar o `index.html` em módulos nem introduzir build: isso iria contra a proposta do projeto e não resolve nenhum problema real de usuário. Os testes vão carregar o próprio `index.html` em um DOM simulado (jsdom) e chamar as funções globais. Assim, ganhamos rede de segurança sem mudar a arquitetura. O `package.json` é **só de desenvolvimento**: o app publicado continua sem dependências.

## 2. Plano de implementação

Cada milestone vira **um commit**. Antes de cada commit, as mudanças passam por um **rubber duck multiagente**: revisores independentes rodando em **modelos diferentes** (OpenAI GPT, Microsoft MAI e Anthropic Claude) leem o diff e apontam bugs. Os achados válidos são corrigidos antes do commit e ficam registrados na seção 3.

### M1 — Rede de segurança: testes automatizados + CI
**Entregas**
- `package.json` (só dev) com `jsdom` e `npm test` usando o runner nativo `node:test`.
- `tests/helpers.js`: carrega o `index.html` real numa data simulada (`?data=`), com `localStorage` controlado.
- Testes de: `mergeList`/`applyConfigUpdate`, `dayAreas`/`dayPct`, `goalMetric`, `streak`/`dayStreak`/`bestStreak`, `gameUnlocked`, `startNewWeek`, render das 5 abas sem erro.
- Workflow `.github/workflows/test.yml` rodando `npm test` em push/PR.

**DoD**
- [x] `npm test` passa localmente, do zero (`npm ci && npm test`).
- [x] Cobre os 7 grupos de lógica listados acima, incluindo casos de borda (dia de descanso, hoje em aberto, semana pulada).
- [x] Nenhuma mudança de comportamento no app (`index.html` intacto).
- [x] CI configurado; README explica como rodar os testes.
- [x] Rubber duck sem achados críticos pendentes.

### M2 — Segurança: fechar o XSS e endurecer a importação
**Entregas**
- `esc()` em todo ponto de saída de `icon` e de `id` em atributos.
- `sanitizeState()`: normaliza tipos (strings, números finitos, booleanos, datas ISO), limita tamanho de `icon`, descarta itens sem `id`, reconstrói dias faltantes. Roda em **toda** hidratação (localStorage e import).
- CSP via `<meta>`: `default-src 'self'`, `connect-src 'self' https://api.github.com`, sem `object-src`, `base-uri 'self'`, `form-action 'self'`.
- Testes de regressão: backup malicioso não cria elementos/handlers; backup malformado é reparado ou rejeitado com aviso, sem tela branca.

**DoD**
- [x] Teste com payload `<img src=x onerror=…>` em `icon`, `id` e `label` não executa nem injeta elementos.
- [x] Teste de import com tipos errados não lança exceção no render.
- [x] CSP não quebra o app (todas as abas renderizam nos testes; sem violação no console).
- [x] Backups antigos válidos continuam importando idênticos (teste de ida e volta).
- [x] Rubber duck sem achados críticos pendentes.

### M3 — Confiabilidade offline e versão do cache
**Entregas**
- `sw.js`: só grava no cache respostas `ok`; `widget.js` e `manifest.json` em *network-first* com fallback; `CACHE` → `painel-v11`.
- Teste que garante que todo arquivo de `ASSETS` existe no repo e que a versão do `CACHE` muda quando os arquivos mudam (checagem por hash em `tests/`).
- README atualizado (fluxo de publicação + testes).

**DoD**
- [x] Testes do SW (com `fetch`/`caches` simulados) provam: 404 não entra no cache; offline cai no cache; `widget.js` vem da rede quando há rede.
- [x] Teste falha se alguém mudar um asset e esquecer de aumentar o `CACHE`.
- [x] README revisado.
- [x] Rubber duck sem achados críticos pendentes.

### Fora de escopo (próximos passos sugeridos)
- Trocar `confirm()` por *sheets* (P9) e modularizar o JS (P8), só se o app crescer.
- Mover demandas do trabalho para fora do `CONFIG` público (P7).

## 3. Registro do rubber duck

Revisores independentes (agentes de *code review*), cada um num modelo de fornecedor diferente, leem o diff antes do commit. O modelo autor é o Claude Opus 5.5 (Anthropic). Não havia modelo da Meta disponível no ambiente.

### M1 — testes + CI
| Revisor (modelo) | Achado | Decisão |
|---|---|---|
| GPT‑5.3‑codex (OpenAI) | Testes presos ao `CONFIG` real: a "rotina de segunda" quebraria a suíte sem regressão nenhuma. | ✅ Corrigido: `tests/fixtures/config.js` congela o CONFIG; 2 testes de fumaça validam o CONFIG real na data de hoje. Provado alterando `weekStart` do CONFIG real: 33/33 continuam passando. |
| GPT‑5.3‑codex (OpenAI) | CI só rodava em push na `main`, mas o README dizia "a cada push". | ✅ Corrigido: roda em qualquer push e PR. |
| MAI‑code‑2 (Microsoft) | `engines: >=20`, mas o `jsdom@31` exige Node `^22.22.2 \|\| ^24.15.0 \|\| >=26`. | ✅ Corrigido em `package.json` e README. |
| Claude Haiku 4.5 (Anthropic) | Nenhum achado relevante. | — |

**DoD M1:** ✅ `npm ci && npm test` do zero (33 testes) · ✅ 7 grupos de lógica cobertos · ✅ `index.html` intacto · ✅ CI + README · ✅ achados resolvidos.


### M2 — segurança
| Revisor (modelo) | Achado | Decisão |
|---|---|---|
| GPT‑5.3‑codex (OpenAI) | `base` malformado (ex.: `base.habits = {}`) passava pelo `sanitizeState` e, na próxima atualização do `CONFIG`, `mergeList` lançava `base.map is not a function`. | ✅ Corrigido: `mergeList` só aceita listas de objetos. Teste de regressão. |
| MAI‑code‑2 (Microsoft) | Mesmo achado do `base`, com o agravante de que o estado quebrado fica salvo e o app abre em branco **sempre**. | ✅ Mesmo conserto (achado confirmado por dois modelos independentes). |
| MAI‑code‑2 (Microsoft) | O sanitize cortava textos em 500 caracteres e listas em 1000 itens, limites que a interface não tem: um backup válido perderia dados em silêncio. | ✅ Corrigido: só coerção de tipo, sem corte. Teste com texto de 5000 caracteres, emoji compostos e 1200 metas. |
| MAI‑code‑2 (Microsoft) | Ids como `__proto__`/`constructor` passavam: `day.habits["__proto__"]` aponta para `Object.prototype`, o hábito aparece marcado e não desmarca. O histórico nem validava ids. | ✅ Corrigido: `okId` rejeita nomes de `Object.prototype` nas listas, nos mapas de marcação e no histórico. Teste de regressão. |
| Claude Haiku 4.5 (Anthropic) | Nenhum achado relevante. | — |

Verificações extras do autor: (1) os testes de segurança **falham** no código antigo (8 de 10) e passam no novo; um teste de XSS passava por engano porque só olhava a última aba, e foi corrigido para checar aba por aba. (2) CSP validada num Edge real (headless): as 5 abas renderizam, o service worker registra e não há violação no console.

**DoD M2:** ✅ payload XSS não injeta em nenhuma aba · ✅ tipos errados não quebram o render · ✅ CSP sem violações · ✅ ida e volta idêntica · ✅ achados resolvidos (61 testes).

### M3 — offline e versão do cache
| Revisor (modelo) | Achado | Decisão |
|---|---|---|
| GPT‑5.3‑codex (OpenAI) | Nenhum achado relevante. | — |
| MAI‑code‑2 (Microsoft) | Nenhum achado relevante. | — |
| Claude Haiku 4.5 (Anthropic) | Ícone pedido offline e fora do cache: o `fetch` rejeitava sem `.catch`. O navegador trata como erro de rede, mas fica uma rejeição solta no console do SW. | ✅ Corrigido: devolve `Response.error()` explícito. Teste de regressão. |

Verificações extras do autor: (1) os testes do SW rodados contra o `sw.js` antigo falham exatamente nos bugs do P4 (6 de 15: 404 entrando no cache, `widget.js`/`manifest.json` presos na versão velha, lock). (2) Trocar um ícone sem `npm run cache:bump` faz a suíte falhar, e depois do bump ela volta a passar. (3) Num Edge real (headless), o app abre controlado pelo SW com o servidor respondendo 404 e também offline. (4) Decisão: como `index.html`, `widget.js` e `manifest.json` agora vêm da rede primeiro, só os ícones entram no hash, e a rotina de segunda (editar o `CONFIG`) continua sem precisar mexer no `CACHE`.

**DoD M3:** ✅ testes do SW (404, offline, rede primeiro) · ✅ lock falha sem bump · ✅ README revisado · ✅ achados resolvidos (62 testes).
