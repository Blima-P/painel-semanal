const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, STORAGE_KEY } = require('./helpers');

let app;
const open = opts => (app = loadApp(opts));
afterEach(() => { app?.close(); app = null; });

describe('mergeList (aplicar CONFIG novo sem perder edições)', () => {
  test('mantém itens do usuário, respeita remoção e insere item novo do CONFIG na posição certa', () => {
    open();
    const out = app.json(`mergeList(
      [{ id: 'a', t: 1 }, { id: 'u', t: 9 }],
      [{ id: 'a', t: 1 }, { id: 'b', t: 2 }],
      [{ id: 'a', t: 1 }, { id: 'b', t: 2 }, { id: 'c', t: 3 }])`);
    assert.deepEqual(out.map(i => i.id), ['a', 'c', 'u']);
  });

  test('mudança no CONFIG sobrescreve o item mas preserva a marcação (done)', () => {
    open();
    const out = app.json(`mergeList([{ id: 'a', t: 'velho', done: true }], [{ id: 'a', t: 'velho' }], [{ id: 'a', t: 'novo' }])`);
    assert.deepEqual(out, [{ id: 'a', t: 'novo', done: true }]);
  });

  test('edição do usuário vence quando o CONFIG não mudou aquele item', () => {
    open();
    const out = app.json(`mergeList([{ id: 'a', t: 'meu' }], [{ id: 'a', t: 'cfg' }], [{ id: 'a', t: 'cfg' }])`);
    assert.deepEqual(out, [{ id: 'a', t: 'meu' }]);
  });

  test('item removido pelo usuário volta se o CONFIG mudar ele', () => {
    open();
    const out = app.json(`mergeList([], [{ id: 'a', t: 1 }], [{ id: 'a', t: 2 }])`);
    assert.deepEqual(out, [{ id: 'a', t: 2 }]);
  });

  test('aceita listas ausentes', () => {
    open();
    assert.deepEqual(app.json('mergeList(undefined, undefined, [{ id: "x" }])'), [{ id: 'x' }]);
  });
});

describe('applyConfigUpdate', () => {
  test('preserva marcações e metas do usuário e traz metas novas do CONFIG', () => {
    open();
    app.run(`
      state.week.days['2026-10-27'].habits['h-sono'] = true;
      state.goals.push({ id: 'minha', area: 'trabalho', text: 'meta minha' });
      CONFIG.goals.push({ id: 'g-nova', area: 'saude', text: 'meta nova' });
      CONFIG.configVersion++;
      applyConfigUpdate();`);
    const ids = app.json('state.goals.map(g => g.id)');
    assert.ok(ids.includes('minha'));
    assert.ok(ids.includes('g-nova'));
    assert.equal(app.run(`state.week.days['2026-10-27'].habits['h-sono']`), true);
    assert.equal(app.run('state.configVersion'), app.run('CONFIG.configVersion'));
  });

  test('weekStart novo no CONFIG arquiva a semana atual e descarta metas "once"', () => {
    open();
    app.run(`
      state.goals.push({ id: 'once1', area: 'saude', text: 'só nesta semana', once: true });
      CONFIG.weekStart = '2026-11-02';
      applyConfigUpdate();`);
    assert.equal(app.run('state.history.length'), 1);
    assert.equal(app.run('state.history[0].start'), '2026-10-26');
    assert.equal(app.run('state.week.start'), '2026-11-02');
    assert.equal(app.run(`state.goals.some(g => g.id === 'once1')`), false);
  });
});

describe('dayAreas / dayPct', () => {
  test('domingo (descanso) só conta hábitos de todo dia', () => {
    open();
    const a = app.json(`dayAreas('2026-11-01')`);
    assert.equal(a.trabalho.pct, null);
    assert.equal(a.saude.pct, null);
    assert.equal(a.estudos.pct, null);
    // água, sono, acordar, comida + 3 extras (exercício e estudo não se aplicam no domingo)
    assert.equal(a.habitos.total, 7);
    assert.equal(app.run(`dayPct(dayAreas('2026-11-01'))`), 0);
  });

  test('estudo parcial conta proporcional por matéria', () => {
    open();
    app.run(`state.week.days['2026-10-26'].study = { aws: 1, ingles: 0 }`);
    assert.equal(app.json(`dayAreas('2026-10-26')`).estudos.pct, 0.25);
  });

  test('dia com tudo marcado fecha 100%', () => {
    open();
    app.run(`
      const d = '2026-10-26', day = state.week.days[d];
      day.onTime = true;
      fixedFor(d).forEach(f => { day.fixedDone[f.id] = true; });
      day.study = { aws: 2, ingles: 1 };
      state.habits.forEach(h => { day.habits[h.id] = h.type === 'water' ? bottlesGoal() : true; });`);
    assert.equal(app.run(`dayPct(dayAreas('2026-10-26'))`), 1);
  });

  test('água conta proporcional às garrafas', () => {
    open();
    app.run(`state.week.days['2026-10-26'].habits['h-agua'] = 3`); // meta: 6 garrafas de 1 L
    assert.equal(app.run(`habitScore(state.habits.find(h => h.id === 'h-agua'), state.week.days['2026-10-26'])`), 0.5);
  });
});

