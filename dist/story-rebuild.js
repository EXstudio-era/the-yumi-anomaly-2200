(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const screen = get('story-screen');
  const visual = get('story-visual');
  const video = get('story-video');
  const panel = get('story-panel');
  const content = get('story-content');
  const title = get('story-title');
  const copy = get('story-copy');
  const actions = get('story-actions');
  const feedback = get('story-feedback');
  const mediaControls = get('media-controls');
  const playVideo = get('play-video');
  const skipCut = get('skip-cut');
  const back = get('story-back');
  const mediaError = get('media-error');
  const sound = get('story-sound');
  const titleSound = get('title-sound');
  const assets = 'assets/story-rebuild/';
  const music = new Audio('assets/intro-ambient.mp3');
  const roomAudio = new Audio(assets + 'shots/room-ambience.m4a');
  roomAudio.loop = true;
  roomAudio.preload = 'none';
  const sharedLoops = new Set(['room', 'office', 'map', 'higgs', 'road']);
  music.loop = true;
  music.volume = 0.4;
  let scene;
  let activeLoop;
  let hls;
  let mediaRevision = 0;
  let muted = false;
  let roomSound = false;
  const selectedBranches = new Map();
  let cardProgress = [];
  let triedToMove = false;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(label, run, kind = '') {
    const node = element('button', label, kind);
    node.type = 'button';
    node.addEventListener('click', run);
    return node;
  }

  function syncSound() {
    sound.setAttribute('aria-pressed', String(!muted));
    sound.setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук');
    const useVideoAudio = activeLoop === 'room';
    video.muted = muted || (video.loop && !useVideoAudio) || !!storyScenes[scene]?.silent;
    roomAudio.muted = muted;
    if (!roomSound || useVideoAudio) roomAudio.pause();
    else if (!muted && roomAudio.paused) roomAudio.play().catch(() => {});
  }

  function mediaControlState() {
    mediaControls.hidden = [playVideo, skipCut, mediaError].every(node => node.hidden);
  }

  function readyToPlay(revision) {
    if (revision !== mediaRevision) return;
    video.play().then(() => {
      if (revision !== mediaRevision) return;
      playVideo.hidden = true;
      mediaControlState();
    }).catch(() => {
      if (revision !== mediaRevision) return;
      playVideo.hidden = false;
      mediaControlState();
    });
  }

  function mediaFailed(revision) {
    if (revision !== mediaRevision || !storyScenes[scene]?.cut) return;
    playVideo.hidden = true;
    mediaError.hidden = false;
    mediaControlState();
  }

  function clearMedia() {
    mediaRevision += 1;
    activeLoop = null;
    hls?.destroy();
    hls = null;
    video.onended = null;
    video.onerror = null;
    video.pause();
    video.removeAttribute('src');
    video.removeAttribute('poster');
    visual.style.removeProperty('background-image');
    video.load();
    for (const node of [playVideo, skipCut, mediaError]) node.hidden = true;
    mediaControlState();
  }

  function loadLoop(name) {
    if (activeLoop === name) return;
    clearMedia();
    activeLoop = name;
    video.hidden = false;
    video.loop = true;
    const base = assets + (sharedLoops.has(name) ? '' : 'shots/') + name;
    if (name !== 'room') {
      video.poster = base + '.webp';
      visual.style.backgroundImage = `url("${video.poster}")`;
    }
    video.src = base + '.mp4';
    video.muted = true;
    const revision = mediaRevision;
    video.onerror = () => { if (revision === mediaRevision) video.hidden = true; };
    video.play().catch(() => {
      if (revision === mediaRevision && video.paused) video.hidden = true;
    });
  }

  function showCut(cut) {
    roomSound = false;
    clearMedia();
    screen.dataset.mode = 'cut';
    panel.hidden = true;
    video.hidden = false;
    skipCut.hidden = false;
    mediaControlState();
    video.loop = false;
    syncSound();
    const revision = mediaRevision;
    video.onended = () => { if (revision === mediaRevision) go(cut.next); };
    video.onerror = () => mediaFailed(revision);
    if (cut.cut.endsWith('.m3u8') && !video.canPlayType('application/vnd.apple.mpegurl')) {
      if (!window.Hls?.isSupported()) {
        mediaFailed(revision);
        return;
      }
      hls = new window.Hls();
      hls.on(window.Hls.Events.MEDIA_ATTACHED, () => hls.loadSource(assets + cut.cut));
      hls.on(window.Hls.Events.MANIFEST_PARSED, () => readyToPlay(revision));
      hls.on(window.Hls.Events.ERROR, (_event, error) => {
        if (error.fatal) mediaFailed(revision);
      });
      hls.attachMedia(video);
      return;
    }
    video.src = assets + cut.cut;
    readyToPlay(revision);
  }

  function showPanel(name, heading, view = 'scene', inLivingRoom = false, location = name) {
    roomSound = inLivingRoom;
    screen.dataset.mode = view;
    panel.dataset.dialogueBackdrop = location || 'room';
    panel.hidden = false;
    title.textContent = heading;
    copy.replaceChildren();
    actions.replaceChildren();
    feedback.hidden = true;
    if (name) loadLoop(name);
    else clearMedia();
    syncSound();
    content.scrollTop = 0;
    title.focus({ preventScroll: true });
  }

  function lines(items) {
    copy.append(...items.map(([speaker, text]) => {
      const row = element('p', '', 'story-line');
      if (speaker) row.append(element('b', speaker), ' · ');
      row.append(text);
      return row;
    }));
  }

  const history = [];
  let renderCurrent;

  function navigate(run) {
    const restore = renderCurrent;
    const state = {
      scene, triedToMove,
      branches: new Map(selectedBranches),
      cards: cardProgress.map(card => ({ ...card })),
    };
    run();
    if (renderCurrent !== restore) history.push({ restore, state });
  }

  function goBack() {
    const previous = history.pop();
    if (!previous) {
      roomSound = false;
      clearMedia();
      syncSound();
      screen.hidden = true;
      get('title-screen').hidden = false;
      get('start-game').focus();
      return;
    }
    const { state, restore } = previous;
    ({ scene, triedToMove } = state);
    selectedBranches.clear();
    for (const [act, branch] of state.branches) selectedBranches.set(act, branch);
    cardProgress = state.cards;
    restore();
  }

  function renderChoices(options, emphasize = options.length === 1) {
    actions.replaceChildren(...options.map(({ label, next, run, kind }, index) =>
      button(label, () => navigate(run ?? (() => go(next))), kind ?? (emphasize && index === 0 ? 'primary' : ''))));
  }

  function showCards(focusNext = false) {
    renderCurrent = () => showCards();
    showPanel('room-mid', 'Разобрать день', 'cards', true);
    const rowIndex = cardProgress.findIndex(item => !item.answered);
    const active = cardProgress[rowIndex];
    const questionGroup = storyCards[rowIndex];
    const grid = element('div', '', 'story-grid');
    let firstActiveCard;
    storyCards.forEach((group, index) => {
      const state = cardProgress[index];
      const row = element('fieldset', '', 'story-card-row');
      row.append(element('legend', state.answered ? '✓ ' + group.title : group.title));
      group.cards.forEach(([frame, label], cardIndex) => {
        const card = button('', () => navigate(() => {
          active.card = cardIndex;
          showCards();
          actions.querySelector('button')?.focus({ preventScroll: true });
          get('story-question')?.scrollIntoView({ block: 'nearest' });
        }), 'story-card');
        const image = element('img');
        image.src = assets + frame + '.webp';
        image.alt = '';
        card.append(image, element('span', label));
        card.setAttribute('aria-pressed', String(state.card === cardIndex));
        card.disabled = index !== rowIndex;
        if (index === rowIndex && !firstActiveCard) firstActiveCard = card;
        row.append(card);
      });
      grid.append(row);
    });
    copy.append(grid);
    const skip = { label: 'Пропустить разбор', next: '5.4Б', kind: 'quiet' };
    if (active.card === null) {
      copy.append(element('p', 'Выбери один кадр в открытом ряду. Оба кадра ведут к вопросу.'));
      renderChoices([skip]);
      if (focusNext) firstActiveCard?.focus();
      return;
    }
    const question = element('p', questionGroup.question);
    question.id = 'story-question';
    copy.append(question);
    renderChoices([...questionGroup.answers.map((label, index) => ({
      label, run: () => {
        if (index !== questionGroup.correct) {
          feedback.textContent = questionGroup.hint;
          feedback.hidden = false;
          feedback.scrollIntoView({ block: 'nearest' });
          return;
        }
        active.answered = true;
        if (cardProgress.every(state => state.answered)) {
          go('5.3');
        } else showCards(true);
      },
    })), skip], false);
  }

  function result(won) {
    showPanel(null, won ? 'Вы выиграли' : 'Вы проиграли', 'result');
    copy.append(element('p', won
      ? 'Юми выбралась из ловушки памяти.'
      : triedToMove ? 'Юми попыталась встать в гостиной. В снегу её тело осталось лежать.'
        : 'Юми осталась в ловушке памяти.'));
    actions.replaceChildren(button('Начать заново', start, 'primary'));
  }

  function go(name) {
    scene = name;
    renderCurrent = () => go(name);
    if (name === 'won' || name === 'lost') return result(name === 'won');
    if (name === 'cards') return showCards();
    if (name === '5.6') triedToMove = true;

    const step = storyScenes[name];
    if (step.cut) return showCut(step);
    showPanel(step.loop, step.title, 'scene', step.location === 'room', step.location);
    if (step.branch) selectedBranches.set(Number(step.branch[0]), step.branch);
    const reply = branchReplies[selectedBranches.get(step.convergence)];
    if (reply) lines(reply);
    lines(step.lines);
    renderChoices(step.options);
  }

  function start() {
    music.pause();
    get('title-screen').hidden = true;
    screen.hidden = false;
    selectedBranches.clear();
    triedToMove = false;
    cardProgress = storyCards.map(() => ({ card: null, answered: false }));
    history.length = 0;
    go('1.1');
  }

  get('start-game').addEventListener('click', start);
  playVideo.addEventListener('click', () => readyToPlay(mediaRevision));
  skipCut.addEventListener('click', () => {
    const cut = storyScenes[scene];
    if (cut?.cut && screen.dataset.mode === 'cut') go(cut.next);
  });
  back.addEventListener('click', goBack);
  sound.addEventListener('click', () => {
    muted = !muted;
    syncSound();
    if (activeLoop && video.paused) {
      const revision = mediaRevision;
      video.hidden = false;
      video.play().catch(() => {
        if (revision === mediaRevision && video.paused) video.hidden = true;
      });
    }
  });
  titleSound.addEventListener('click', async () => {
    if (music.paused) {
      try { await music.play(); } catch { return; }
    } else music.pause();
    titleSound.setAttribute('aria-pressed', String(!music.paused));
    titleSound.setAttribute('aria-label', music.paused ? 'Включить музыку' : 'Выключить музыку');
  });

  document.querySelectorAll('.card-snow[data-flakes]').forEach(snow => {
    for (let index = 0; index < Number(snow.dataset.flakes); index += 1) {
      const flake = element('i', '', 'snowflake');
      const variables = {
        x: `${Math.random() * 100}%`,
        size: `${1.7 + Math.random() * 2.4}px`,
        duration: `${10 + Math.random() * 15}s`,
        delay: `-${Math.random() * 23}s`,
        opacity: `${0.23 + Math.random() * 0.35}`,
        drift: `${32 + Math.random() * 50}px`,
        sway: `${15 + Math.random() * 30}px`,
        'orbit-x': '2px',
        'orbit-y': '3px',
        'orbit-duration': '4s',
      };
      Object.entries(variables).forEach(([key, value]) => flake.style.setProperty(`--${key}`, value));
      flake.append(element('i', '', 'snow-grain'));
      snow.append(flake);
    }
  });
})();
