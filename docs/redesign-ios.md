# Redesign iOS: análise do design atual e plano

Objetivo: transformar o painel num app **focado no iPhone**, limpo e funcional, com checklist mais
enxuto, gráficos úteis, tudo editável e o máximo de fluidez. É um app pessoal (agenda, planos e rotina).

## Decisão de plataforma

| Opção | Prós | Contras |
|---|---|---|
| App nativo SwiftUI | Fluidez e widgets nativos | Exige Mac/Xcode para compilar e conta Apple Developer (US$ 99/ano) ou reinstalar a cada 7 dias; reescrita total; dados atuais precisariam de importação |
| **PWA redesenhada no estilo iOS** ✅ | Roda hoje no iPhone (tela de início), sem Mac; mantém dados, backup, widget Scriptable e testes | Não é nativo (sem widget WidgetKit, haptics limitados) |

Escolha: **PWA** (não há Mac disponível e os dados atuais precisam ser preservados).

## Análise crítica do design atual

Prints em iPhone 15 Pro (390×844), claro e escuro.

| # | Tela | Problema | Impacto |
|---|---|---|---|
| D1 | Hoje | Muitos anéis: hero com 4 anéis + legenda 4× "0%" + um anel em cada card + anéis nos dias da faixa | Poluição visual; a informação principal (o que falta fazer) fica abaixo da dobra |
| D2 | Hoje | Compromissos aparecem só como um banner amarelo, sem horário | Não serve como agenda; não dá para ver a ordem do dia |
| D3 | Hoje | Itens concluídos continuam ocupando espaço | Checklist não "esvazia" ao longo do dia |
| D4 | Hoje | Para editar demandas/treino, o card vira um formulário com ↑ ↓ 🗑 por linha | Pesado, nada parecido com iOS |
| D5 | Navegação | 5 abas (Histórico quase sempre vazio) e botão de tema no cabeçalho | Aba desperdiçada; tema é configuração, não ação frequente |
| D6 | Editar | Cada item vira campo de texto + 4 botões; seções gigantes em `details` | Edição difícil no celular; fácil apagar/editar sem querer |
| D7 | Gráficos | Áreas aparecem duas vezes (donuts + barras); evolução vazia na 1ª semana; sem interação | Gráficos não respondem perguntas; nada acontece ao tocar |
| D8 | Histórico | Tabela densa e lista de `details` | Difícil comparar semanas no celular |
| D9 | Geral | Adicionar algo exige rolar até o card certo | Atrito para registrar rápido |

O que já é bom e será mantido: paleta e tipografia do sistema iOS, listas agrupadas estilo Lembretes,
animação do ✓, anéis estilo Atividade (no hero), modo escuro, `prefers-reduced-motion`, folha (sheet)
de nova semana, backup JSON, widget Scriptable, regras de cálculo e todos os dados salvos.

## Plano de implementação

Cada milestone é um commit, com testes automatizados (`npm test`), prints antes/depois (claro e escuro)
e revisão "rubber duck" por 3 agentes de modelos diferentes (GPT, MAI e Claude Haiku).

### R1. Fundação e navegação
- 4 abas: **Hoje**, **Semana**, **Progresso** (gráficos + histórico) e **Ajustes**.
- Tema sai do cabeçalho; fica em **Ajustes → Aparência** (controle segmentado). O botão **+** do cabeçalho entra no R2, junto com a adição rápida.
- Ícones da tab bar com estado ativo preenchido; tab bar e barra de título com blur.
- Troca de aba guarda e restaura a posição de rolagem de cada aba.
- **DoD**
  - [x] 4 abas funcionando; Histórico acessível dentro de Progresso.
  - [x] Tema configurável em Ajustes; nenhum botão de tema no cabeçalho.
  - [x] Rolagem de cada aba preservada ao voltar.
  - [x] Testes adaptados às novas abas e todos passando; sem erros de console.

### R2. Hoje: agenda + checklist limpo
- Hero compacto: anéis menores + % + status + sequência; legenda vira uma linha de pílulas.
- **Agenda do dia**: compromissos com **horário opcional** (`time: "HH:MM"`), ordenados como timeline.
  Dados antigos sem horário continuam válidos (vão para "Sem horário").
- Checklist por área sem anel em cada card: cabeçalho simples com ponto colorido e contagem `2/5`.
- **Ocultar concluídos** (preferência salva), com contador "N concluídos".
- **Adição rápida**: botão + abre uma folha (demanda ou compromisso, dia e horário).
- **Deslizar** a linha: para a esquerda apaga (demandas e compromissos), com **Desfazer** no aviso.
- Animações só com `transform`/`opacity` (60 fps).
- **DoD**
  - [x] `time` validado no `sanitizeState` (inválido é descartado) e exportado/importado no backup.
  - [x] Agenda ordenada por horário; itens sem horário no fim.
  - [x] Ocultar concluídos funciona e persiste.
  - [x] Adição rápida cria demanda/compromisso no dia escolhido.
  - [x] Apagar por deslize ou botão tem Desfazer.
  - [x] Testes novos para tudo acima; prints revisados.

### R3. Ajustes e edição estilo iOS
- Ajustes vira uma lista de navegação: cada seção abre uma página (com "‹ Ajustes" e animação de empurrar).
- Itens (metas, hábitos, atividades fixas, demandas, compromissos) aparecem como linhas; tocar abre
  uma **folha de edição** com os campos do item (texto, ícone, área, quando, horário, ativo) e **Apagar**.
