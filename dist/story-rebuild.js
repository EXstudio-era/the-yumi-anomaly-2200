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
  const returnDialog = get('return-dialog');
  const returnList = get('return-list');
  const actOneScenes = new Set(Object.keys(storyScenes).filter(name => storyScenes[name].act === 1));
  const resolveScene = name => storySceneAliases[name] || jiDialogue.aliases[name] || name;
  const decisionNames = {
    '1.2': 'Что проверить первым?',
    '2.1': 'Узнать взгляд Джи со стороны или рассказать о своих чувствах?',
    '1РН1': 'Поговорить с Авророй или разобраться в себе?',
    '1РН11': 'Изучить комнату или вспомнить возвращение домой?',
    '1РН12': 'Что-то сделать или вспомнить порядок действий?',
    '1РН2': 'Прислушаться к комнате или проследить тревогу?',
    '1РН21': 'Исследовать тишину или вспомнить домашние дела?',
    '1РН22': 'Проверить звуки дома или вспомнить дорогу?',
    '1Р1': 'Попросить осмотр или поговорить с Джи?',
    '1Р2': 'Принять горячий душ или сделать ещё чашку чая?',
    '1Р2А': 'Вернуться к Джи или принять душ снова?',
    '1Р3': 'Объяснить всё автопилотом или проверить свои ощущения?',
    '1Р4': 'Объяснить тишину или разобраться, почему она пугает?',
    '1Р5': 'Объяснить провал усталостью или проверить память?',
  };
  const continueGame = get('continue-game');
  const startGame = get('start-game');
  const saveKey = 'yumi-2200:review-2';
  const mediaError = get('media-error');
  const sound = get('story-sound');
  const titleSound = get('title-sound');
  const assets = 'assets/story-rebuild/';
  const music = new Audio('assets/title-seamless.mp3');
  const backgroundMusic = get('story-music');
  const roomPurr = get('room-purr');
  const backgroundLevel = 0.35;
  backgroundMusic.volume = backgroundLevel;
  const roomPurrLevel = 0.8;
  roomPurr.volume = roomPurrLevel;
  const sharedLoops = new Set(['room', 'office', 'map', 'higgs', 'road']);
  music.loop = true;
  const titleScreen = get('title-screen');
  const musicLevel = 0.4;
  music.volume = musicLevel;
  let titleMusicEnabled = false;
  let returningToMenu = false;
  let scene;
  let dialogueTurn = 0;
  let jiProgress = { from: null, visits: {} };
  let activeLoop;
  let hls;
  let mediaRevision = 0;
  let muted = false;
  const selectedBranches = new Map();
  let cardProgress = [];
  let triedToMove = false;
  const dialoguePortraits = {
    yumi: { image: 'assets/yumi-ji-dialogue-portrait.jpg', layout: 'speaker-yumi' },
    ji: { image: 'assets/ji-dialogue-portrait.jpg', layout: 'speaker-ji' },
  };
  const loadedPortraits = new Map();

  function preloadDialoguePortraits() {
    for (const portrait of Object.values(dialoguePortraits)) {
      if (loadedPortraits.has(portrait.image)) continue;
      const image = new Image();
      image.src = portrait.image;
      loadedPortraits.set(portrait.image, image);
    }
  }

  function dialogueTurns(step, branches = selectedBranches, progress = jiProgress, name = scene) {
    if (step.jiFragment) {
      return jiDialogue.lines(step, name, progress).map(([speaker, text]) => ({
        speaker,
        portrait: speaker.startsWith('Джи') || speaker === 'Авторский текст, взгляд Джи' ? 'ji' : 'yumi',
        lines: [[speaker.startsWith('Авторский текст') ? '' : speaker, text]],
      }));
    }
    const reply = branchReplies[branches.get(step.convergence)] || [];
    const turns = [];
    for (const [speaker, text] of [...reply, ...step.lines]) {
      const previous = turns.at(-1);
      if (previous && (!speaker || speaker === previous.speaker)) previous.lines.push(['', text]);
      else turns.push({ speaker: speaker || 'Мысли Юми', lines: [[speaker, text]] });
    }
    return turns;
  }

  function isForkFrame(frame) {
    const step = storyScenes[frame.scene];
    if (!step || !(step.options?.length > 1)) return false;
    if (!step.speakerFrames || frame.turn === undefined) return true;
    const lastTurn = dialogueTurns(step, new Map(frame.branches), frame.ji || { from: null, visits: {} }, frame.scene).length - 1;
    return frame.turn >= lastTurn;
  }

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
    // Loop videos contain the old score; the room now uses the common game theme.
    video.muted = muted || video.loop || !!storyScenes[scene]?.silent;
    const useBackgroundMusic = !screen.hidden && !returningToMenu
      && ['scene', 'cards', 'result'].includes(screen.dataset.mode);
    backgroundMusic.muted = muted;
    if (useBackgroundMusic && !muted) {
      if (backgroundMusic.paused) backgroundMusic.play().catch(() => {});
    } else backgroundMusic.pause();
    syncRoomPurr();
  }

  function syncRoomPurr() {
    roomPurr.muted = muted;
    const inRoom = activeLoop === 'room' && !screen.hidden && !returningToMenu
      && screen.dataset.mode === 'scene';
    if (!inRoom || muted || video.paused) {
      roomPurr.pause();
      return;
    }
    // Follow the picture when it loops, seeks or resumes; choices keep both running.
    if (roomPurr.readyState > 0 && Number.isFinite(roomPurr.duration) && roomPurr.duration > 0) {
      const target = video.currentTime % roomPurr.duration;
      if (Math.abs(roomPurr.currentTime - target) > 0.18) roomPurr.currentTime = target;
    }
    roomPurr.playbackRate = video.playbackRate;
    if (roomPurr.paused) roomPurr.play().catch(() => {});
  }

  for (const event of ['playing', 'seeked', 'ratechange', 'timeupdate']) {
    video.addEventListener(event, syncRoomPurr);
  }
  video.addEventListener('pause', () => roomPurr.pause());
  roomPurr.addEventListener('loadedmetadata', syncRoomPurr);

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
    if (revision !== mediaRevision) return;
    playVideo.hidden = false;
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
    roomPurr.pause();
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
    video.onerror = () => mediaFailed(revision);
    video.play().catch(() => {
      if (revision === mediaRevision && video.paused) {
        playVideo.hidden = false;
        mediaControlState();
      }
    });
  }

  function showCut(cut) {
    clearMedia();
    screen.dataset.mode = 'cut';
    panel.hidden = true;
    video.hidden = false;
    skipCut.hidden = false;
    mediaControlState();
    video.loop = false;
    syncSound();
    const revision = mediaRevision;
    video.onended = () => { if (revision === mediaRevision) advanceCut(cut); };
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

  function showPanel(name, heading, view = 'scene', location = name) {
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
    updateReturnControls();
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

  const knownScene = name => Object.hasOwn(storyScenes, resolveScene(name)) || ['cards', 'won', 'lost'].includes(name);
  const validFrame = frame => frame && knownScene(frame.scene)
    && (frame.turn === undefined || (Number.isInteger(frame.turn) && frame.turn >= 0))
    && typeof frame.triedToMove === 'boolean'
    && (frame.ji === undefined || (frame.ji && typeof frame.ji.visits === 'object'
      && frame.ji.visits !== null && !Array.isArray(frame.ji.visits)
      && (frame.ji.from === null || knownScene(frame.ji.from))
      && Object.entries(frame.ji.visits).every(([id, count]) =>
        Object.hasOwn(jiDialogue.scenes, id) && Number.isSafeInteger(count) && count >= 0)))
    && Array.isArray(frame.branches) && frame.branches.every(entry =>
      Array.isArray(entry) && entry.length === 2 && Number(entry[1]?.[0]) === entry[0]
      && Object.hasOwn(branchReplies, entry[1]))
    && Array.isArray(frame.cards) && frame.cards.length === storyCards.length && frame.cards.every((card, i) =>
      card && typeof card.answered === 'boolean'
      && (card.card === null || (Number.isInteger(card.card) && card.card >= 0 && card.card < storyCards[i].cards.length)))
    && (frame.scene !== 'cards' || frame.cards.some(card => !card.answered));

  function readProgress() {
    try {
      const data = JSON.parse(localStorage.getItem(saveKey));
      const migrate = frame => frame && storySceneAliases[frame.scene]
        ? { ...frame, scene: storySceneAliases[frame.scene], turn: 0,
          branches: Array.isArray(frame.branches) ? frame.branches.filter(([, id]) => !storySceneAliases[id]) : frame.branches }
        : frame;
      if (data) {
        data.frame = migrate(data.frame);
        if (Array.isArray(data.history)) {
          const frames = data.history.map(migrate);
          data.history = frames.filter((frame, i) => {
            const next = frames[i + 1] || data.frame;
            return !(['1Р2А', '1РН12'].includes(frame?.scene) && frame.scene === next?.scene);
          });
        }
      }
      if (validFrame(data?.frame) && Array.isArray(data.history) && data.history.every(validFrame)) return data;
    } catch {
      // Storage can be disabled or unavailable.
    }
    return null;
  }

  let saved = readProgress();

  function snapshot() {
    return {
      scene, turn: dialogueTurn, triedToMove,
      ji: { from: jiProgress.from, visits: { ...jiProgress.visits } },
      branches: [...selectedBranches],
      cards: cardProgress.map(card => ({ ...card })),
    };
  }

  function refreshMenu() {
    continueGame.hidden = !saved;
    startGame.querySelector('span').textContent = saved ? 'Новая игра' : 'Start Game';
    startGame.lang = saved ? 'ru' : 'en';
  }

  function saveProgress() {
    updateReturnControls();
    saved = { frame: snapshot(), history: [...history], muted };
    try { localStorage.setItem(saveKey, JSON.stringify(saved)); }
    catch { /* A session can still be resumed without storage. */ }
  }

  function restore(frame) {
    triedToMove = frame.triedToMove;
    selectedBranches.clear();
    for (const [act, branch] of frame.branches) selectedBranches.set(act, branch);
    cardProgress = frame.cards.map(card => ({ ...card }));
    jiProgress = frame.ji ? { from: frame.ji.from, visits: { ...frame.ji.visits } } : { from: null, visits: {} };
    const target = resolveScene(frame.scene);
    go(target, target === frame.scene ? (frame.turn ?? 0) : 0);
  }

  function travel(next) {
    const target = resolveScene(next);
    if (storyScenes[target]?.jiFragment) {
      jiProgress = {
        from: scene || null,
        visits: { ...jiProgress.visits, [target]: (jiProgress.visits[target] || 0) + 1 },
      };
    }
    go(target);
  }

  function navigate(run) {
    const previous = snapshot();
    const render = renderCurrent;
    run();
    if (renderCurrent !== render) {
      // Repeating the same shower must not add another identical back step.
      if (!(previous.scene === '1Р2А' && scene === '1Р2А')) history.push(previous);
      saveProgress();
    }
  }

  function advanceCut(cut) {
    travel(cut.next);
    saveProgress();
  }

  async function showMenu() {
    if (returningToMenu || screen.hidden) return;
    returningToMenu = true;
    saveProgress();
    const transition = typeof titleScreen.animate === 'function'
      && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = 360;
    if (transition) titleScreen.classList.add('menu-transition');
    titleScreen.hidden = false;
    titleScreen.inert = true;
    screen.inert = true;
    refreshMenu();

    if (titleMusicEnabled) {
      music.volume = transition ? 0 : musicLevel;
      music.play().catch(() => {
        titleMusicEnabled = false;
        updateTitleSound();
      });
    }

    if (transition) {
      const fade = titleScreen.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: 'ease-out' });
      const initialVolume = video.volume;
      const initialBackgroundVolume = backgroundMusic.volume;
      const initialPurrVolume = roomPurr.volume;
      let fading = true;
      const start = performance.now();
      function mix(time) {
        if (!fading) return;
        const progress = Math.min(1, Math.max(0, (time - start) / duration));
        video.volume = initialVolume * (1 - progress);
        backgroundMusic.volume = initialBackgroundVolume * (1 - progress);
        roomPurr.volume = initialPurrVolume * (1 - progress);
        if (titleMusicEnabled) music.volume = musicLevel * progress;
        if (progress < 1) requestAnimationFrame(mix);
      }
      requestAnimationFrame(mix);
      await fade.finished.catch(() => {});
      fading = false;
      video.pause();
      video.volume = initialVolume;
      music.volume = musicLevel;
      titleScreen.classList.remove('menu-transition');
    } else video.pause();

    backgroundMusic.pause();
    backgroundMusic.volume = backgroundLevel;
    roomPurr.pause();
    roomPurr.volume = roomPurrLevel;

    screen.hidden = true;
    screen.inert = false;
    titleScreen.inert = false;
    returningToMenu = false;
    continueGame.focus();
  }

  function goBack() {
    const previous = history.pop();
    if (!previous) return showMenu();
    restore(previous);
    saveProgress();
  }

  function returnToFork(fallback) {
    const index = history.findLastIndex(isForkFrame);
    if (index >= 0) {
      const frame = history[index];
      history.splice(index);
      restore(frame);
    } else {
      selectedBranches.delete(1);
      go(fallback);
    }
    saveProgress();
  }

  function updateReturnControls() {
    get('story-menu').textContent = 'Назад к развилке';
    back.textContent = 'Назад на один ход';
    back.disabled = history.length === 0;
  }

  function showReturnChoices() {
    returnList.replaceChildren();
    const forks = new Map();
    history.forEach((frame, index) => {
      if (isForkFrame(frame)) forks.set(frame.scene, { frame, index });
    });
    [...forks.values()].sort((a, b) => a.index - b.index).forEach(({ frame, index }) => {
      const step = storyScenes[frame.scene];
      const item = button(step.decisionName || decisionNames[frame.scene] || step.title, () => {
        returnDialog.close();
        history.splice(index);
        restore(frame);
        saveProgress();
      });
      returnList.append(item);
    });
    if (!returnList.children.length) {
      returnList.append(element('p', 'Вы ещё не прошли ни одной развилки.'));
    }
    returnDialog.showModal();
  }

  function renderChoices(options, emphasize = options.length === 1) {
    actions.replaceChildren(...options.map(({ label, next, run, kind }, index) =>
      button(label, () => {
        navigate(run ?? (() => travel(next)));
      }, kind ?? (emphasize && index === 0 ? 'primary' : ''))));
  }

  function showCards(focusNext = false) {
    renderCurrent = () => showCards();
    showPanel('room-mid', 'Разобрать день', 'cards');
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
      ? 'Холод никуда не делся. Теперь Юми знает, где она.'
      : triedToMove ? 'В гостиной Юми почти дошла до двери. В снегу она так и не поднялась.'
        : 'Юми решила посидеть ещё минуту. В снегу она осталась лежать.'));
    const guide = element('details', '', 'result-guide');
    guide.append(
      element('summary', 'Об аномалии и мире игры'),
      element('h3', 'Ловушка памяти'),
      element('p', 'Юми видит знакомую гостиную, хотя её тело осталось в снегу. Память соединяет обрывки дороги и дома. Восстановив, что чувствовала в эти моменты, Юми может заметить разрыв и найти настоящую опору.'),
      element('h3', 'Эра Инферно'),
      element('p', 'История происходит в 2200 году. За чертой Мирополиса, в Пустошах, приборы фиксируют аномальные сигналы. Юми выезжает проверять один из них у старой вехи.'),
    );
    copy.append(guide);
    actions.replaceChildren(button('Начать заново', start, 'primary'));
  }

  function go(name, turn = 0) {
    name = resolveScene(name);
    scene = name;
    dialogueTurn = 0;
    renderCurrent = () => go(name, turn);
    if (name === 'won' || name === 'lost') return result(name === 'won');
    if (name === 'cards') return showCards();
    if (name === '5.6') triedToMove = true;

    const step = storyScenes[name];
    if (step.cut) return showCut(step);
    if (step.speakerFrames) {
      preloadDialoguePortraits();
      const turns = dialogueTurns(step);
      turn = Math.min(turn, turns.length - 1);
      dialogueTurn = turn;
      const current = turns[turn];
      const speaker = current.portrait || (current.speaker.startsWith('Джи') ? 'ji' : 'yumi');
      const portrait = dialoguePortraits[speaker];
      showPanel(null, step.title, 'scene', step.location);
      visual.dataset.imageLayout = portrait.layout;
      visual.dataset.speaker = speaker;
      visual.style.backgroundPosition = '';
      visual.style.backgroundImage = `url("${portrait.image}")`;
      video.hidden = true;
      lines(current.lines);
      if (turn < turns.length - 1) {
        renderChoices([{ label: 'Дальше', run: () => go(name, turn + 1) }]);
      } else renderChoices(step.options);
      return;
    }
    if (name === '2.0') preloadDialoguePortraits();
    visual.dataset.speaker = '';
    showPanel(step.image ? null : step.loop, step.title, 'scene', step.location);
    visual.dataset.imageLayout = step.imageLayout || '';
    visual.style.backgroundPosition = step.imagePosition || '';
    if (step.image) {
      video.hidden = true;
      visual.style.backgroundImage = `url("${step.image}")`;
    }
    if (step.branch) selectedBranches.set(Number(step.branch[0]), step.branch);
    const reply = branchReplies[selectedBranches.get(step.convergence)];
    if (reply) lines(reply);
    lines(step.lines);
    if (step.deadEnd) {
      actions.replaceChildren(button('Вернуться к развилке', () => returnToFork(step.returnTo), 'primary'));
      return;
    }
    renderChoices(step.options);
  }

  function enterStory() {
    music.pause();
    get('title-screen').hidden = true;
    screen.hidden = false;
  }

  function start() {
    clearMedia();
    enterStory();
    selectedBranches.clear();
    jiProgress = { from: null, visits: {} };
    triedToMove = false;
    cardProgress = storyCards.map(() => ({ card: null, answered: false }));
    history.length = 0;
    go('1.1');
    saveProgress();
  }

  refreshMenu();
  startGame.addEventListener('click', start);
  continueGame.addEventListener('click', () => {
    if (!saved) return;
    enterStory();
    muted = saved.muted === true;
    history.splice(0, history.length, ...saved.history);
    restore(saved.frame);
    if (activeLoop && video.paused) video.play().catch(() => {});
  });
  get('story-menu').addEventListener('click', () => {
    showReturnChoices();
  });
  get('return-close').addEventListener('click', () => returnDialog.close());
  get('return-menu').addEventListener('click', () => {
    returnDialog.close();
    showMenu();
  });
  playVideo.addEventListener('click', () => {
    video.hidden = false;
    if (video.error) video.load();
    mediaError.hidden = true;
    readyToPlay(mediaRevision);
  });
  skipCut.addEventListener('click', () => {
    const cut = storyScenes[scene];
    if (cut?.cut && screen.dataset.mode === 'cut') advanceCut(cut);
  });
  back.addEventListener('click', goBack);
  sound.addEventListener('click', () => {
    muted = !muted;
    syncSound();
    saveProgress();
    if (activeLoop && video.paused) {
      const revision = mediaRevision;
      video.hidden = false;
      video.play().catch(() => {
        if (revision === mediaRevision && video.paused) video.hidden = true;
      });
    }
  });
  function updateTitleSound() {
    titleSound.setAttribute('aria-pressed', String(titleMusicEnabled));
    titleSound.setAttribute('aria-label', titleMusicEnabled ? 'Выключить музыку' : 'Включить музыку');
  }

  titleSound.addEventListener('click', async () => {
    if (titleMusicEnabled) {
      titleMusicEnabled = false;
      music.pause();
    } else {
      try { await music.play(); } catch { return; }
      titleMusicEnabled = true;
    }
    updateTitleSound();
  });
})();