describe('goalMetric', () => {
  test('horas de AWS na semana somam só os dias e usam meta × dias de estudo', () => {
    open();
    app.run(`state.week.days['2026-10-26'].study.aws = 2; state.week.days['2026-10-27'].study.aws = 1.5;`);
    const m = app.json(`goalMetric(state.goals.find(g => g.metric === 'study:aws'))`);
    assert.deepEqual(m, { v: 3.5, t: 12, unit: 'h' });
  });

  test('chegar no horário conta só dias úteis', () => {
    open();
    app.run(`state.week.days['2026-10-26'].onTime = true; state.week.days['2026-10-31'].onTime = true;`);
    assert.deepEqual(app.json(`goalMetric({ metric: 'onTime' })`), { v: 1, t: 5, unit: 'dias' });
  });

  test('demandas: só "atingida" quando existe demanda e todas foram feitas', () => {
    open();
    assert.equal(app.json(`goalMetric({ metric: 'demands' })`).reached, false);
    app.run(`state.week.days['2026-10-26'].demands.push({ id: 'd1', text: 'x', done: true })`);
    assert.equal(app.json(`goalMetric({ metric: 'demands' })`).reached, true);
  });

  test('marcação manual da meta vence o cálculo automático', () => {
    open();
    app.run(`state.week.goalsDone['g-aws-horas'] = true`);
    assert.equal(app.json(`goalStatus().find(g => g.id === 'g-aws-horas').done`), true);
  });
});

describe('sequências', () => {
  test('dayStreak: hoje em aberto não quebra; dia abaixo do mínimo quebra', () => {
    open(); // hoje = 2026-10-28
    assert.deepEqual(app.json(`dayStreak({ '2026-10-26': .9, '2026-10-27': .85, '2026-10-28': .1 })`), { count: 2, through: '2026-10-27' });
    assert.equal(app.json(`dayStreak({ '2026-10-26': .9, '2026-10-27': .5, '2026-10-28': .1 })`).count, 0);
  });

  test('dayStreak: dia sem nada aplicável (null) é pulado; dia sem registro quebra', () => {
    open();
    assert.equal(app.json(`dayStreak({ '2026-10-25': .9, '2026-10-26': null, '2026-10-27': .9, '2026-10-28': .2 })`).count, 2);
    assert.equal(app.json(`dayStreak({ '2026-10-24': .9, '2026-10-27': .9, '2026-10-28': .2 })`).count, 1);
  });

  test('dayStreak: hoje concluído conta e vira o "through"', () => {
    open();
    assert.deepEqual(app.json(`dayStreak({ '2026-10-27': .9, '2026-10-28': .8 })`), { count: 2, through: '2026-10-28' });
  });

  test('bestStreak: maior sequência contínua, ignorando datas futuras', () => {
    open();
    const best = app.run(`bestStreak({
      '2026-10-20': .9, '2026-10-21': .9, '2026-10-22': .9, '2026-10-23': .1,
      '2026-10-24': .9, '2026-10-26': .9, '2026-10-29': .9, '2026-10-30': .9, '2026-10-31': .9, '2026-11-01': .9 }, '2026-10-28')`);
    assert.equal(best, 3);
  });

  test('streak de hábito: não aplicável é pulado, hoje desmarcado não quebra', () => {
    open();
    const n = app.run(`streak('h', {
      '2026-10-25': { h: true }, '2026-10-26': { h: true }, '2026-10-27': { h: null }, '2026-10-28': { h: false } })`);
    assert.equal(n, 2);
  });
});

describe('recompensa de jogo', () => {
  test('bloqueia abaixo do mínimo e escala até o máximo', () => {
    open(); // padrão: dailyMax 90, minPct 0.5
    assert.equal(app.run('gameUnlocked(0.49)'), 0);
    assert.equal(app.run('gameUnlocked(0.5)'), 45);
    assert.equal(app.run('gameUnlocked(1)'), 90);
    assert.equal(app.run('gameUnlocked(null)'), 0);
  });

  test('desligada não libera nada', () => {
    open();
    app.run('state.settings.gameReward.enabled = false');
    assert.equal(app.run('gameUnlocked(1)'), 0);
  });

  test('fmtMin formata minutos e horas', () => {
    open();
    assert.deepEqual(app.json(`[fmtMin(45), fmtMin(60), fmtMin(95), fmtMin(-5)]`), ['45 min', '1h', '1h35', '0 min']);
  });
});

