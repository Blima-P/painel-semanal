// CONFIG congelado para os testes (cópia do index.html em 26/10/2026).
// Os testes usam este arquivo para não quebrar quando o CONFIG real muda toda segunda.
const CONFIG = {
  configVersion: 3,
  weekStart: '2026-10-26', // segunda-feira da semana atual

  // Lista curta do que mudou nesta versão (aparece uma vez no app)
  changelog: ['🎯 Contagem regressiva da prova AWS na tela Hoje. Ajuste a data em Ajustes → Preferências quando marcar o exame.'],

  settings: {
    workStartTime: '08:00',     // horário de chegada no trabalho
    wakeTarget: '05:00',        // horário-alvo para acordar
    waterGoalLiters: 6,         // meta diária de água (L)
    bottleLiters: 1,            // tamanho da garrafa do contador (L)
    studyStep: 0.5,             // passo do contador de estudo (h)
    studySplit: [               // divisão das horas diárias de estudo
      { id: 'aws',    label: 'AWS Cloud Practitioner', hours: 2 },
      { id: 'ingles', label: 'Inglês',                 hours: 1 }
    ],
    workDays:  [0, 1, 2, 3, 4], // dias úteis (seg–sex)
    studyDays: [0, 1, 2, 3, 4, 5], // dias com meta de estudo (seg–sáb)
    restDays:  [6],             // descanso total (domingo)
    streakMinPct: 0.8,          // % mínimo do dia para contar na sequência (widget)

    // 🎮 Recompensa de jogo: vira o jogo em prêmio por cumprir o dia (não conta nas rodinhas).
    //   enabled: liga/desliga o card.  dailyMax: minutos liberados num dia 100%.
    //   minPct: % mínimo do dia para começar a liberar jogo.
    gameReward: { enabled: true, dailyMax: 90, minPct: 0.5 },

    // 🎯 Contagem regressiva de uma prova/meta. Ajuste quando marcar o exame
    //   (deixe examDate como '' para esconder o contador).
    examLabel: 'AWS Cloud Practitioner (CLF-C02)',
    examDate: '2026-11-30'
  },

  // Metas semanais. "metric" = progresso calculado automaticamente.
  goals: [
    { id: 'g-trab-horario',  area: 'trabalho', text: 'Chegar no horário todos os dias úteis', metric: 'onTime' },
    { id: 'g-trab-demandas', area: 'trabalho', text: 'Entregar o máximo de demandas por dia', metric: 'demands' },
    { id: 'g-saude-treino',  area: 'saude',    text: 'Treinar e correr todos os dias (seg a sáb)', metric: 'training' },
    { id: 'g-saude-descanso',area: 'saude',    text: 'Domingo de descanso total (sem treino)' },
    { id: 'g-aws-horas',     area: 'estudos',  text: 'AWS: 12 h de estudo na semana', metric: 'study:aws' },
    { id: 'g-aws-d3',        area: 'estudos',  text: 'AWS: revisar Domínio 3 – Tecnologia e Serviços (EC2, S3, RDS, Lambda, VPC)' },
    { id: 'g-aws-d4',        area: 'estudos',  text: 'AWS: estudar Domínio 4 – Cobrança, Preços e Suporte (Pricing Calculator, Organizations, planos de suporte)' },
    { id: 'g-aws-simulados', area: 'estudos',  text: 'AWS: fazer 2 simulados completos (meta ≥ 75%) e revisar os erros' },
    { id: 'g-ing-horas',     area: 'estudos',  text: 'Inglês: 6 h de estudo na semana', metric: 'study:ingles' },
    { id: 'g-ing-listening', area: 'estudos',  text: 'Inglês: 3 sessões de listening sem legenda em português' },
    { id: 'g-ing-vocab',     area: 'estudos',  text: 'Inglês: 30 palavras/expressões de TI e cloud (flashcards)' },
    { id: 'g-ing-pratica',   area: 'estudos',  text: 'Inglês: 1 conversa ou texto curto + ler a documentação da AWS em inglês' }
  ],

  // Atividades fixas por dia da semana (0=Seg ... 6=Dom)
  fixed: [
    [{ id: 'fx-muay', text: 'Muay thai', icon: '🥊' }, { id: 'fx-academia', text: 'Academia', icon: '🏋️' }],
    [{ id: 'fx-correr', text: 'Correr', icon: '🏃' }, { id: 'fx-academia', text: 'Academia', icon: '🏋️' }],
    [{ id: 'fx-muay', text: 'Muay thai', icon: '🥊' }, { id: 'fx-academia', text: 'Academia', icon: '🏋️' }],
    [{ id: 'fx-correr', text: 'Correr', icon: '🏃' }, { id: 'fx-academia', text: 'Academia', icon: '🏋️' }],
    [{ id: 'fx-muay', text: 'Muay thai', icon: '🥊' }, { id: 'fx-academia', text: 'Academia', icon: '🏋️' }],
    [{ id: 'fx-academia', text: 'Academia', icon: '🏋️' }, { id: 'fx-correr', text: 'Correr', icon: '🏃' }],
    [] // Domingo: descanso total
  ],

  // Treinos diferentes do padrão em datas específicas. Ex.:
  // '2026-10-28': [{ id: 'fx-correr', text: 'Correr', icon: '🏃' }]
  fixedOverrides: {},

  // Demandas de trabalho por dia. Ex.:
  // '2026-10-26': [{ id: 'd-2610-1', text: 'Enviar relatório X' }]
  demands: {},

  // Compromissos, provas e prazos por dia. Ex.:
  // '2026-10-30': [{ id: 'e-3010-1', text: '19h – simulado AWS' }]
  events: {},

  // Hábitos diários. type: check | water | study | wake
  // when: all (todo dia) | training (dias de treino) | study (dias de estudo)
  habits: [
    { id: 'h-agua',       icon: '💧', label: 'Beber 6 L de água',       type: 'water', when: 'all',      enabled: true },
    { id: 'h-sono',       icon: '😴', label: 'Dormir 7 a 8 horas',      type: 'check', when: 'all',      enabled: true },
    { id: 'h-exercicio',  icon: '🏃', label: 'Exercício físico',        type: 'check', when: 'training', enabled: true },
    { id: 'h-estudo',     icon: '📚', label: 'Estudar pelo menos 3 h',  type: 'study', when: 'study',    enabled: true },
    { id: 'h-acordar',    icon: '⏰', label: 'Acordar cedo',            type: 'wake',  when: 'all',      enabled: true },
    { id: 'h-comida',     icon: '🥗', label: 'Comer saudável',          type: 'check', when: 'all',      enabled: true },
    // Extras sugeridos (ative/desative em Ajustes → Hábitos)
    { id: 'h-planejar',   icon: '📝', label: 'Planejar o dia (5 min)',          type: 'check', when: 'all', enabled: true, extra: true },
    { id: 'h-leitura',    icon: '📖', label: 'Ler 20 minutos',                  type: 'check', when: 'all', enabled: true, extra: true },
    { id: 'h-sem-celular',icon: '📵', label: 'Sem celular 1 h antes de dormir', type: 'check', when: 'all', enabled: true, extra: true }
  ]
};
