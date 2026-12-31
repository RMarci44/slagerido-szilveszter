(() => {
  const AVATARS = ['🍾', '🪩', '🎉', '🔥', '🎸', '🎤', '🕺', '💃', '🎧', '🥂', '🎺', '🥁', '⭐', '🦊', '🦄', '👑'];
  const STORAGE_KEY = 'slagerido_session_v1';

  const els = {
    views: {
      home: document.getElementById('view-home'),
      lobby: document.getElementById('view-lobby'),
      game: document.getElementById('view-game')
    },
    tabJoin: document.getElementById('tab-join'),
    tabCreate: document.getElementById('tab-create'),
    entryForm: document.getElementById('entry-form'),
    roomCodeField: document.getElementById('room-code-field'),
    inputRoomCode: document.getElementById('input-room-code'),
    inputPlayerName: document.getElementById('input-player-name'),
    avatarGrid: document.getElementById('avatar-grid'),
    entrySubmitBtn: document.getElementById('entry-submit-btn'),

    lobbyRoomCode: document.getElementById('lobby-room-code'),
    lobbyQrImg: document.getElementById('lobby-qr-img'),
    modalQrImg: document.getElementById('modal-qr-img'),
    modalRoomCode: document.getElementById('modal-room-code'),
    modalJoinUrl: document.getElementById('modal-join-url'),
    lobbyPlayerCount: document.getElementById('lobby-player-count'),
    lobbyPlayerList: document.getElementById('lobby-player-list'),
    settingsRoleHint: document.getElementById('settings-role-hint'),
    settingModeGroup: document.getElementById('setting-mode-group'),
    settingDecksList: document.getElementById('setting-decks-list'),
    settingTargetGroup: document.getElementById('setting-target-group'),
    settingDurationWrap: document.getElementById('setting-duration-wrap'),
    settingDurationGroup: document.getElementById('setting-duration-group'),
    settingSpeakerGroup: document.getElementById('setting-speaker-group'),
    customSearchInput: document.getElementById('custom-search-input'),
    btnCustomSearch: document.getElementById('btn-custom-search'),
    customSearchResults: document.getElementById('custom-search-results'),
    customSongList: document.getElementById('custom-song-list'),
    customSongCount: document.getElementById('custom-song-count'),
    btnStartGame: document.getElementById('btn-start-game'),
    btnCopyLink: document.getElementById('btn-copy-link'),
    btnOpenQr: document.getElementById('btn-open-qr'),
    lobbyQrWrap: document.getElementById('lobby-qr-wrap'),
    btnLeaveRoom: document.getElementById('btn-leave-room'),

    gameRoomChip: document.getElementById('game-room-chip'),
    gameRoundLabel: document.getElementById('game-round-label'),
    gameTimerPill: document.getElementById('game-timer-pill'),
    gameMyScore: document.getElementById('game-my-score'),
    gameMyTokens: document.getElementById('game-my-tokens'),
    btnToggleMute: document.getElementById('btn-toggle-mute'),
    btnOpenScores: document.getElementById('btn-open-scores'),

    phaseLoading: document.getElementById('phase-loading'),
    phaseActive: document.getElementById('phase-active'),
    phaseReveal: document.getElementById('phase-reveal'),
    phaseGameover: document.getElementById('phase-gameover'),

    classicTurnBanner: document.getElementById('classic-turn-banner'),
    vinylRecord: document.getElementById('vinyl-record'),
    vinylTonearm: document.getElementById('vinyl-tonearm'),
    eqBars: document.getElementById('eq-bars'),
    audioStatusText: document.getElementById('audio-status-text'),
    btnUnlockAudio: document.getElementById('btn-unlock-audio'),
    btnListenLocal: document.getElementById('btn-listen-local'),
    btnTogglePlay: document.getElementById('btn-toggle-play'),
    btnReplayAudio: document.getElementById('btn-replay-audio'),
    btnSkipSong: document.getElementById('btn-skip-song'),
    btnRevealNow: document.getElementById('btn-reveal-now'),

    timelineTitle: document.getElementById('timeline-title'),
    timelineHint: document.getElementById('timeline-hint'),
    placementBadge: document.getElementById('placement-badge'),
    timelineTrack: document.getElementById('timeline-track'),
    bonusDrawer: document.getElementById('bonus-drawer'),
    guessArtist: document.getElementById('guess-artist'),
    guessTitle: document.getElementById('guess-title'),
    guessYear: document.getElementById('guess-year'),
    guessYearWrap: document.getElementById('guess-year-wrap'),
    btnConfidentToggle: document.getElementById('btn-confident-toggle'),
    lockedStrip: document.getElementById('locked-strip'),

    revealVerdict: document.getElementById('reveal-verdict'),
    revealArt: document.getElementById('reveal-art'),
    revealYearBadge: document.getElementById('reveal-year-badge'),
    revealTitle: document.getElementById('reveal-title'),
    revealArtist: document.getElementById('reveal-artist'),
    revealYtLink: document.getElementById('reveal-yt-link'),
    revealSpLink: document.getElementById('reveal-sp-link'),
    btnRevealReplay: document.getElementById('btn-reveal-replay'),
    revealResultsList: document.getElementById('reveal-results-list'),
    revealProgressText: document.getElementById('reveal-progress-text'),
    revealTimelineTrack: document.getElementById('reveal-timeline-track'),

    winnerHeadline: document.getElementById('winner-headline'),
    podiumCards: document.getElementById('podium-cards'),
    finalStandingsList: document.getElementById('final-standings-list'),
    btnBackLobby: document.getElementById('btn-back-lobby'),

    gameBottomBar: document.getElementById('game-bottom-bar'),
    actionSimultaneous: document.getElementById('action-simultaneous'),
    btnLockGuess: document.getElementById('btn-lock-guess'),
    simLockStatus: document.getElementById('sim-lock-status'),
    actionClassicActive: document.getElementById('action-classic-active'),
    btnClassicSkip: document.getElementById('btn-classic-skip'),
    btnBuyCard: document.getElementById('btn-buy-card'),
    btnClassicLock: document.getElementById('btn-classic-lock'),
    actionClassicChallenge: document.getElementById('action-classic-challenge'),
    btnClassicSteal: document.getElementById('btn-classic-steal'),
    actionRevealHost: document.getElementById('action-reveal-host'),
    btnNextRound: document.getElementById('btn-next-round'),
    actionRevealGuest: document.getElementById('action-reveal-guest'),

    modalQr: document.getElementById('modal-qr'),
    modalScores: document.getElementById('modal-scores'),
    modalStandingsList: document.getElementById('modal-standings-list'),
    btnBuyCardModal: document.getElementById('btn-buy-card-modal'),
    btnHostLobbyModal: document.getElementById('btn-host-lobby-modal'),

    audio: document.getElementById('audio-player'),
    toastContainer: document.getElementById('toast-container'),
    reactionLayer: document.getElementById('reaction-layer'),
    confettiCanvas: document.getElementById('confetti-canvas')
  };

  let ws = null;
  let reconnectTimer = null;
  let entryMode = 'join';
  let selectedAvatar = AVATARS[0];
  let decksCatalog = [];
  let myPlayerId = null;
  let currentRoomCode = null;
  let roomState = null;
  let muted = false;
  let listenLocallyOverride = false;
  let lastAudioSeq = -1;
  let lastPhase = null;
  let lastRevealedSongId = null;
  let localSlotIndex = null;
  let localConfident = false;
  let timerRaf = null;
  let lastTickSecond = -1;
  let qrLoadedForRoom = null;
  let pendingJoin = null;

  // Web Audio API subtle SFX
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
  }

  function playTone(freq, duration = 0.14, type = 'triangle', volume = 0.08, delay = 0) {
    if (muted) return;
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
      gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + duration);
    } catch {}
  }

  function sfxClick() { playTone(520, 0.05, 'sine', 0.05); }
  function sfxCorrect() {
    playTone(523, 0.14, 'triangle', 0.09, 0);
    playTone(659, 0.14, 'triangle', 0.09, 0.09);
    playTone(784, 0.25, 'triangle', 0.1, 0.18);
  }
  function sfxWrong() {
    playTone(260, 0.18, 'sawtooth', 0.05, 0);
    playTone(195, 0.24, 'sawtooth', 0.05, 0.12);
  }
  function sfxTick() { playTone(880, 0.04, 'sine', 0.04); }
  function sfxFanfare() {
    [523, 659, 784, 1047].forEach((f, i) => playTone(f, 0.28, 'triangle', 0.1, i * 0.12));
  }

  // Confetti burst
  const confettiCtx = els.confettiCanvas.getContext('2d');
  let particles = [];
  let confettiRunning = false;

  function resizeConfetti() {
    els.confettiCanvas.width = window.innerWidth;
    els.confettiCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeConfetti);
  resizeConfetti();

  function launchConfetti(count = 75) {
    const colors = ['#f5d896', '#e5b85b', '#e36549', '#3db37d', '#faf5eb'];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: window.innerWidth * (0.2 + Math.random() * 0.6),
        y: window.innerHeight * 0.28,
        vx: (Math.random() - 0.5) * 14,
        vy: -Math.random() * 13 - 4,
        size: 6 + Math.random() * 7,
        rot: Math.random() * 360,
        vrot: (Math.random() - 0.5) * 14,
        color: colors[i % colors.length],
        life: 110 + Math.random() * 50
      });
    }
    if (!confettiRunning) {
      confettiRunning = true;
      requestAnimationFrame(stepConfetti);
    }
  }

  function stepConfetti() {
    confettiCtx.clearRect(0, 0, els.confettiCanvas.width, els.confettiCanvas.height);
    particles = particles.filter((p) => p.life > 0);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.36;
      p.vx *= 0.985;
      p.rot += p.vrot;
      p.life -= 1;
      confettiCtx.save();
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate((p.rot * Math.PI) / 180);
      confettiCtx.globalAlpha = Math.max(0, Math.min(1, p.life / 40));
      confettiCtx.fillStyle = p.color;
      confettiCtx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
      confettiCtx.restore();
    }
    if (particles.length > 0) {
      requestAnimationFrame(stepConfetti);
    } else {
      confettiRunning = false;
      confettiCtx.clearRect(0, 0, els.confettiCanvas.width, els.confettiCanvas.height);
    }
  }

  function showToast(message, isError = false) {
    const el = document.createElement('div');
    el.className = `toast${isError ? ' error' : ''}`;
    el.textContent = message;
    els.toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function spawnReaction(emoji, name) {
    const wrap = document.createElement('div');
    wrap.className = 'floating-reaction';
    wrap.style.left = `${12 + Math.random() * 74}%`;
    wrap.innerHTML = `<span class="emoji">${escapeHtml(emoji)}</span><span class="who">${escapeHtml(name)}</span>`;
    els.reactionLayer.appendChild(wrap);
    setTimeout(() => wrap.remove(), 2700);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function saveSession(roomCode, playerId, name, avatar) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ roomCode, playerId, name, avatar }));
    } catch {}
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function clearSession() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  function setView(name) {
    Object.entries(els.views).forEach(([k, v]) => v.classList.toggle('active', k === name));
  }

  function isHost() {
    return Boolean(roomState && myPlayerId && roomState.hostId === myPlayerId);
  }

  function getMe() {
    if (!roomState || !myPlayerId) return null;
    return roomState.players.find((p) => p.id === myPlayerId) || null;
  }

  function shouldPlayAudioOnThisDevice() {
    if (!roomState || muted) return false;
    if (listenLocallyOverride) return true;
    return roomState.settings.speakerMode === 'everyone' || isHost();
  }

  // WebSocket Connection
  function connectWs(onOpen) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      if (onOpen) onOpen();
      return;
    }
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${proto}//${location.host}`);

    ws.addEventListener('open', () => {
      if (onOpen) onOpen();
      if (pendingJoin) {
        ws.send(JSON.stringify(pendingJoin));
        pendingJoin = null;
      }
    });

    ws.addEventListener('message', (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (msg.type === 'joined') {
        currentRoomCode = msg.roomCode;
        myPlayerId = msg.playerId;
        const name = els.inputPlayerName.value.trim() || loadSession()?.name || 'Játékos';
        saveSession(currentRoomCode, myPlayerId, name, selectedAvatar);
        const url = new URL(location.href);
        url.searchParams.set('room', currentRoomCode);
        history.replaceState(null, '', url.toString());
        applyState(msg.state);
      } else if (msg.type === 'state') {
        applyState(msg.state);
      } else if (msg.type === 'error') {
        showToast(msg.message || 'Hiba történt.', true);
        if (/Nem található|megszűnt/.test(msg.message || '')) {
          clearSession();
          currentRoomCode = null;
          setView('home');
        }
      } else if (msg.type === 'toast') {
        showToast(msg.message);
      } else if (msg.type === 'reaction') {
        spawnReaction(msg.emoji, msg.name);
      } else if (msg.type === 'playback') {
        syncAudioPlayback(msg.isPlaying);
      } else if (msg.type === 'replay') {
        if (shouldPlayAudioOnThisDevice() && roomState?.audio?.previewUrl) {
          els.audio.currentTime = 0;
          tryPlayAudio();
        }
      }
    });

    ws.addEventListener('error', () => {
      showToast('Nem sikerült csatlakozni a szerverhez. Ellenőrizd a kapcsolatot!', true);
    });

    ws.addEventListener('close', () => {
      if (currentRoomCode && myPlayerId) {
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => {
          const sess = loadSession();
          if (sess && sess.roomCode && sess.playerId) {
            pendingJoin = {
              type: 'join_room',
              roomCode: sess.roomCode,
              playerId: sess.playerId,
              name: sess.name,
              avatar: sess.avatar
            };
            connectWs();
          }
        }, 1800);
      }
    });
  }

  function wsSend(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    } else {
      showToast('Kapcsolódás a szerverhez...', false);
      connectWs(() => ws.send(JSON.stringify(payload)));
    }
  }

  // Audio playback helpers (with iOS Safari autoplay fallback)
  function tryPlayAudio() {
    if (!shouldPlayAudioOnThisDevice()) return;
    const p = els.audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        els.btnUnlockAudio.classList.add('hidden');
        updateAudioVisuals(true);
      }).catch(() => {
        els.btnUnlockAudio.classList.remove('hidden');
        els.audioStatusText.textContent = 'Koppints a gombra a dal elindításához!';
        updateAudioVisuals(false);
      });
    }
  }

  function syncAudioPlayback(playing) {
    if (!shouldPlayAudioOnThisDevice()) {
      updateAudioVisuals(playing);
      return;
    }
    if (playing) {
      tryPlayAudio();
    } else {
      els.audio.pause();
      updateAudioVisuals(false);
    }
  }

  function updateAudioVisuals(playing) {
    els.vinylRecord.classList.toggle('spinning', Boolean(playing));
    els.vinylTonearm.classList.toggle('on', Boolean(playing));
    els.eqBars.classList.toggle('active', Boolean(playing));
    els.btnTogglePlay.textContent = playing ? '⏸ Szünet' : '▶ Folytatás';
  }

  els.audio.addEventListener('error', () => {
    if (roomState?.phase === 'playing' && isHost()) {
      showToast('Ez a dal nem töltött be, próbáld a „Másik dal” gombot!', true);
    }
  });

  els.audio.addEventListener('ended', () => {
    updateAudioVisuals(false);
    if (shouldPlayAudioOnThisDevice()) {
      els.audioStatusText.textContent = 'Vége a részletnek (↻ Újra hallgat)';
    }
  });

  // Render Avatars & Entry Form
  function initHome() {
    els.avatarGrid.innerHTML = '';
    AVATARS.forEach((em) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `avatar-btn${em === selectedAvatar ? ' active' : ''}`;
      btn.textContent = em;
      btn.setAttribute('aria-label', `Avatar ${em}`);
      btn.addEventListener('click', () => {
        selectedAvatar = em;
        els.avatarGrid.querySelectorAll('.avatar-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        sfxClick();
      });
      els.avatarGrid.appendChild(btn);
    });

    const params = new URLSearchParams(location.search);
    const roomFromUrl = (params.get('room') || '').toUpperCase().trim();
    const sess = loadSession();

    if (sess?.name) els.inputPlayerName.value = sess.name;
    if (sess?.avatar && AVATARS.includes(sess.avatar)) {
      selectedAvatar = sess.avatar;
      els.avatarGrid.querySelectorAll('.avatar-btn').forEach((b) => {
        b.classList.toggle('active', b.textContent === selectedAvatar);
      });
    }

    if (roomFromUrl) {
      setEntryMode('join');
      els.inputRoomCode.value = roomFromUrl;
    }

    // Auto-reconnect if returning to same room URL
    if (sess && roomFromUrl && sess.roomCode === roomFromUrl && sess.playerId) {
      pendingJoin = {
        type: 'join_room',
        roomCode: sess.roomCode,
        playerId: sess.playerId,
        name: sess.name,
        avatar: sess.avatar
      };
      connectWs();
    }
  }

  function setEntryMode(mode) {
    entryMode = mode;
    els.tabJoin.classList.toggle('active', mode === 'join');
    els.tabCreate.classList.toggle('active', mode === 'create');
    els.tabJoin.setAttribute('aria-selected', String(mode === 'join'));
    els.tabCreate.setAttribute('aria-selected', String(mode === 'create'));
    els.roomCodeField.classList.toggle('hidden', mode === 'create');
    els.entrySubmitBtn.textContent = mode === 'create' ? 'Szoba létrehozása 🎉' : 'Belépés a szobába';
  }

  els.tabJoin.addEventListener('click', () => setEntryMode('join'));
  els.tabCreate.addEventListener('click', () => setEntryMode('create'));

  els.entryForm.addEventListener('submit', (e) => {
    e.preventDefault();
    getAudioCtx(); // unlock SFX audio on user gesture
    const name = els.inputPlayerName.value.trim();
    if (!name) {
      showToast('Add meg a neved!', true);
      return;
    }
    if (entryMode === 'create') {
      connectWs(() => {
        wsSend({ type: 'create_room', name, avatar: selectedAvatar });
      });
    } else {
      const roomCode = els.inputRoomCode.value.trim().toUpperCase();
      if (roomCode.length !== 4) {
        showToast('A szobakód 4 karakteres (pl. BULI).', true);
        return;
      }
      const sess = loadSession();
      connectWs(() => {
        wsSend({
          type: 'join_room',
          roomCode,
          playerId: sess && sess.roomCode === roomCode ? sess.playerId : undefined,
          name,
          avatar: selectedAvatar
        });
      });
    }
  });

  // Load Decks Catalog
  fetch('/api/decks')
    .then((r) => r.json())
    .then((data) => {
      decksCatalog = data.decks || [];
      renderDecks();
    })
    .catch(() => {});

  function renderDecks() {
    if (!decksCatalog.length) return;
    const selected = roomState?.settings?.decks || ['mix'];
    const host = isHost();
    els.settingDecksList.innerHTML = '';
    for (const d of decksCatalog) {
      const active = selected.includes(d.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `deck-item${active ? ' active' : ''}`;
      btn.disabled = !host;
      btn.innerHTML = `
        <span class="deck-item-left">
          <span class="deck-emoji">${escapeHtml(d.emoji)}</span>
          <span>
            <span class="deck-name">${escapeHtml(d.name)}</span>
            <span class="deck-desc">${escapeHtml(d.description)}</span>
          </span>
        </span>
        <span class="deck-count">${d.count} dal</span>
      `;
      btn.addEventListener('click', () => {
        if (!host) return;
        let next;
        if (d.id === 'mix') {
          next = ['mix'];
        } else {
          const withoutMix = selected.filter((x) => x !== 'mix');
          if (withoutMix.includes(d.id)) {
            next = withoutMix.filter((x) => x !== d.id);
            if (!next.length) next = ['mix'];
          } else {
            next = [...withoutMix, d.id];
          }
        }
        wsSend({ type: 'update_settings', settings: { decks: next } });
      });
      els.settingDecksList.appendChild(btn);
    }
  }

  async function loadQrForRoom(code) {
    if (qrLoadedForRoom === code) return;
    qrLoadedForRoom = code;
    const joinUrl = `${location.origin}/?room=${code}`;
    els.modalJoinUrl.textContent = joinUrl;
    els.modalRoomCode.textContent = code;
    try {
      const res = await fetch(`/api/qr?text=${encodeURIComponent(joinUrl)}`);
      const data = await res.json();
      if (data.dataUrl) {
        els.lobbyQrImg.src = data.dataUrl;
        els.modalQrImg.src = data.dataUrl;
      }
    } catch {}
  }

  // Apply Server State
  function applyState(state) {
    roomState = state;
    const host = isHost();
    document.body.classList.toggle('is-host', host);
    document.querySelectorAll('.host-only').forEach((el) => el.classList.toggle('hidden', !host));
    document.querySelectorAll('.guest-only').forEach((el) => el.classList.toggle('hidden', host));

    if (state.phase === 'lobby') {
      els.audio.pause();
      setView('lobby');
      renderLobby(state);
      lastPhase = 'lobby';
      lastAudioSeq = -1;
      return;
    }

    setView('game');
    renderGame(state);

    // Handle transitions
    if (state.phase === 'playing' && lastPhase !== 'playing') {
      localSlotIndex = null;
      localConfident = false;
      els.guessArtist.value = '';
      els.guessTitle.value = '';
      els.guessYear.value = '';
      els.btnConfidentToggle.classList.remove('active');
      els.bonusDrawer.open = false;
      lastTickSecond = -1;
    }

    // Handle audio load & play
    if (state.audio && state.audio.previewUrl && state.audioSequence !== lastAudioSeq && (state.phase === 'playing' || state.phase === 'challenge')) {
      lastAudioSeq = state.audioSequence;
      els.audio.src = state.audio.previewUrl;
      els.audio.load();
      if (shouldPlayAudioOnThisDevice()) {
        els.audioStatusText.textContent = 'Most szól a rejtélyes sláger...';
        tryPlayAudio();
      } else {
        els.btnUnlockAudio.classList.add('hidden');
        els.audioStatusText.textContent = 'A dal a közös hangszórón szól!';
        updateAudioVisuals(state.isPlaying);
      }
    }

    // Confetti & SFX on reveal
    if (state.phase === 'reveal' && state.revealedSong && state.revealedSong.id !== lastRevealedSongId) {
      lastRevealedSongId = state.revealedSong.id;
      const myOutcome = findMyRevealOutcome(state);
      if (myOutcome === 'ok') {
        sfxCorrect();
        launchConfetti(85);
      } else if (myOutcome === 'bad') {
        sfxWrong();
      }
    }

    if (state.phase === 'gameover' && lastPhase !== 'gameover') {
      sfxFanfare();
      launchConfetti(160);
      setTimeout(() => launchConfetti(120), 650);
    }

    lastPhase = state.phase;
    startTimerLoop();
  }

  function findMyRevealOutcome(state) {
    const lr = state.lastReveal;
    if (!lr) return 'neutral';
    if (lr.mode === 'simultaneous') {
      const mine = lr.results.find((r) => r.playerId === myPlayerId);
      if (!mine || !mine.placed) return 'neutral';
      return mine.correct ? 'ok' : 'bad';
    }
    if (lr.activePlayerId === myPlayerId) return lr.activeCorrect ? 'ok' : 'bad';
    if (lr.stolenBy && lr.stolenBy.playerId === myPlayerId) return 'ok';
    const ch = lr.challengeOutcomes?.find((c) => c.playerId === myPlayerId);
    if (ch) return ch.won ? 'ok' : 'bad';
    return 'neutral';
  }

  function renderLobby(state) {
    const host = isHost();
    els.lobbyRoomCode.textContent = state.code;
    loadQrForRoom(state.code);

    els.lobbyPlayerCount.textContent = `${state.players.length} fő`;
    els.lobbyPlayerList.innerHTML = '';
    for (const p of state.players) {
      const li = document.createElement('li');
      li.className = `player-row${p.connected ? '' : ' offline'}`;
      li.innerHTML = `
        <span class="player-identity">
          <span class="player-avatar">${escapeHtml(p.avatar)}</span>
          <span class="player-name">${escapeHtml(p.name)}${p.isHost ? '<span class="host-tag">👑 Host</span>' : ''}</span>
        </span>
        ${host && !p.isHost ? `<button type="button" class="btn btn-ghost btn-xs" data-kick="${escapeHtml(p.id)}">✕</button>` : ''}
      `;
      const kickBtn = li.querySelector('[data-kick]');
      if (kickBtn) {
        kickBtn.addEventListener('click', () => wsSend({ type: 'kick_player', playerId: p.id }));
      }
      els.lobbyPlayerList.appendChild(li);
    }

    els.settingsRoleHint.textContent = host ? 'Módosítsd kedvedre' : 'A játékvezető állítja be';

    // Mode buttons
    els.settingModeGroup.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === state.settings.mode);
      b.disabled = !host;
    });
    els.settingDurationWrap.classList.toggle('hidden', state.settings.mode !== 'simultaneous');

    els.settingTargetGroup.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.target) === state.settings.targetCards);
      b.disabled = !host;
    });

    els.settingDurationGroup.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.duration) === state.settings.roundDurationSec);
      b.disabled = !host;
    });

    els.settingSpeakerGroup.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.speaker === state.settings.speakerMode);
      b.disabled = !host;
    });

    renderDecks();

    els.customSongCount.textContent = state.customSongCount ? `(${state.customSongCount} hozzáadva)` : '';
    els.customSongList.innerHTML = '';
    for (const s of state.customSongs || []) {
      const li = document.createElement('li');
      li.className = 'search-hit';
      li.innerHTML = `
        <span><strong>${escapeHtml(s.artist)}</strong> – ${escapeHtml(s.title)} <span class="muted-small">(${s.year})</span></span>
        <button type="button" class="btn btn-ghost btn-xs" data-remove="${escapeHtml(s.id)}">Törlés</button>
      `;
      li.querySelector('[data-remove]').addEventListener('click', () => {
        wsSend({ type: 'remove_custom_song', songId: s.id });
      });
      els.customSongList.appendChild(li);
    }
  }

  function renderGame(state) {
    const me = getMe();
    const host = isHost();
    const target = state.settings.targetCards || 8;

    els.gameRoomChip.textContent = state.code;
    els.gameRoundLabel.textContent = `${state.roundNumber}. kör`;
    els.gameMyScore.textContent = `🃏 ${me ? me.cardCount : 0}/${target}`;
    els.gameMyTokens.textContent = `🪙 ${me ? me.tokens : 0}`;

    els.phaseLoading.classList.toggle('hidden', state.phase !== 'loading');
    els.phaseActive.classList.toggle('hidden', state.phase !== 'playing' && state.phase !== 'challenge');
    els.phaseReveal.classList.toggle('hidden', state.phase !== 'reveal');
    els.phaseGameover.classList.toggle('hidden', state.phase !== 'gameover');

    els.btnListenLocal.classList.toggle('hidden', state.settings.speakerMode === 'everyone' || host || listenLocallyOverride);

    if (state.phase === 'playing' || state.phase === 'challenge') {
      renderActivePhase(state, me, host);
    } else if (state.phase === 'reveal') {
      renderRevealPhase(state, me, host);
    } else if (state.phase === 'gameover') {
      renderGameOverPhase(state);
    }

    renderBottomBar(state, me, host);
  }

  function slotDescription(timeline, idx) {
    if (timeline.length === 0) return 'Kezdő hely';
    if (idx === 0) return `${timeline[0].year} elé`;
    if (idx >= timeline.length) return `${timeline[timeline.length - 1].year} után`;
    return `${timeline[idx - 1].year}–${timeline[idx].year} közé`;
  }

  function renderTimeline(container, timeline, options = {}) {
    const {
      interactive = false,
      selectedSlot = null,
      activePickSlot = null,
      challengeSlots = [],
      highlightId = null,
      onPick = null
    } = options;

    const sorted = [...timeline].sort((a, b) => a.year - b.year);
    container.innerHTML = '';

    const makeSlot = (idx) => {
      const btn = document.createElement('button');
      const isSelected = selectedSlot === idx;
      const isActivePick = activePickSlot === idx && !isSelected;
      const ch = challengeSlots.find((c) => c.slotIndex === idx);
      btn.type = 'button';
      btn.className = 'drop-slot';
      if (isSelected) btn.classList.add('selected');
      if (isActivePick) btn.classList.add('active-pick');
      if (ch) btn.classList.add('challenge-pick');
      btn.disabled = !interactive || isActivePick;

      if (isSelected) {
        btn.innerHTML = `<span class="slot-plus">?</span><span>ITT VAN</span>`;
      } else if (isActivePick) {
        btn.innerHTML = `<span class="slot-plus">?</span><span>Tipp</span>`;
      } else if (ch) {
        btn.innerHTML = `<span class="slot-plus">⚡</span><span>Lopás</span>`;
      } else {
        btn.innerHTML = `<span class="slot-plus">+</span><span>IDE</span>`;
      }

      if (interactive && !isActivePick && onPick) {
        btn.addEventListener('click', () => {
          sfxClick();
          navigator.vibrate?.(18);
          onPick(idx);
        });
      }
      return btn;
    };

    if (interactive || selectedSlot !== null || activePickSlot !== null) {
      container.appendChild(makeSlot(0));
    }

    sorted.forEach((card, i) => {
      const el = document.createElement('article');
      el.className = `year-card${highlightId && card.id === highlightId ? ' new-card' : ''}`;
      el.innerHTML = `
        <span class="yc-year">${card.year}</span>
        <span class="yc-title">${escapeHtml(card.title)}</span>
        <span class="yc-artist">${escapeHtml(card.artist)}</span>
      `;
      container.appendChild(el);
      if (interactive || selectedSlot !== null || activePickSlot !== null) {
        container.appendChild(makeSlot(i + 1));
      }
    });
  }

  function renderActivePhase(state, me, host) {
    const isClassic = state.settings.mode === 'classic';
    const isActiveClassic = isClassic && state.activePlayerId === myPlayerId;
    const activePlayer = isClassic ? state.players.find((p) => p.id === state.activePlayerId) : null;

    if (isClassic) {
      els.classicTurnBanner.classList.remove('hidden');
      if (state.phase === 'challenge') {
        els.classicTurnBanner.classList.add('challenge');
        els.classicTurnBanner.textContent = isActiveClassic
          ? '⚡ Lopási ablak nyitva! Bárki kihívhat 1 zsetonért.'
          : `⚡ HITSTER! Koppints egy MÁSIK helyre ${activePlayer?.name || ''} idővonalán a lopáshoz! (1🪙)`;
      } else {
        els.classicTurnBanner.classList.remove('challenge');
        els.classicTurnBanner.textContent = isActiveClassic
          ? '🎲 Te jössz! Hallgasd a dalt és tedd be az idővonaladra!'
          : `🎧 Most ${activePlayer?.avatar || ''} ${activePlayer?.name || ''} köre van...`;
      }
    } else {
      els.classicTurnBanner.classList.add('hidden');
    }

    els.guessYearWrap.classList.toggle('hidden', isClassic);
    els.btnConfidentToggle.classList.toggle('hidden', isClassic);

    if (!isClassic) {
      // Simultaneous mode
      const sub = state.mySubmission || {};
      const locked = Boolean(sub.locked);
      const currentSlot = sub.slotIndex !== undefined && sub.slotIndex !== null ? sub.slotIndex : localSlotIndex;
      els.timelineTitle.textContent = 'Saját idővonalad';
      els.timelineHint.textContent = locked
        ? '✅ Kész! Várunk a többiekre...'
        : currentSlot !== null && currentSlot !== undefined
          ? '✅ Tipp mentve! Lejártakor magától is elfogadjuk (még átrakhatod).'
          : 'Koppints egy „+ IDE” helyre — okézni sem kötelező!';
      els.bonusDrawer.classList.remove('hidden');

      if (currentSlot !== null && currentSlot !== undefined && me) {
        els.placementBadge.classList.remove('hidden');
        els.placementBadge.textContent = slotDescription(me.timeline, currentSlot);
      } else {
        els.placementBadge.classList.add('hidden');
      }

      renderTimeline(els.timelineTrack, me?.timeline || [], {
        interactive: !locked,
        selectedSlot: currentSlot,
        onPick: (idx) => {
          localSlotIndex = idx;
          wsSend({
            type: 'submit_guess',
            slotIndex: idx,
            guessArtist: els.guessArtist.value.trim(),
            guessTitle: els.guessTitle.value.trim(),
            guessYear: els.guessYear.value.trim(),
            confident: localConfident,
            lock: false
          });
        }
      });

      // Lock-in status strip
      els.lockedStrip.innerHTML = '';
      for (const p of state.players) {
        const pill = document.createElement('span');
        pill.className = `lock-pill${p.hasLocked ? ' done' : ''}`;
        pill.textContent = `${p.avatar} ${p.name}${p.hasLocked ? ' ✓' : p.hasPlaced ? ' •' : ''}`;
        els.lockedStrip.appendChild(pill);
      }
    } else {
      // Classic mode
      els.lockedStrip.innerHTML = '';
      const boardTimeline = activePlayer ? activePlayer.timeline : me?.timeline || [];
      if (state.phase === 'playing') {
        els.bonusDrawer.classList.toggle('hidden', !isActiveClassic);
        els.timelineTitle.textContent = isActiveClassic
          ? 'Saját idővonalad'
          : `${activePlayer?.avatar || ''} ${activePlayer?.name || ''} idővonala`;
        els.timelineHint.textContent = isActiveClassic
          ? 'Válaszd ki, hova tartozik ez a dal!'
          : 'Figyelj jól — ha téved, hamarosan ellophatod!';
        els.placementBadge.classList.add('hidden');

        renderTimeline(els.timelineTrack, boardTimeline, {
          interactive: isActiveClassic && !state.activeLocked,
          selectedSlot: isActiveClassic ? state.myClassicGuess?.slotIndex ?? localSlotIndex : null,
          onPick: (idx) => {
            localSlotIndex = idx;
            wsSend({
              type: 'classic_place',
              slotIndex: idx,
              guessArtist: els.guessArtist.value.trim(),
              guessTitle: els.guessTitle.value.trim(),
              lock: false
            });
          }
        });
      } else {
        // Challenge window
        els.bonusDrawer.classList.add('hidden');
        const myChallenge = state.challenges.find((c) => c.playerId === myPlayerId);
        const canSteal = !isActiveClassic && (me?.tokens || 0) >= 1;
        els.timelineTitle.textContent = `${activePlayer?.avatar || ''} ${activePlayer?.name || ''} idővonala`;
        els.timelineHint.textContent = canSteal
          ? 'Válassz egy MÁSIK helyet a lopáshoz (1🪙 tét)!'
          : isActiveClassic
            ? 'Várakozás a kihívókra...'
            : 'Nincs zsetonod a lopáshoz.';
        els.placementBadge.classList.add('hidden');

        renderTimeline(els.timelineTrack, boardTimeline, {
          interactive: canSteal,
          selectedSlot: myChallenge ? myChallenge.slotIndex : localSlotIndex,
          activePickSlot: state.activeSlotIndex,
          challengeSlots: state.challenges.filter((c) => c.playerId !== myPlayerId),
          onPick: (idx) => {
            localSlotIndex = idx;
            wsSend({ type: 'classic_challenge', slotIndex: idx });
          }
        });
      }
    }

    // Update host controls
    if (host) {
      els.btnRevealNow.textContent = state.phase === 'challenge' ? 'Felfedés most' : 'Felfedés';
    }
  }

  function renderRevealPhase(state, me) {
    const song = state.revealedSong;
    const lr = state.lastReveal;
    if (!song || !lr) return;

    els.revealArt.src = song.artworkUrl || '';
    els.revealArt.style.visibility = song.artworkUrl ? 'visible' : 'hidden';
    els.revealYearBadge.textContent = song.year;
    els.revealTitle.textContent = song.title;
    els.revealArtist.textContent = song.artist;
    els.revealYtLink.href = song.youtubeUrl;
    els.revealSpLink.href = song.spotifyUrl;

    const myOutcome = findMyRevealOutcome(state);
    els.revealVerdict.className = `reveal-verdict ${myOutcome}`;
    if (lr.mode === 'simultaneous') {
      const mine = lr.results.find((r) => r.playerId === myPlayerId);
      if (!mine || !mine.placed) {
        els.revealVerdict.textContent = mine && mine.pointsDelta > 0
          ? `A helyes év: ${song.year} — idővonal nélkül, de +${mine.pointsDelta}p bónusz!`
          : `A helyes év: ${song.year} — ebben a körben nem tippeltél.`;
      } else if (mine.correct) {
        els.revealVerdict.textContent = `✅ TELITALÁLAT! +${mine.pointsDelta} pont és ${song.year}-es kártya!${mine.autoSubmitted ? ' (automatikusan mentve)' : ''}`;
      } else {
        els.revealVerdict.textContent = mine.pointsDelta > 0
          ? `❌ Majdnem! ${song.year}-ben jelent meg — de +${mine.pointsDelta}p bónuszt szereztél!`
          : `❌ Majdnem! Ez a dal ${song.year}-ben jelent meg.`;
      }

      els.revealResultsList.innerHTML = '';
      for (const r of lr.results) {
        const row = document.createElement('div');
        row.className = `result-row${r.correct ? ' ok' : ''}`;
        const extras = [];
        if (r.pointsDelta > 0) extras.push(`+${r.pointsDelta}p`);
        if (r.yearDiff === 0) extras.push('🎯 év');
        else if (r.yearDiff !== null && r.yearDiff <= 2) extras.push(`±${r.yearDiff}év`);
        if (r.artistOk && r.titleOk) extras.push('🎤🎵');
        else if (r.artistOk) extras.push('🎤');
        else if (r.titleOk) extras.push('🎵');
        if (r.streak >= 2) extras.push(`🔥${r.streak}x`);
        if (r.betDelta > 0) extras.push(`+${r.betDelta}🪙`);
        if (r.betDelta < 0) extras.push(`${r.betDelta}🪙`);
        row.innerHTML = `
          <span>${escapeHtml(r.avatar)} <strong>${escapeHtml(r.name)}</strong> ${r.correct ? '✅' : r.placed ? '❌' : '—'}${r.autoSubmitted ? ' <span class="muted-small">(auto)</span>' : ''}</span>
          <span class="result-row-badges">
            ${extras.length ? `<span>${extras.join(' · ')}</span>` : ''}
            <span>🃏 ${r.cardCount}</span>
            <span>⭐ ${r.points || 0}</span>
          </span>
        `;
        els.revealResultsList.appendChild(row);
      }
    } else {
      if (lr.activeCorrect) {
        els.revealVerdict.textContent = `✅ ${lr.activeName} eltalálta! (${song.year}) +${lr.activePointsDelta || 100}p`;
      } else if (lr.stolenBy) {
        els.revealVerdict.textContent = `⚡ ${lr.stolenBy.avatar} ${lr.stolenBy.name} sikeresen ellopta a ${song.year}-es kártyát (+120p)!`;
      } else {
        els.revealVerdict.textContent = `❌ ${lr.activeName} mellétippelt! A helyes év: ${song.year}.`;
      }

      els.revealResultsList.innerHTML = '';
      if (lr.nameBonus) {
        const label = lr.artistOk && lr.titleOk ? 'Előadó & cím +100p (+2🪙)' : 'Részleges cím/előadó +40p (+1🪙)';
        const row = document.createElement('div');
        row.className = 'result-row ok';
        row.innerHTML = `<span>${escapeHtml(lr.activeAvatar)} ${escapeHtml(lr.activeName)}</span><span>${label}</span>`;
        els.revealResultsList.appendChild(row);
      }
      for (const ch of lr.challengeOutcomes || []) {
        const row = document.createElement('div');
        row.className = `result-row${ch.won ? ' ok' : ''}`;
        row.innerHTML = `<span>${escapeHtml(ch.avatar)} ${escapeHtml(ch.name)}</span><span>${ch.won ? '⚡ Lopás sikeres! (+120p)' : '−1🪙'}</span>`;
        els.revealResultsList.appendChild(row);
      }
    }

    els.revealProgressText.textContent = `${me?.cardCount || 0}/${state.settings.targetCards}`;
    renderTimeline(els.revealTimelineTrack, me?.timeline || [], {
      interactive: false,
      highlightId: song.id
    });
  }

  function renderGameOverPhase(state) {
    const first = state.winners[0];
    els.winnerHeadline.textContent = first
      ? `${first.avatar} ${first.name} nyerte a Szilvesztert!`
      : 'Vége a játéknak!';

    const medals = ['🥇', '🥈', '🥉'];
    els.podiumCards.innerHTML = '';
    state.winners.forEach((w, i) => {
      const card = document.createElement('div');
      card.className = `podium-slot${i === 0 ? ' first' : ''}`;
      card.innerHTML = `
        <span class="podium-rank">${medals[i] || '🏅'}</span>
        <span class="podium-avatar">${escapeHtml(w.avatar)}</span>
        <strong>${escapeHtml(w.name)}</strong>
        <span class="muted-small">🃏 ${w.cardCount} · ⭐ ${w.points || 0}p · 🪙 ${w.tokens}</span>
      `;
      els.podiumCards.appendChild(card);
    });

    renderStandingsList(els.finalStandingsList, state);
  }

  function renderStandingsList(targetEl, state) {
    targetEl.innerHTML = '';
    state.players.forEach((p, idx) => {
      const li = document.createElement('li');
      li.className = `standing-row${p.id === myPlayerId ? ' me' : ''}`;
      li.innerHTML = `
        <span><strong>${idx + 1}.</strong> ${escapeHtml(p.avatar)} <strong>${escapeHtml(p.name)}</strong></span>
        <span class="result-row-badges"><span>🃏 ${p.cardCount}/${state.settings.targetCards}</span><span>⭐ ${p.points || 0}p</span><span>🪙 ${p.tokens}</span></span>
      `;
      targetEl.appendChild(li);
    });
  }

  function renderBottomBar(state, me, host) {
    [
      els.actionSimultaneous,
      els.actionClassicActive,
      els.actionClassicChallenge,
      els.actionRevealHost,
      els.actionRevealGuest
    ].forEach((el) => el.classList.add('hidden'));

    let showBar = true;
    const isClassic = state.settings.mode === 'classic';

    if (state.phase === 'playing' && !isClassic) {
      els.actionSimultaneous.classList.remove('hidden');
      const sub = state.mySubmission || {};
      const placed = sub.slotIndex !== undefined && sub.slotIndex !== null;
      const locked = Boolean(sub.locked);
      const lockedCount = state.players.filter((p) => p.hasLocked).length;
      const placedCount = state.players.filter((p) => p.hasPlaced).length;
      els.btnLockGuess.disabled = !placed || locked;
      els.btnLockGuess.textContent = locked
        ? '✅ Kész vagyok!'
        : placed
          ? 'Kész vagyok ✓ (gyorsítás)'
          : 'Koppints a helyre az idővonalon';
      els.simLockStatus.textContent = `${placedCount}/${state.players.length} tippelt · ${lockedCount}/${state.players.length} kész (lejártakor magától érvényes)`;
    } else if (state.phase === 'playing' && isClassic && state.activePlayerId === myPlayerId) {
      els.actionClassicActive.classList.remove('hidden');
      const placed = state.myClassicGuess?.slotIndex !== null && state.myClassicGuess?.slotIndex !== undefined;
      els.btnClassicLock.disabled = !placed;
      els.btnClassicSkip.disabled = (me?.tokens || 0) < 1;
      els.btnBuyCard.disabled = (me?.tokens || 0) < 3;
    } else if (state.phase === 'challenge' && isClassic && state.activePlayerId !== myPlayerId) {
      els.actionClassicChallenge.classList.remove('hidden');
      const myCh = state.challenges.find((c) => c.playerId === myPlayerId);
      els.btnClassicSteal.disabled = (me?.tokens || 0) < 1;
      els.btnClassicSteal.textContent = myCh
        ? '⚡ HITSTER elküldve! (válthatsz helyet)'
        : (me?.tokens || 0) < 1
          ? 'Nincs elég zsetonod a lopáshoz'
          : '⚡ Koppints egy másik helyre a lopáshoz (1🪙)';
    } else if (state.phase === 'reveal') {
      if (host) els.actionRevealHost.classList.remove('hidden');
      else els.actionRevealGuest.classList.remove('hidden');
    } else {
      showBar = false;
    }

    els.gameBottomBar.classList.toggle('hidden', !showBar);
  }

  // Countdown Timer Loop
  function startTimerLoop() {
    cancelAnimationFrame(timerRaf);
    const tick = () => {
      if (!roomState || !roomState.endsAt || (roomState.phase !== 'playing' && roomState.phase !== 'challenge')) {
        els.gameTimerPill.classList.add('hidden');
        return;
      }
      const remainingMs = Math.max(0, roomState.endsAt - Date.now());
      const sec = Math.ceil(remainingMs / 1000);
      els.gameTimerPill.classList.remove('hidden');
      els.gameTimerPill.textContent = `${sec}s`;
      els.gameTimerPill.classList.toggle('urgent', sec <= 8);
      if (sec <= 5 && sec > 0 && sec !== lastTickSecond) {
        lastTickSecond = sec;
        sfxTick();
      }
      if (remainingMs > 0) {
        timerRaf = requestAnimationFrame(tick);
      }
    };
    timerRaf = requestAnimationFrame(tick);
  }

  // Event Handlers
  els.btnCopyLink.addEventListener('click', async () => {
    const url = `${location.origin}/?room=${currentRoomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('🔗 Meghívó link kimásolva!');
    } catch {
      showToast(url);
    }
  });

  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }
  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }
  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', () => closeModal(el.dataset.closeModal));
  });

  els.btnOpenQr.addEventListener('click', () => openModal('modal-qr'));
  els.lobbyQrWrap.addEventListener('click', () => openModal('modal-qr'));

  els.btnOpenScores.addEventListener('click', () => {
    if (roomState) {
      renderStandingsList(els.modalStandingsList, roomState);
      const me = getMe();
      els.btnBuyCardModal.disabled = !me || me.tokens < 3;
    }
    openModal('modal-scores');
  });

  els.btnLeaveRoom.addEventListener('click', () => {
    clearSession();
    currentRoomCode = null;
    myPlayerId = null;
    roomState = null;
    if (ws) ws.close();
    history.replaceState(null, '', '/');
    setView('home');
  });

  // Settings listeners
  els.settingModeGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mode]');
    if (!btn || !isHost()) return;
    wsSend({ type: 'update_settings', settings: { mode: btn.dataset.mode } });
  });
  els.settingTargetGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-target]');
    if (!btn || !isHost()) return;
    wsSend({ type: 'update_settings', settings: { targetCards: Number(btn.dataset.target) } });
  });
  els.settingDurationGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-duration]');
    if (!btn || !isHost()) return;
    wsSend({ type: 'update_settings', settings: { roundDurationSec: Number(btn.dataset.duration) } });
  });
  els.settingSpeakerGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-speaker]');
    if (!btn || !isHost()) return;
    wsSend({ type: 'update_settings', settings: { speakerMode: btn.dataset.speaker } });
  });

  // Custom song search
  async function runCustomSearch() {
    const q = els.customSearchInput.value.trim();
    if (q.length < 2) return;
    els.customSearchResults.innerHTML = '<p class="muted-small">Keresés...</p>';
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      els.customSearchResults.innerHTML = '';
      if (!data.results?.length) {
        els.customSearchResults.innerHTML = '<p class="muted-small">Nincs találat.</p>';
        return;
      }
      data.results.slice(0, 6).forEach((hit) => {
        const div = document.createElement('div');
        div.className = 'search-hit';
        div.innerHTML = `
          <span><strong>${escapeHtml(hit.artist)}</strong> – ${escapeHtml(hit.title)}</span>
          <span class="search-hit-actions">
            <input type="number" min="1940" max="2026" value="${hit.year}" aria-label="Megjelenési év" />
            <button type="button" class="btn btn-primary btn-xs">+ Add</button>
          </span>
        `;
        const yearInput = div.querySelector('input');
        div.querySelector('button').addEventListener('click', () => {
          wsSend({
            type: 'add_custom_song',
            song: {
              ...hit,
              year: parseInt(yearInput.value, 10) || hit.year
            }
          });
          div.remove();
        });
        els.customSearchResults.appendChild(div);
      });
    } catch {
      els.customSearchResults.innerHTML = '<p class="muted-small">Keresési hiba.</p>';
    }
  }
  els.btnCustomSearch.addEventListener('click', runCustomSearch);
  els.customSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runCustomSearch();
    }
  });

  // Game actions
  els.btnStartGame.addEventListener('click', () => {
    getAudioCtx();
    wsSend({ type: 'start_game' });
  });

  els.btnUnlockAudio.addEventListener('click', () => {
    getAudioCtx();
    tryPlayAudio();
  });

  els.btnListenLocal.addEventListener('click', () => {
    listenLocallyOverride = true;
    els.btnListenLocal.classList.add('hidden');
    if (roomState?.audio?.previewUrl) {
      els.audio.src = roomState.audio.previewUrl;
      tryPlayAudio();
    }
  });

  els.btnToggleMute.addEventListener('click', () => {
    muted = !muted;
    els.btnToggleMute.textContent = muted ? '🔇' : '🔊';
    if (muted) {
      els.audio.pause();
    } else if (roomState?.isPlaying && shouldPlayAudioOnThisDevice()) {
      tryPlayAudio();
    }
  });

  els.btnTogglePlay.addEventListener('click', () => {
    wsSend({ type: 'toggle_playback', isPlaying: !roomState?.isPlaying });
  });
  els.btnReplayAudio.addEventListener('click', () => wsSend({ type: 'replay_audio' }));
  els.btnRevealReplay.addEventListener('click', () => {
    if (roomState?.audio?.previewUrl) {
      els.audio.currentTime = 0;
      els.audio.play().catch(() => {});
    }
  });
  els.btnSkipSong.addEventListener('click', () => wsSend({ type: 'skip_song' }));
  els.btnRevealNow.addEventListener('click', () => wsSend({ type: 'reveal_now' }));
  els.btnNextRound.addEventListener('click', () => wsSend({ type: 'next_round' }));
  els.btnBackLobby.addEventListener('click', () => wsSend({ type: 'restart_lobby' }));
  els.btnHostLobbyModal.addEventListener('click', () => {
    closeModal('modal-scores');
    wsSend({ type: 'restart_lobby' });
  });

  // Auto-sync bonus text/year inputs silently so guesses always count even without pressing OK/ready!
  let draftSyncTimer = null;
  function syncDraftSilently() {
    if (!roomState || roomState.phase !== 'playing') return;
    if (roomState.settings.mode === 'simultaneous') {
      if (roomState.mySubmission?.locked) return;
      wsSend({
        type: 'submit_guess',
        slotIndex: localSlotIndex ?? roomState.mySubmission?.slotIndex ?? null,
        guessArtist: els.guessArtist.value.trim(),
        guessTitle: els.guessTitle.value.trim(),
        guessYear: els.guessYear.value.trim(),
        confident: localConfident,
        lock: false,
        silent: true
      });
    } else if (roomState.activePlayerId === myPlayerId && !roomState.activeLocked) {
      wsSend({
        type: 'classic_place',
        slotIndex: localSlotIndex ?? roomState.myClassicGuess?.slotIndex ?? null,
        guessArtist: els.guessArtist.value.trim(),
        guessTitle: els.guessTitle.value.trim(),
        lock: false,
        silent: true
      });
    }
  }
  [els.guessArtist, els.guessTitle, els.guessYear].forEach((input) => {
    input.addEventListener('input', () => {
      clearTimeout(draftSyncTimer);
      draftSyncTimer = setTimeout(syncDraftSilently, 180);
    });
  });

  els.btnConfidentToggle.addEventListener('click', () => {
    const me = getMe();
    if (!localConfident && (me?.tokens || 0) < 1) {
      showToast('A biztos tipphez legalább 1 zseton kell!', true);
      return;
    }
    localConfident = !localConfident;
    els.btnConfidentToggle.classList.toggle('active', localConfident);
    wsSend({
      type: 'submit_guess',
      slotIndex: localSlotIndex ?? roomState?.mySubmission?.slotIndex ?? null,
      guessArtist: els.guessArtist.value.trim(),
      guessTitle: els.guessTitle.value.trim(),
      guessYear: els.guessYear.value.trim(),
      confident: localConfident,
      lock: false
    });
  });

  els.btnLockGuess.addEventListener('click', () => {
    sfxClick();
    navigator.vibrate?.(30);
    wsSend({
      type: 'submit_guess',
      slotIndex: localSlotIndex ?? roomState?.mySubmission?.slotIndex,
      guessArtist: els.guessArtist.value.trim(),
      guessTitle: els.guessTitle.value.trim(),
      guessYear: els.guessYear.value.trim(),
      confident: localConfident,
      lock: true
    });
  });

  els.btnClassicLock.addEventListener('click', () => {
    sfxClick();
    wsSend({
      type: 'classic_place',
      slotIndex: localSlotIndex ?? roomState?.myClassicGuess?.slotIndex,
      guessArtist: els.guessArtist.value.trim(),
      guessTitle: els.guessTitle.value.trim(),
      lock: true
    });
  });

  els.btnClassicSkip.addEventListener('click', () => wsSend({ type: 'classic_skip_token' }));
  els.btnBuyCard.addEventListener('click', () => wsSend({ type: 'buy_card_token' }));
  els.btnBuyCardModal.addEventListener('click', () => {
    wsSend({ type: 'buy_card_token' });
    closeModal('modal-scores');
  });

  document.querySelectorAll('.react-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigator.vibrate?.(12);
      wsSend({ type: 'reaction', emoji: btn.dataset.emoji });
    });
  });

  // Gentle keep-alive ping from host tab so free hosting doesn't sleep mid-party
  setInterval(() => {
    if (isHost() && currentRoomCode) {
      fetch('/health').catch(() => {});
    }
  }, 10 * 60 * 1000);

  initHome();
})();