describe('nova semana', () => {
  test('arquiva, começa na segunda seguinte e leva as pendências escolhidas', () => {
    open();
    app.run(`
      state.week.days['2026-10-27'].habits['h-sono'] = true;
      startNewWeek({ demands: [{ text: 'pendente' }], goals: [{ area: 'saude', text: 'meta levada' }] });`);
    assert.equal(app.run('state.week.start'), '2026-11-02');
    assert.equal(app.run('state.history.length'), 1);
    assert.equal(app.run(`state.history[0].days[1].habitDone['h-sono']`), true);
    const mon = app.json(`state.week.days['2026-11-02'].demands`);
    assert.equal(mon.length, 1);
    assert.equal(mon[0].text, 'pendente');
    assert.equal(mon[0].done, false);
    assert.equal(mon[0].carried, true);
    assert.equal(app.run(`state.goals.filter(g => g.once && g.text === 'meta levada').length`), 1);
    assert.equal(app.saved().week.start, '2026-11-02', 'precisa salvar no localStorage');
  });

  test('semanas puladas: começa na semana de hoje, não na seguinte da arquivada', () => {
    open({ date: '2026-11-20' });
    app.run(`state.week = buildWeek('2026-10-26'); startNewWeek({ demands: [], goals: [] });`);
    assert.equal(app.run('state.week.start'), '2026-11-16');
  });

  test('metas "once" valem só por uma semana', () => {
    open();
    app.run(`startNewWeek({ demands: [], goals: [{ area: 'saude', text: 'uma vez' }] });`);
    app.run(`startNewWeek({ demands: [], goals: [] });`);
    assert.equal(app.run(`state.goals.some(g => g.text === 'uma vez')`), false);
  });
});

const ED_SUB = ['metas', 'habitos', 'fixas', 'demandas', 'eventos', 'pref', 'widget', 'backup', 'perigo'].map(p => 'ajustes/' + p);
const ALL_VIEWS = ['dia', 'semana', 'graficos', 'historico', 'ajustes', ...ED_SUB];

describe('render e interação', () => {
  test('todas as abas renderizam sem erro', () => {
    open();
    for (const tab of ALL_VIEWS) {
      app.view(tab);
      assert.ok(app.document.getElementById('app').children.length > 0, `aba ${tab} vazia`);
    }
    assert.deepEqual(app.errors, []);
  });

  test('abas renderizam com histórico preenchido', () => {
    open();
    app.run(`startNewWeek({ demands: [], goals: [] }); startNewWeek({ demands: [], goals: [] }); render();`);
    for (const tab of ['graficos', 'historico']) app.view(tab);
    assert.equal(app.document.querySelectorAll('#app details.sec').length, 2);
    assert.deepEqual(app.errors, []);
  });

  test('tocar num hábito marca, salva e mostra como feito', () => {
    open();
    const sel = 'button.check[data-act="toggle-habit"][data-id="h-sono"]';
    app.click(sel);
    assert.equal(app.saved().week.days['2026-10-28'].habits['h-sono'], true);
    assert.equal(app.document.querySelector(sel).getAttribute('aria-pressed'), 'true');
  });

  test('dados salvos são recarregados ao abrir de novo', () => {
    open();
    app.click('button.check[data-act="toggle-habit"][data-id="h-sono"]');
    const stored = app.window.localStorage.getItem(STORAGE_KEY);
    app.close();
    open({ storage: { [STORAGE_KEY]: stored } });
    assert.equal(app.run(`state.week.days['2026-10-28'].habits['h-sono']`), true);
  });

  test('estado salvo inválido não derruba o app: começa do zero', () => {
    open({ storage: { [STORAGE_KEY]: '{"schema":1,"week":null}' } });
    assert.equal(app.run('state.week.start'), '2026-10-26');
    assert.deepEqual(app.errors, []);
  });
});

describe('CONFIG real do index.html (fumaça)', () => {
  test('abre na data de hoje e renderiza todas as abas sem erro', () => {
    open({ date: null, realConfig: true });
    assert.ok(app.run('CONFIG.configVersion') >= 1);
    for (const tab of ALL_VIEWS) app.view(tab);
    assert.ok(app.run('Object.keys(state.week.days).length') === 7);
    assert.deepEqual(app.errors, []);
  });

  test('ids do CONFIG são únicos em cada lista', () => {
    open({ date: null, realConfig: true });
    const lists = app.json(`[CONFIG.goals, CONFIG.habits, ...CONFIG.fixed, ...Object.values(CONFIG.demands), ...Object.values(CONFIG.events)]
      .map(l => l.map(i => i.id))`);
    for (const ids of lists) assert.equal(new Set(ids).size, ids.length, `id repetido em: ${ids.join(', ')}`);
  });
});
