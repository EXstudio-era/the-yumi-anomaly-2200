(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const senseRounds = [
    {
      scene: 'Термостат показывает 23°. На столе остывает чай.',
      options: ['«Меня знобит всем телом».', '«Я всё ещё мёрзну после поездки».', '«Наверное, я простыла».'],
      answer: 0,
    },
    {
      scene: 'Юми пробует устроиться удобнее. Под ней что-то тихо хрустит.',
      options: ['«Обивка отсырела».', '«Подо мной сухой хруст».', '«Джи задела стол».'],
      answer: 1,
    },
    {
      scene: 'Спину тяжело прижимает к чему-то твёрдому. Юми смотрит на диван под собой.',
      options: ['«Диван просел до самого каркаса».', '«Я слишком долго сижу».', '«Мне жёстко под спиной».'],
      answer: 2,
    },
    {
      scene: 'За окном идёт дождь. На вдохе щиплет в носу.',
      options: ['«На вдохе щиплет в носу».', '«Джи, наверное, открыла окно».', '«В комнате слишком сухой воздух».'],
      answer: 0,
    },
  ];
  const breathCycles = [
    { inhale: 1850, exhale: 2400, thought: '«Хиггс, почему ты тогда промолчал?»' },
    { inhale: 2350, exhale: 2050, thought: '«Чай скоро совсем остынет».' },
    { inhale: 1450, exhale: 2600, thought: '«Джи бы заметила, если бы что-то случилось».' },
    { inhale: 2150, exhale: 2150, thought: '«Я же помню, как вернулась».' },
  ];
  const endings = {
    escape: 'В гостиной всё ещё идёт дождь. В снегу Юми упирается локтем в землю и ползёт, пока холод и белый свет не вытесняют комнату.',
    restAfter: 'Юми остаётся сидеть в гостиной. В снегу её тело на миг приходит в движение, потом снова замирает.',
    failedEscape: 'Юми встаёт с дивана и тянется к двери. В снегу она так и остаётся лежать.',
    rest: 'Юми закрывает глаза. За окном шумит дождь. В снегу её дыхание постепенно стихает.',
  };
  const stages = ['select-mode', 'sense', 'breath', 'last-choice', 'outcome'];
  let mode;
  let barrierBroken;
  let senseIndex;
  let breathTimer;
  let breathPhase;
  let breathCount;
  let breathMarked;

  function show(stage, title) {
    stages.forEach(id => { get(id).hidden = id !== stage; });
    get('puzzle-actions').hidden = stage !== 'sense' && stage !== 'breath';
    get(title).focus();
  }

  function clearBreath() {
    clearTimeout(breathTimer);
    breathPhase = 'ready';
    get('breathing').removeAttribute('data-phase');
    get('breath-ring').style.transitionDuration = '';
  }

  function showModes() {
    clearBreath();
    show('select-mode', 'lab-title');
  }

  function finish(completed) {
    clearBreath();
    barrierBroken = completed;
    get('moment').textContent = completed
      ? 'Юми всё ещё видит гостиную. На миг сквозь шум дождя пробивается скрип снега. Тело само подаётся вперёд.'
      : 'Чашка на столе. За окном дождь. Юми по-прежнему бьёт озноб.';
    show('last-choice', 'choice-title');
  }

  function showEnding(tryToEscape) {
    const saved = barrierBroken && tryToEscape;
    const story = barrierBroken
      ? (tryToEscape ? endings.escape : endings.restAfter)
      : (tryToEscape ? endings.failedEscape : endings.rest);
    get('outcome').dataset.ending = saved ? 'saved' : 'lost';
    get('outcome-title').textContent = saved ? 'Юми выбралась' : 'Ловушка удержала Юми';
    get('outcome-story').textContent = story;
    show('outcome', 'outcome-title');
  }

  function drawSense() {
    const round = senseRounds[senseIndex];
    get('sense-count').textContent = `Сигнал ${senseIndex + 1} из ${senseRounds.length}`;
    get('sense-scene').textContent = round.scene;
    const buttons = round.options.map((label, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        if (index !== round.answer) {
          get('sense-feedback').textContent = 'Это догадка о причине. Прислушайся к самому ощущению.';
          return;
        }
        senseIndex += 1;
        if (senseIndex === senseRounds.length) {
          finish(true);
          return;
        }
        drawSense();
        get('sense-feedback').textContent = 'Юми уловила сигнал.';
        get('sense-scene').focus();
      });
      return button;
    });
    get('sense-options').replaceChildren(...buttons);
  }

  function setBreathPhase(phase, duration) {
    breathPhase = phase;
    get('breath-ring').style.transitionDuration = `${duration}ms`;
    get('breathing').dataset.phase = phase;
    get('breath-phase').textContent = phase === 'in' ? 'Вдох' : 'Выдох';
  }

  function playBreathCycle(number) {
    const cycle = breathCycles[number % breathCycles.length];
    breathMarked = false;
    get('breath-thought').textContent = cycle.thought;
    setBreathPhase('in', cycle.inhale);
    breathTimer = setTimeout(() => {
      setBreathPhase('out', cycle.exhale);
      breathTimer = setTimeout(() => playBreathCycle(number + 1), cycle.exhale);
    }, cycle.inhale);
  }

  function markBreath() {
    if (breathPhase === 'ready') {
      get('breath-tap').textContent = 'Отметить выдох';
      playBreathCycle(0);
      return;
    }
    const feedback = get('breath-feedback');
    if (breathPhase === 'in') {
      feedback.textContent = 'Это вдох. Дождись, пока круг начнёт сжиматься.';
      return;
    }
    if (breathMarked) {
      feedback.textContent = 'Этот выдох уже отмечен. Дождись следующего.';
      return;
    }
    breathMarked = true;
    breathCount += 1;
    get('breath-count').textContent = `${breathCount} из 4`;
    if (breathCount === 4) {
      finish(true);
      return;
    }
    feedback.textContent = `Выдох отмечен. ${breathCount} из 4.`;
  }

  function start(nextMode) {
    clearBreath();
    mode = nextMode;
    if (mode === 'sense') {
      senseIndex = 0;
      get('sense-feedback').textContent = '';
      drawSense();
    } else {
      breathCount = 0;
      get('breath-count').textContent = '0 из 4';
      get('breath-phase').textContent = 'Дыхание Юми';
      get('breath-thought').textContent = '';
      get('breath-feedback').textContent = '';
      get('breath-tap').textContent = 'Начать';
    }
    show(mode, `${mode}-title`);
  }

  get('sense-mode').addEventListener('click', () => start('sense'));
  get('breath-mode').addEventListener('click', () => start('breath'));
  get('breath-tap').addEventListener('click', markBreath);
  get('change-mode').addEventListener('click', showModes);
  get('skip').addEventListener('click', () => finish(false));
  get('crawl').addEventListener('click', () => showEnding(true));
  get('rest').addEventListener('click', () => showEnding(false));
  get('retry').addEventListener('click', () => start(mode));
  get('return-to-modes').addEventListener('click', showModes);
})();
