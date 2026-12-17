# 📊 Painel Semanal

Meu painel de hábitos, metas e tarefas da semana. Feito pra usar no celular, funciona offline e não precisa de login.

**[Abrir o demo](https://blima-p.github.io/painel-semanal/)** · [Portfólio](https://blima-p.github.io/Portfolio/) · Para simular outra data (em janela anônima, sem dados salvos): [`?data=2026-11-04`](https://blima-p.github.io/painel-semanal/?data=2026-11-04)

<p align="center">
  <img src="docs/captura-hoje.png" alt="Tela Hoje do Painel Semanal no celular: contagem regressiva da prova, dias da semana, anéis de progresso por área e card de trabalho" width="320">
</p>

**Como funciona por dentro**

- **PWA instalável e offline:** `manifest.json` + service worker (`sw.js`) com cache versionado; depois do primeiro acesso, abre sem internet.
- **Sem login e sem servidor:** os dados ficam no `localStorage` do aparelho; o app pede armazenamento persistente ao navegador.
- **Backup e migração:** exportação/importação em JSON, e o `CONFIG` novo é aplicado sem apagar histórico nem marcações.
- **Sem build e sem dependências:** HTML, CSS e JavaScript puros em um único `index.html`.
- **Widget de iPhone:** script para o Scriptable que lê de um Gist secreto um resumo do progresso e da sequência, sem os textos das tarefas nem o token.

- Visão do **dia** (hoje em destaque) e da **semana**
- **Agenda do dia**: compromissos com horário opcional, em ordem; o próximo fica em destaque
- Botão **+** no topo: cria tarefa ou compromisso em qualquer dia da semana
- Treinos fixos, demandas do trabalho, horas de estudo (AWS + Inglês) e hábitos com um toque
- **Ocultar concluídos** para deixar só o que falta (inclui água e estudos com a meta batida); **deslize para a esquerda** para editar ou apagar, com **Desfazer**
- 🎮 **Tempo de jogo como recompensa**: você libera minutos de jogo conforme cumpre o dia — joga sem culpa
- 🎯 **Contagem regressiva** da prova/meta (AWS CLF-C02) na tela Hoje
- Barras de progresso, gráficos e sequência 🔥 de cada hábito
- Botão **Nova semana**, com histórico e comparação entre semanas (aba **Progresso → Histórico**)
- Backup em JSON (exportar e importar)
- Widget do iPhone com a sequência de dias (via Scriptable)
- Modo claro e escuro

---

## 📱 Como instalar no celular

### iPhone (Safari)
1. Abra o link no **Safari**. Tem que ser o Safari, o Chrome do iPhone não instala.
2. Toque no botão **Compartilhar** (o quadrado com a setinha pra cima).
3. Role a lista e toque em **Adicionar à Tela de Início**.
4. Toque em **Adicionar**. Vai aparecer o ícone **Painel** na tela inicial.
5. Abra pelo ícone. Ele abre em tela cheia, que nem um app.

### Android (Chrome)
1. Abra o link no **Chrome**.
2. Toque em **Instalar app** quando aparecer o aviso, ou no menu **⋮** → **Instalar app** / **Adicionar à tela inicial**.
3. Confirme. O ícone **Painel** aparece na tela inicial e na lista de apps.

> Depois de abrir uma vez com internet, o painel funciona **offline**.
> Os dados ficam salvos **no próprio celular** e continuam lá depois de fechar o app.

### 💾 O histórico fica salvo?
Sim: todas as semanas ficam guardadas **até você apagar**, sem limite. O app ainda pede ao iOS armazenamento persistente. Só cuidado com três coisas:
- **Use sempre pelo ícone da tela inicial.** No iPhone, o app instalado e a aba do Safari guardam dados **separados**.
- **Apagar o ícone** do app ou **limpar os dados do Safari** (Ajustes → Safari → Limpar Histórico e Dados) apaga tudo.
- Exporte um backup de vez em quando em Ajustes → Backup → **Exportar JSON**. No iPhone, abre a folha de compartilhar: escolha **Salvar em Arquivos** (ou iCloud Drive / WhatsApp). Para restaurar, use **Importar JSON** → **Escolher Arquivo**. O app avisa quando passar 1 mês sem backup.

### Visual
Ele foi feito pra parecer app de iPhone: título grande, abas embaixo com efeito de vidro, anéis de progresso no estilo do app Fitness (🔵 Trabalho, 🔴 Saúde, 🟣 Estudos, 🟠 Hábitos), listas no estilo Lembretes e chaves de liga/desliga iguais às do iOS. Segue o modo claro/escuro do iPhone, ou você escolhe em **Ajustes → Aparência**. No iOS 18+, marcar um item dá uma vibraçãozinha.

Ao marcar algo, a rodinha se completa e desenha o ✓, os % sobem animados e a troca de aba/dia é suave. Quando o dia fecha em 100%, cai confete 🎉. Na aba Semana, as metas ficam recolhidas em **Metas da semana**: toque para abrir. Se o iPhone estiver com "Reduzir movimento" ligado, as animações são desligadas.

### 🎮 Tempo de jogo como recompensa

Em vez de jogar e se cobrar depois, o painel transforma o jogo em **prêmio por cumprir o dia**. No card **Jogo** (aba Hoje), você só libera minutos de jogo conforme avança nas suas tarefas e hábitos — é o *princípio de Premack*: usar o que você gosta (jogar) como recompensa do que precisa fazer (estudar).

- Quanto mais % do dia você fecha, mais minutos libera. Num dia 100% você ganha o máximo configurado.
- Antes de bater o **% mínimo**, o jogo fica 🔒 bloqueado — é o empurrãozinho pra começar.
- Use o contador **+/−** pra registrar quanto já jogou e ver quanto ainda "cabe" sem culpa.
- O tempo de jogo **não entra** nas rodinhas de progresso: ele é consequência do seu dia, não mais uma tarefa.

Ajuste em **Ajustes → Preferências**: ligar/desligar, minutos liberados num dia 100% (padrão 90) e o % mínimo pra liberar (padrão 50%).

### 🎯 Contagem regressiva da prova

Na tela **Hoje** aparece quantos dias faltam para a sua prova/meta (começa apontando para a **AWS Cloud Practitioner — CLF-C02**). O recado muda conforme a data chega perto: mais de um mês ("dá tempo, comece hoje"), reta final ("foco em simulados"), véspera ("durma bem") e no dia ("manda ver 🍀").

Em **Ajustes → Preferências** você muda o **nome** e a **data** da prova. Assim que marcar o exame, é só colocar a data certa; deixe a data **vazia** para esconder o contador.

### 📲 Widget do iPhone (sequência de dias)

App da web não pode ter widget próprio no iPhone, então o widget roda no **Scriptable** (app gratuito que faz widgets por script). Ele mostra a sequência de dias seguidos, o % de hoje, os 4 anéis por área e a semana. Ele fica laranja quando a sequência está em risco e azul quando o dia está garantido.

1. Instale o **Scriptable** na App Store.
2. No painel: Ajustes → **Widget do iPhone** → toque em **Crie uma chave no GitHub**. Deixe marcado só **gist**, escolha a validade (pode ser *No expiration*), toque em **Generate token** e copie a chave (`ghp_…`).
3. Cole a chave no painel e toque em **Conectar**.
4. Toque em **Copiar script**. Abra o Scriptable, toque em **+**, cole, renomeie o script para **Painel** e toque em **OK**.
5. Na tela de início: segure num espaço vazio → **Editar** → **Adicionar widget** → **Scriptable** → pequeno ou médio. Toque no widget e, em **Script**, escolha **Painel**.

Também funciona na tela bloqueada (circular, retangular e em linha). **Tocar no widget abre o painel** instalado: ele usa o link `webapp://` do iOS, que não é oficial da Apple. Se algum dia abrir o app errado, mude `ABRIR_PAINEL` para `false` no começo do script dentro do Scriptable.

- **Sequência** = dias seguidos com pelo menos **80%** feito. O % muda em `CONFIG.settings.streakMinPct`. No domingo só contam os hábitos (sem treino nem estudo), e o dia de hoje ainda em aberto não quebra a sequência.
- O painel envia só números (% e sequência) para um **Gist secreto** no seu GitHub, na hora em que você marca algo.
- **Atualização automática (vem ligada):** depois de cada marcação, o Scriptable abre por um instante com os dados novos e volta sozinho pro painel, e o widget já mostra o novo valor. Funciona até sem internet; o script precisa se chamar **Painel**. Dá pra desligar em Ajustes → Widget do iPhone → **Atualizar o widget a cada marcação**. Desligado, quem decide quando o widget redesenha é o iOS (normalmente a cada 5–15 min), e aparece o botão **↻ Atualizar widget** na tela Hoje.
- **A chave do GitHub:** é grátis. Dura o prazo que você escolheu ao criar (*No expiration* = até você apagar), mas o GitHub apaga sozinho chaves que ficam 1 ano sem uso. Com a permissão **gist**, ela só mexe nos seus Gists, nada dos repositórios. Se vencer, o painel mostra "chave expirada": crie outra e toque em Conectar de novo. Para cancelar: github.com/settings/tokens → Delete.
- A chave fica **só no celular**: não vai no backup nem no código. Para parar, use **Desconectar**.

---

## ✏️ Como editar (sem mexer em código)

Tudo pelo próprio app, na aba **Ajustes** (cada item abre uma página, com **‹ Ajustes** para voltar). Nas listas: toque na linha para abrir a **folha de edição** (nome, ícone, área, quando, ativo e **Apagar**); **Editar** mostra o botão de apagar e a alça ≡ para **arrastar e reordenar** (no teclado, setas ↑/↓ na alça):

| O quê | Onde |
|---|---|
| Horário do trabalho, horário de acordar, meta de água, horas de estudo | Ajustes → **Preferências** |
| Tema (automático, claro, escuro) | Ajustes → **Aparência** |
| Recompensa de jogo (ligar/desligar, minutos liberados, % mínimo) | Ajustes → **Preferências** |
| Nome e data da prova/meta (contagem regressiva) | Ajustes → **Preferências** |
| Metas da semana (adicionar, editar, apagar, reordenar) | Ajustes → **Metas semanais** |
| Treino padrão de cada dia | Ajustes → **Treino padrão** |
| Demandas de cada dia | Botão **+**, Ajustes → **Demandas da semana** ou direto no card **Trabalho** da aba Hoje (deslize → **Editar** para mudar texto ou dia) |
| Compromissos, provas e prazos | Botão **+** (escolha *Compromisso*), tocar no item da **Agenda** para editar, ou Ajustes → **Compromissos** |
| Apagar demanda ou compromisso | Deslize a linha para a esquerda → **Apagar** (o aviso tem **Desfazer**) |
| Ligar/desligar os hábitos, criar e editar hábito (ícone, quando) | Ajustes → **Hábitos** (chave liga/desliga; toque na linha para editar) |
| Treino diferente só num dia | Aba Hoje → card **Saúde** → Editar (toque na atividade ou em **Nova atividade**) |
| Backup | Ajustes → **Backup** |

### Nova semana
No domingo à noite ou na segunda, vá em **Semana → Começar nova semana**:
- a semana atual vai pro **Histórico**;
- a próxima começa com os treinos fixos e os hábitos **desmarcados**;
- dá pra escolher quais demandas/metas não concluídas **levar junto**.

---

## 🔁 Rotina de segunda: "atualizar a semana"

Toda segunda, é só pedir pro agente **"atualizar a semana"** e mandar:
1. as demandas do trabalho de cada dia;
2. mudanças nas metas;
3. treinos diferentes do padrão;
4. compromissos, provas ou prazos de estudo.

O agente mexe no objeto `CONFIG` no topo do `index.html` (datas, metas, demandas), aumenta o `configVersion`, publica e manda uma listinha do que mudou.

### Como a atualização chega no celular
- **Automático (GitHub Pages):** abra o app com internet. Se aparecer **"Nova versão disponível → Atualizar agora"**, toque. Senão, é só fechar e abrir de novo.
- O app aplica o CONFIG novo **sem apagar** o histórico, as marcações, nem o que você editou pelo painel (metas que você apagou continuam apagadas).
- **Alternativa:** importe um backup em Ajustes → Backup → **Importar JSON**.

> ⚠️ O repositório é público. Se não quiser que as demandas do trabalho fiquem visíveis, coloque-as direto no app (card Trabalho), não no `CONFIG`.

---

## 🛠️ Pros curiosos

- `index.html`: o app inteiro (HTML + CSS + JS), sem build e sem dependências. O `CONFIG` fica no topo.
- `sw.js`: service worker (modo offline). `index.html`, `widget.js` e `manifest.json` vêm sempre da rede quando há internet (o cache é só reserva offline, e páginas de erro como 404 nunca entram nele), então a rotina de segunda **não** precisa mexer no `CACHE`. Só os ícones são servidos do cache: se trocar um ícone ou a lista `ASSETS`, rode `npm run cache:bump` (aumenta o `CACHE`, ex.: `painel-v11` → `painel-v12`, e atualiza `tests/sw-assets.lock.json`). Um teste falha se você esquecer.
- `manifest.json` + ícones: deixam instalar como app.
- `widget.js`: script do widget pro Scriptable (o botão **Copiar script** já preenche o id do Gist).
- Os dados ficam no `localStorage` com a chave `painelSemanal.v1`.
- Pra testar outra data: `?data=2026-11-01` no fim do link.

Rodar localmente:
```bash
python -m http.server 8000
# abre http://localhost:8000
```

### Testes automatizados
O app continua **sem dependências**; o `package.json` é só para os testes. Eles abrem o próprio `index.html` num navegador simulado ([jsdom](https://github.com/jsdom/jsdom)) numa data fixa e conferem a lógica: % do dia, metas, sequências, recompensa de jogo, virada de semana e o merge do `CONFIG`. A maioria usa um `CONFIG` congelado (`tests/fixtures/config.js`), então atualizar a semana **não** quebra os testes; um teste de fumaça abre o `CONFIG` real na data de hoje para pegar erro de digitação.

Também há testes de segurança (`tests/security.test.js`: backup malicioso não injeta HTML, backup malformado é reparado ou recusado) e do service worker (`tests/sw.test.js`: o `sw.js` real roda com rede e cache simulados).

```bash
npm ci     # uma vez (precisa do Node 22.22+ ou 24.15+)
npm test
```

Os testes rodam sozinhos no GitHub a cada push e pull request (aba **Actions**). Rode antes de publicar, principalmente depois de mexer no `CONFIG`.
