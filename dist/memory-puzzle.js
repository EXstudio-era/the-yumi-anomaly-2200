(() => {
  'use strict';

  const shapes = [
    { name: 'Круг', unlit: '○', lit: '●' },
    { name: 'Квадрат', unlit: '□', lit: '■' },
    { name: 'Треугольник', unlit: '△', lit: '▲' },
  ];
  const cards = [
    { action: 'Погасить круг', short: 'Погасить круг', condition: [0, true], flip: 0 },
    { action: 'Переключить квадрат', short: 'Переключить квадрат', flip: 1 },
    { action: 'Обменять состояния круга и квадрата', short: 'Обменять круг и квадрат', condition: [0, false], swap: [0, 1] },
    { action: 'Переключить квадрат', short: 'Переключить квадрат', condition: [0, false], flip: 1 },
    { action: 'Переключить треугольник', short: 'Переключить треугольник', condition: [1, false], flip: 2 },
    { action: 'Обменять состояния круга и треугольника', short: 'Обменять круг и треугольник', condition: [1, true], swap: [0, 2] },
  ];
  const initial = [false, false, true];
  const get = id => document.getElementById(id);
  const deck = get('deck');
  const chain = get('chain');
  const figures = get('figures');
  const feedback = get('feedback');
  const check = get('check');
  const reset = get('reset');
  const sequence = [];
  const puzzleSections = ['puzzle-header', 'signals', 'board'];
  let runId = 0;
  let barrierBroken = false;

  function make(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function ruleText(card) {
    if (!card.condition) return 'При любом состоянии';
    const [shape, shouldBeLit] = card.condition;
    return `${shapes[shape].name} ${shouldBeLit ? 'горит' : 'погашен'}`;
  }

  function drawFigures(state) {
    figures.replaceChildren(...shapes.map((shape, index) => {
      const lit = state[index];
      const figure = make('span', '', lit ? 'figure is-lit' : 'figure');
      const symbol = make('span', lit ? shape.lit : shape.unlit, 'symbol');
      symbol.setAttribute('aria-hidden', 'true');
      const label = make('span', shape.name);
      label.setAttribute('aria-label', `${shape.name}: ${lit ? 'горит' : 'погашен'}`);
      figure.append(symbol, label);
      return figure;
    }));
  }

  const deckButtons = cards.map((card, index) => {
    const button = make('button', '', 'card');
    const copy = make('span');
    copy.append(make('strong', card.action), make('small', ruleText(card)));
    button.append(make('span', index + 1, 'card-number'), copy);
    button.addEventListener('click', () => {
      sequence.push(index);
      edit();
      const next = deckButtons.find(item => !item.disabled);
      if (next) next.focus({ preventScroll: true });
      else check.focus();
    });
    return button;
  });
  deck.append(...deckButtons);

  function drawChain() {
    const rows = sequence.map((cardIndex, position) => {
      const row = make('li', '', 'step');
      const name = make('span');
      name.append(
        make('strong', cardIndex + 1, 'order'),
        make('span', cards[cardIndex].short),
        make('small', ruleText(cards[cardIndex])),
      );
      const actions = make('div', '', 'step-actions');
      const controls = [
        ['↑', 'Поднять', position === 0, () => reorder(position, position - 1, 0)],
        ['↓', 'Опустить', position === sequence.length - 1, () => reorder(position, position + 1, 1)],
        ['×', 'Убрать', false, () => {
          sequence.splice(position, 1);
          edit();
          deckButtons[cardIndex].focus({ preventScroll: true });
        }],
      ];
      controls.forEach(([symbol, label, disabled, action]) => {
        const button = make('button', symbol);
        button.setAttribute('aria-label', `${label} карточку ${cardIndex + 1}`);
        button.disabled = disabled;
        button.addEventListener('click', action);
        actions.append(button);
      });
      row.append(name, actions);
      return row;
    });
    chain.replaceChildren(...rows);
    get('count').textContent = `${sequence.length}/6`;
  }

  function reorder(from, to, control) {
    [sequence[from], sequence[to]] = [sequence[to], sequence[from]];
    edit();
    const row = chain.children[to];
    const button = row.querySelectorAll('button')[control];
    (button.disabled ? row.querySelector('button:not(:disabled)') : button).focus({ preventScroll: true });
  }

  function edit() {
    runId++;
    deckButtons.forEach((button, index) => { button.disabled = sequence.includes(index); });
    check.disabled = sequence.length !== cards.length;
    reset.disabled = sequence.length === 0;
    drawFigures(initial);
    drawChain();
    feedback.textContent = sequence.length === cards.length
      ? 'Цепочка готова к проверке.'
      : 'Добавьте все шесть карточек.';
  }

  reset.addEventListener('click', () => {
    sequence.length = 0;
    edit();
    deckButtons[0].focus({ preventScroll: true });
  });

  check.addEventListener('click', async () => {
    const currentRun = ++runId;
    const state = [...initial];
    check.disabled = true;
    drawFigures(state);
    drawChain();
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let blocked = false;
    for (const [position, index] of sequence.entries()) {
      const card = cards[index];
      const row = chain.children[position];
      if (card.condition && state[card.condition[0]] !== card.condition[1]) {
        row.dataset.state = 'failed';
        feedback.textContent = `Шаг ${position + 1}, карточка ${index + 1}. Условие «${ruleText(card)}» не выполнено.`;
        blocked = true;
        break;
      }
      if (card.swap) {
        const [left, right] = card.swap;
        [state[left], state[right]] = [state[right], state[left]];
      } else {
        state[card.flip] = !state[card.flip];
      }
      row.dataset.state = 'done';
      drawFigures(state);
      feedback.textContent = `Шаг ${position + 1} из 6. Карточка ${index + 1} сработала.`;
      if (!reducedMotion) await new Promise(resolve => setTimeout(resolve, 420));
      if (runId !== currentRun) return;
    }
    check.disabled = false;
    if (blocked) return;
    if (state.every(Boolean)) {
      feedback.textContent = 'Все три фигуры горят.';
      showChoice(true);
    } else {
      const dark = shapes.filter((_, index) => !state[index]).map(shape => shape.name.toLowerCase());
      feedback.textContent = `Все команды сработали. Погашены: ${dark.join(', ')}.`;
    }
  });

  function setPuzzleVisible(visible) {
    for (const id of puzzleSections) get(id).hidden = !visible;
  }

  function showChoice(brokenBarrier) {
    runId++;
    barrierBroken = brokenBarrier;
    setPuzzleVisible(false);
    get('moment').textContent = brokenBarrier
      ? 'На миг шум гостиной стихает. Юми всё ещё знобит. Она видит комнату, но чувствует, как её тело уже двинулось вперёд.'
      : 'Юми всё ещё в гостиной. За окном идёт дождь, Джи рядом. Озноб не проходит.';
    get('last-choice').hidden = false;
    get('choice-title').focus();
  }

  function showEnding(triedToEscape) {
    const saved = barrierBroken && triedToEscape;
    get('last-choice').hidden = true;
    get('outcome-title').textContent = saved ? 'Юми спаслась' : 'Юми погибла';
    if (saved) {
      get('outcome-story').textContent = 'Юми продолжает ползти. Снег скрипит под ней и забивается под одежду. Ещё одно усилие, и она пересекает границу аномалии. Гостиная исчезает. Юми по-прежнему мёрзнет, но снова видит, где она.';
    } else if (triedToEscape) {
      get('outcome-story').textContent = 'Юми заставляет себя подняться и идёт к двери. За дверью снова гостиная. Джи на том же месте. За пределами Мирополиса тело Юми так и остаётся в снегу.';
    } else {
      get('outcome-story').textContent = 'Юми остаётся с Джи в знакомой гостиной. Дождь за окном постепенно стихает. За пределами Мирополиса её тело замирает в снегу. Юми так и не выходит из ловушки памяти.';
    }
    const outcome = get('outcome');
    outcome.dataset.ending = saved ? 'saved' : 'lost';
    outcome.hidden = false;
    get('outcome-title').focus();
  }

  get('leave').addEventListener('click', () => showChoice(false));
  get('crawl').addEventListener('click', () => showEnding(true));
  get('rest').addEventListener('click', () => showEnding(false));
  get('retry').addEventListener('click', () => {
    get('outcome').hidden = true;
    setPuzzleVisible(true);
    sequence.length = 0;
    edit();
    deckButtons[0].focus();
  });

  edit();
})();