- Modo **Editar** na lista: botão de apagar e alça para **arrastar e reordenar** (setas ↑/↓ no teclado).
- Widget, backup e zona de perigo preservados.
- **DoD**
  - [x] Todas as listas editáveis pela folha; validação (texto vazio não salva).
  - [x] Reordenar por arrastar e por teclado.
  - [x] Navegação Ajustes ⇄ subpáginas com botão voltar.
  - [x] Testes de edição, reordenação e remoção.

### R4. Progresso: gráficos interativos
- Segmento **Gráficos | Histórico**.
- Cartões de resumo (média da semana, melhor dia, sequência, metas).
- Barras por dia **tocáveis**: mostram o detalhe do dia (por área) abaixo do gráfico.
- Áreas uma única vez (barras horizontais), evolução semanal só com ≥ 2 pontos (com estado vazio claro),
  mapa de hábitos.
- Histórico em lista com mini-barras por semana e detalhe ao tocar.
- **DoD**
  - [x] Nenhuma visualização duplicada.
  - [x] Toque numa barra mostra o detalhe do dia (e acessível por teclado).
  - [x] Histórico navegável; remoção de semana preservada.
  - [x] Testes dos gráficos (rótulos acessíveis, seleção) e prints revisados.

## Registro do rubber duck

### R1
| Revisor | Achado | Decisão |
|---|---|---|
| GPT-5.3 Codex + MAI-Code-2 | Abrir um dia pela lista da Semana (`open-day`) não guardava a rolagem da Semana | ✅ Corrigido: toda troca de aba passa por `goTab()` (tab bar, `open-day`, nova semana). Teste de regressão |
| MAI-Code-2 | Escolher um segmento pelo teclado jogava o foco no `<body>` (o render recria o DOM) | ✅ Corrigido: botões do segmento têm `data-fk` e o foco volta para o escolhido. Teste de regressão |
| GPT-5.3 Codex | Teste de rolagem só cobria Hoje ⇄ Semana | ✅ Ampliado para as 4 abas |
| Claude Haiku 4.5 | Nenhum problema | — |

Os 2 testes de regressão falham no código antes da correção e passam depois.

### R2
| Revisor | Achado | Decisão |
|---|---|---|
| GPT-5.3 Codex | Sem a preferência salva, "Ocultar concluídos" saía com `aria-pressed="undefined"` | ✅ Corrigido. Teste de regressão |
| GPT-5.3 Codex | Com animação, o item concluído "saía" mas continuava no DOM | ✅ Corrigido: no fim da animação `leave` a tela é redesenhada. Teste de regressão |
| MAI-Code-2 | Toque duplo em "Adicionar" enquanto a folha desce criava o item duas vezes | ✅ Corrigido: envio ignorado durante o fechamento. Teste de regressão |
| MAI-Code-2 | Tarefa não podia ser editada nem mudada de dia pela folha | ✅ Corrigido: deslizar a tarefa mostra **Editar** (cinza) ao lado de Apagar. Teste de regressão |
| MAI-Code-2 | "Ocultar concluídos" não escondia água e estudos com a meta batida | ✅ Corrigido: contadores completos também saem (com animação) e entram na contagem. Teste de regressão |
| MAI-Code-2 | Tocar em "Apagar" logo após deslizar era ignorado (bloqueio de 400 ms) | ✅ Corrigido: o bloqueio não vale para os botões revelados. Teste de regressão |
| MAI-Code-2 | Ao ocultar o último item, o foco caía no `<body>` | ✅ Corrigido: o foco vai para o item seguinte, o anterior ou "Mostrar concluídos". Teste de regressão |
| MAI-Code-2 | "Desfazer" vencido continuava focável, invisível | ✅ Corrigido: o aviso fica `inert` ao sumir. Teste de regressão |
| Claude Haiku 4.5 | Nenhum problema | — |

Os 8 testes de regressão falham no código antes da correção e passam depois.

### R3
| Revisor | Achado | Decisão |
|---|---|---|
| GPT-5.3 Codex | Nenhum problema | — |
| MAI-Code-2 | Um render no meio do arraste deixava o gesto antigo reordenar a lista ao soltar | ✅ Corrigido: o render cancela o arraste em andamento. Teste de regressão |
| MAI-Code-2 | Salvar/apagar pela folha recriava a lista e o foco se perdia ao fechar | ✅ Corrigido: ao fechar, o foco vai para o item salvo, para quem abriu a folha ou para "Novo…". Teste de regressão |
| MAI-Code-2 | Apagar tudo / importar backup mantinham listas no modo Editar | ✅ Corrigido: `ui.editing` é zerado. Teste de regressão |
| Claude Haiku 4.5 | Nenhum problema | — |

Os 3 testes de regressão falham no código antes da correção e passam depois.
### R4
| Revisor | Achado | Decisão |
|---|---|---|
| GPT-5.3 Codex + MAI-Code-2 | Semanas abertas no Histórico continuavam abertas depois de apagar tudo / importar backup (a semana nova já aparecia expandida) | ✅ Corrigido: reset e importação fecham todas. Teste de regressão |
| MAI-Code-2 | Remover uma semana jogava o foco no `<body>` | ✅ Corrigido: o foco vai para a semana vizinha ou, sem semanas, para o segmento Histórico. Teste de regressão |
| Claude Haiku 4.5 | Nenhum problema | — |

Os 2 testes de regressão falham no código antes da correção e passam depois.
