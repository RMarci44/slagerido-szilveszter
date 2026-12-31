const express = require('express');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const WebSocket = require('ws');
const QRCode = require('qrcode');
const { SONGS, getSongsForDecks, getDeckSummaries } = require('./songs');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.HOST || (process.env.K_SERVICE || process.env.RENDER || process.env.PORT ? '0.0.0.0' : '127.0.0.1');

const AVATARS = ['🍾', '🪩', '🎉', '🔥', '🎸', '🎤', '🕺', '💃', '🎧', '🥂', '🎺', '🥁', '⭐', '🦊', '🦄', '👑'];
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours idle cleanup
const PREVIEW_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes (Deezer signed URLs expire)

// ---------------------------------------------------------------------------
// Text normalization & fuzzy matching (Hungarian-friendly)
// ---------------------------------------------------------------------------
function normalizeText(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\b(feat|ft|with|vs|and|es)\b\.?/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenOverlapScore(query, candidate) {
  const qTokens = normalizeText(query).split(' ').filter(Boolean);
  const cTokens = normalizeText(candidate).split(' ').filter(Boolean);
  if (!qTokens.length || !cTokens.length) return 0;
  const cSet = new Set(cTokens);
  let hits = 0;
  for (const t of qTokens) {
    if (cSet.has(t)) {
      hits += 1;
    } else if (cTokens.some((ct) => ct.startsWith(t) || t.startsWith(ct))) {
      hits += 0.65;
    }
  }
  return hits / Math.max(qTokens.length, 1);
}

function fuzzyMatch(guess, target) {
  const g = normalizeText(guess);
  const t = normalizeText(target);
  if (!g || !t) return false;
  if (g === t) return true;
  if (g.length >= 3 && (t.includes(g) || g.includes(t))) return true;
  const score = tokenOverlapScore(g, t);
  if (score >= 0.72) return true;
  // Simple Levenshtein check for short typos
  if (Math.abs(g.length - t.length) <= 2 && g.length >= 4) {
    if (levenshtein(g, t) <= Math.max(1, Math.floor(t.length * 0.22))) return true;
  }
  return false;
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

// ---------------------------------------------------------------------------
// Audio preview resolver (Deezer primary + iTunes fallback)
// ---------------------------------------------------------------------------
const BANNED_WORDS = [
  'karaoke',
  'tribute',
  'cover',
  'instrumental',
  '8-bit',
  '8bit',
  'lullaby',
  'sped up',
  'slowed',
  'reverb',
  'nightcore',
  'parody',
  'parodia',
  'workout',
  'made famous',
  'originally performed',
  'in the style of',
  'backing track',
  'ringtone',
  'piano version',
  'szimfonik'
];

const previewCache = new Map(); // cacheKey -> { data, expiresAt }
const deezerIdCache = new Map(); // songId -> deezerTrackId

function scoreCandidate(wantArtist, wantTitle, candArtist, candTitle) {
  const wantCombined = normalizeText(`${wantArtist} ${wantTitle}`);
  const candTitleRaw = String(candTitle || '').toLowerCase();
  const candArtistRaw = String(candArtist || '').toLowerCase();

  let score = 0;
  const artistScore = tokenOverlapScore(wantArtist, candArtist);
  const titleScore = tokenOverlapScore(wantTitle, candTitle);

  score += artistScore * 55;
  score += titleScore * 55;

  if (normalizeText(wantArtist) === normalizeText(candArtist)) score += 25;
  if (normalizeText(wantTitle) === normalizeText(candTitle)) score += 25;

  // Reject/penalize covers, karaoke, live versions, remixes unless explicitly requested
  for (const bw of BANNED_WORDS) {
    if (!wantCombined.includes(normalizeText(bw)) && (candTitleRaw.includes(bw) || candArtistRaw.includes(bw))) {
      score -= 80;
    }
  }
  if (!wantCombined.includes('live') && /\blive\b/.test(candTitleRaw)) score -= 35;
  if (!wantCombined.includes('remix') && /\bremix\b/.test(candTitleRaw)) score -= 30;
  if (!wantCombined.includes('acoustic') && /\bacoustic\b/.test(candTitleRaw)) score -= 25;
  if (!wantCombined.includes('radio edit') && /\bradio edit\b/.test(candTitleRaw)) score -= 2;
  if (!wantCombined.includes('remaster') && /\bremaster/.test(candTitleRaw)) score -= 1;

  // Penalize mismatch when artist is clearly wrong (e.g. cover singer)
  if (artistScore < 0.35) score -= 60;
  if (titleScore < 0.45) score -= 45;

  return score;
}

async function fetchJsonWithTimeout(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'SlageridoParty/1.0' }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function resolveFromDeezer(artist, title, songId) {
  // Fast refresh via cached track ID
  if (songId && deezerIdCache.has(songId)) {
    const cachedId = deezerIdCache.get(songId);
    const track = await fetchJsonWithTimeout(`https://api.deezer.com/track/${cachedId}`);
    if (track && track.preview) {
      return {
        previewUrl: track.preview,
        artworkUrl: track.album?.cover_big || track.album?.cover_medium || '',
        source: 'deezer',
        externalUrl: track.link || '',
        score: 200
      };
    }
  }

  const q = encodeURIComponent(`${artist} ${title}`);
  const data = await fetchJsonWithTimeout(`https://api.deezer.com/search?q=${q}&limit=10`);
  const items = Array.isArray(data?.data) ? data.data : [];

  let best = null;
  for (const item of items) {
    if (!item.preview) continue;
    const sc = scoreCandidate(artist, title, item.artist?.name || '', item.title || '');
    if (!best || sc > best.score) {
      best = {
        id: item.id,
        previewUrl: item.preview,
        artworkUrl: item.album?.cover_big || item.album?.cover_medium || '',
        source: 'deezer',
        externalUrl: item.link || '',
        score: sc
      };
    }
  }

  if (best && best.score >= 50) {
    if (songId && best.id) deezerIdCache.set(songId, best.id);
    return best;
  }
  return null;
}

async function resolveFromItunes(artist, title, country = 'HU') {
  const q = encodeURIComponent(`${artist} ${title}`);
  const data = await fetchJsonWithTimeout(
    `https://itunes.apple.com/search?term=${q}&media=music&entity=song&country=${country}&limit=10`
  );
  const items = Array.isArray(data?.results) ? data.results : [];

  let best = null;
  for (const item of items) {
    if (!item.previewUrl) continue;
    const sc = scoreCandidate(artist, title, item.artistName || '', item.trackName || '');
    if (!best || sc > best.score) {
      best = {
        previewUrl: item.previewUrl,
        artworkUrl: (item.artworkUrl100 || '').replace('100x100bb', '600x600bb'),
        source: 'itunes',
        externalUrl: item.trackViewUrl || '',
        score: sc
      };
    }
  }
  return best && best.score >= 45 ? best : null;
}

async function resolveTrackAudio(song) {
  if (!song) return null;
  if (song.directPreviewUrl && song.directPreviewExpiresAt > Date.now()) {
    return {
      previewUrl: song.directPreviewUrl,
      artworkUrl: song.artworkUrl || '',
      source: song.source || 'custom',
      externalUrl: song.externalUrl || ''
    };
  }

  const cacheKey = song.id || `${song.artist}::${song.title}`;
  const cached = previewCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  // Try Deezer first (great Hungarian catalog + crisp 30s MP3)
  let result = await resolveFromDeezer(song.artist, song.title, song.id);
  if (!result || result.score < 85) {
    const itHu = await resolveFromItunes(song.artist, song.title, 'HU');
    if (itHu && (!result || itHu.score > result.score)) {
      result = itHu;
    }
  }
  if (!result || result.score < 60) {
    const itUs = await resolveFromItunes(song.artist, song.title, 'US');
    if (itUs && (!result || itUs.score > result.score)) {
      result = itUs;
    }
  }

  if (result) {
    const clean = {
      previewUrl: result.previewUrl,
      artworkUrl: result.artworkUrl || '',
      source: result.source,
      externalUrl: result.externalUrl || ''
    };
    previewCache.set(cacheKey, { data: clean, expiresAt: Date.now() + PREVIEW_CACHE_TTL_MS });
    return clean;
  }
  return null;
}

function buildSearchLinks(song) {
  const q = encodeURIComponent(`${song.artist} ${song.title}`);
  return {
    youtubeUrl: `https://www.youtube.com/results?search_query=${q}`,
    spotifyUrl: `https://open.spotify.com/search/${q}`
  };
}

// ---------------------------------------------------------------------------
// API Endpoints
// ---------------------------------------------------------------------------
app.get('/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size, songs: SONGS.length });
});

app.get('/api/decks', (_req, res) => {
  res.json({ decks: getDeckSummaries(), totalSongs: SONGS.length });
});

app.get('/api/qr', async (req, res) => {
  try {
    const text = String(req.query.text || '').slice(0, 500);
    if (!text) return res.status(400).json({ error: 'Missing text' });
    const dataUrl = await QRCode.toDataURL(text, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: { dark: '#1a1612', light: '#f8f3e8' }
    });
    res.json({ dataUrl });
  } catch {
    res.status(500).json({ error: 'QR generation failed' });
  }
});

app.get('/api/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ results: [] });

  const encoded = encodeURIComponent(q);
  const [dz, it] = await Promise.all([
    fetchJsonWithTimeout(`https://api.deezer.com/search?q=${encoded}&limit=8`),
    fetchJsonWithTimeout(`https://itunes.apple.com/search?term=${encoded}&media=music&entity=song&country=HU&limit=6`)
  ]);

  const seen = new Set();
  const results = [];

  for (const item of dz?.data || []) {
    if (!item.preview) continue;
    const key = normalizeText(`${item.artist?.name} ${item.title}`);
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({
      id: `dz_${item.id}`,
      artist: item.artist?.name || 'Ismeretlen',
      title: item.title || 'Ismeretlen',
      year: new Date().getFullYear(),
      previewUrl: item.preview,
      artworkUrl: item.album?.cover_big || item.album?.cover_medium || '',
      source: 'deezer',
      externalUrl: item.link || ''
    });
  }

  for (const item of it?.results || []) {
    if (!item.previewUrl) continue;
    const key = normalizeText(`${item.artistName} ${item.trackName}`);
    if (seen.has(key)) continue;
    seen.add(key);
    const yr = item.releaseDate ? parseInt(String(item.releaseDate).slice(0, 4), 10) : new Date().getFullYear();
    results.push({
      id: `it_${item.trackId}`,
      artist: item.artistName || 'Ismeretlen',
      title: item.trackName || 'Ismeretlen',
      year: Number.isFinite(yr) ? yr : new Date().getFullYear(),
      previewUrl: item.previewUrl,
      artworkUrl: (item.artworkUrl100 || '').replace('100x100bb', '600x600bb'),
      source: 'itunes',
      externalUrl: item.trackViewUrl || ''
    });
  }

  res.json({ results: results.slice(0, 12) });
});

app.get('/api/resolve-track', async (req, res) => {
  const artist = String(req.query.artist || '').trim();
  const title = String(req.query.title || '').trim();
  if (!artist && !title) return res.status(400).json({ error: 'Missing query' });
  const data = await resolveTrackAudio({ artist, title });
  if (!data) return res.status(404).json({ error: 'Preview not found' });
  res.json(data);
});

// ---------------------------------------------------------------------------
// Room & Game State Engine
// ---------------------------------------------------------------------------
const rooms = new Map();
const clients = new Map(); // ws -> { roomCode, playerId }

function generateRoomCode() {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').slice(0, 4).toUpperCase();
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickInitialCard(pool) {
  const idx = Math.floor(Math.random() * pool.length);
  const song = pool.splice(idx, 1)[0];
  return {
    id: song.id,
    artist: song.artist,
    title: song.title,
    year: song.year
  };
}

function isPlacementCorrect(timeline, slotIndex, targetYear) {
  const sorted = [...timeline].sort((a, b) => a.year - b.year);
  const idx = Math.max(0, Math.min(sorted.length, Number(slotIndex)));
  const prevYear = idx > 0 ? sorted[idx - 1].year : -Infinity;
  const nextYear = idx < sorted.length ? sorted[idx].year : Infinity;
  return targetYear >= prevYear && targetYear <= nextYear;
}

function insertCardSorted(timeline, card) {
  const next = [...timeline, card];
  next.sort((a, b) => a.year - b.year);
  return next;
}

function createRoom(hostName, hostAvatar) {
  const code = generateRoomCode();
  const hostId = crypto.randomUUID();
  const player = {
    id: hostId,
    name: String(hostName || 'Játékvezető').trim().slice(0, 20) || 'Játékvezető',
    avatar: hostAvatar || '🍾',
    tokens: 2,
    points: 0,
    timeline: [],
    streak: 0,
    totalCorrect: 0,
    connected: true,
    joinedAt: Date.now()
  };

  const room = {
    code,
    hostId,
    createdAt: Date.now(),
    lastActivity: Date.now(),
    phase: 'lobby', // lobby | loading | playing | challenge | reveal | gameover
    settings: {
      mode: 'simultaneous', // simultaneous | classic
      decks: ['mix'],
      targetCards: 8,
      roundDurationSec: 45,
      speakerMode: 'host', // host | everyone
      allowBonusGuess: true
    },
    customSongs: [],
    deckPool: [],
    usedSongIds: new Set(),
    roundNumber: 0,
    currentSong: null,
    currentAudio: null, // { previewUrl, artworkUrl, source, externalUrl }
    audioSequence: 0,
    isPlaying: false,
    startedAt: null,
    endsAt: null,
    timerHandle: null,
    // Simultaneous mode submissions: playerId -> { slotIndex, guessArtist, guessTitle, guessYear, confident, locked }
    submissions: {},
    // Classic mode state
    turnOrder: [],
    turnIndex: 0,
    activePlayerId: null,
    activeSlotIndex: null,
    activeGuessArtist: '',
    activeGuessTitle: '',
    activeLocked: false,
    challenges: [], // [{ playerId, slotIndex, createdAt }]
    // Reveal summary
    lastReveal: null,
    winners: [],
    players: new Map([[hostId, player]])
  };

  rooms.set(code, room);
  return { room, hostId };
}

function clearRoomTimer(room) {
  if (room.timerHandle) {
    clearTimeout(room.timerHandle);
    room.timerHandle = null;
  }
}

function getOrderedPlayers(room) {
  return [...room.players.values()].sort((a, b) => {
    if (b.timeline.length !== a.timeline.length) return b.timeline.length - a.timeline.length;
    if ((b.points || 0) !== (a.points || 0)) return (b.points || 0) - (a.points || 0);
    if (b.tokens !== a.tokens) return b.tokens - a.tokens;
    return a.joinedAt - b.joinedAt;
  });
}

function buildRoomPayload(room, viewerId) {
  const isRevealOrEnd = room.phase === 'reveal' || room.phase === 'gameover';
  const players = getOrderedPlayers(room).map((p) => {
    const sub = room.submissions[p.id];
    const challenged = room.challenges.find((c) => c.playerId === p.id);
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      tokens: p.tokens,
      points: p.points || 0,
      timeline: p.timeline,
      cardCount: p.timeline.length,
      streak: p.streak,
      totalCorrect: p.totalCorrect,
      connected: p.connected,
      isHost: p.id === room.hostId,
      hasLocked: room.settings.mode === 'simultaneous' ? Boolean(sub?.locked) : p.id === room.activePlayerId ? room.activeLocked : Boolean(challenged),
      hasPlaced: room.settings.mode === 'simultaneous' ? sub?.slotIndex !== undefined && sub?.slotIndex !== null : p.id === room.activePlayerId ? room.activeSlotIndex !== null : Boolean(challenged)
    };
  });

  const payload = {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    settings: room.settings,
    roundNumber: room.roundNumber,
    customSongCount: room.customSongs.length,
    customSongs: room.customSongs.map((s) => ({ id: s.id, artist: s.artist, title: s.title, year: s.year })),
    deckRemaining: room.deckPool.length,
    isPlaying: room.isPlaying,
    audioSequence: room.audioSequence,
    endsAt: room.endsAt,
    serverNow: Date.now(),
    players,
    // Classic mode info
    activePlayerId: room.activePlayerId,
    activeSlotIndex:
      room.phase === 'challenge' || isRevealOrEnd || viewerId === room.activePlayerId
        ? room.activeSlotIndex
        : null,
    activeLocked: room.activeLocked,
    challenges:
      isRevealOrEnd || room.phase === 'challenge'
        ? room.challenges.map((c) => ({
            playerId: c.playerId,
            slotIndex: c.slotIndex
          }))
        : [],
    // Audio preview (NEVER expose artist/title/year until reveal!)
    audio:
      room.currentAudio && room.currentAudio.previewUrl
        ? {
            previewUrl: room.currentAudio.previewUrl,
            source: room.currentAudio.source
          }
        : null,
    mySubmission: room.submissions[viewerId] || null,
    myClassicGuess:
      viewerId === room.activePlayerId
        ? {
            slotIndex: room.activeSlotIndex,
            guessArtist: room.activeGuessArtist,
            guessTitle: room.activeGuessTitle,
            locked: room.activeLocked
          }
        : null,
    // Only send song identity on reveal or gameover!
    revealedSong:
      isRevealOrEnd && room.currentSong
        ? {
            id: room.currentSong.id,
            artist: room.currentSong.artist,
            title: room.currentSong.title,
            year: room.currentSong.year,
            artworkUrl: room.currentAudio?.artworkUrl || '',
            externalUrl: room.currentAudio?.externalUrl || '',
            ...buildSearchLinks(room.currentSong)
          }
        : null,
    lastReveal: isRevealOrEnd ? room.lastReveal : null,
    winners: room.phase === 'gameover' ? room.winners : []
  };

  return payload;
}

function sendJson(ws, obj) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  }
}

function broadcastRoom(room) {
  room.lastActivity = Date.now();
  for (const [ws, meta] of clients.entries()) {
    if (meta.roomCode === room.code && ws.readyState === WebSocket.OPEN) {
      sendJson(ws, { type: 'state', state: buildRoomPayload(room, meta.playerId) });
    }
  }
}

function broadcastEvent(room, eventObj) {
  for (const [ws, meta] of clients.entries()) {
    if (meta.roomCode === room.code && ws.readyState === WebSocket.OPEN) {
      sendJson(ws, eventObj);
    }
  }
}

function buildRoomDeck(room) {
  const base = getSongsForDecks(room.settings.decks);
  const combined = [...room.customSongs, ...base];
  const seen = new Set();
  const unique = [];
  for (const s of combined) {
    const key = normalizeText(`${s.artist}::${s.title}`);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({ ...s });
  }
  return shuffle(unique);
}

async function drawNextPlayableSong(room, maxAttempts = 6) {
  if (room.deckPool.length === 0) {
    room.deckPool = buildRoomDeck(room).filter((s) => !room.usedSongIds.has(s.id));
    if (room.deckPool.length === 0) {
      room.usedSongIds.clear();
      room.deckPool = buildRoomDeck(room);
    }
  }

  for (let i = 0; i < maxAttempts && room.deckPool.length > 0; i++) {
    const candidate = room.deckPool.shift();
    if (room.usedSongIds.has(candidate.id)) continue;
    const audio = await resolveTrackAudio(candidate);
    if (audio && audio.previewUrl) {
      room.usedSongIds.add(candidate.id);
      return { song: candidate, audio };
    }
  }
  return null;
}

function prewarmNextTrack(room) {
  const peek = room.deckPool[0];
  if (peek) {
    resolveTrackAudio(peek).catch(() => {});
  }
}

async function startGame(room) {
  clearRoomTimer(room);
  room.deckPool = buildRoomDeck(room);
  room.usedSongIds = new Set();
  room.roundNumber = 0;
  room.lastReveal = null;
  room.winners = [];

  const connectedPlayers = [...room.players.values()];
  room.turnOrder = shuffle(connectedPlayers.map((p) => p.id));
  room.turnIndex = 0;

  // Give each player 1 starting year card, 2 tokens, and 0 points
  for (const p of connectedPlayers) {
    p.tokens = 2;
    p.points = 0;
    p.streak = 0;
    p.totalCorrect = 0;
    if (room.deckPool.length > 0) {
      const starter = pickInitialCard(room.deckPool);
      p.timeline = [starter];
    } else {
      p.timeline = [];
    }
  }

  await startNextRound(room);
}

async function startNextRound(room) {
  clearRoomTimer(room);
  room.phase = 'loading';
  room.isPlaying = false;
  room.endsAt = null;
  room.submissions = {};
  room.challenges = [];
  room.activeSlotIndex = null;
  room.activeGuessArtist = '';
  room.activeGuessTitle = '';
  room.activeLocked = false;
  room.lastReveal = null;
  room.currentSong = null;
  room.currentAudio = null;
  broadcastRoom(room);

  const drawn = await drawNextPlayableSong(room);
  if (!drawn) {
    room.phase = 'lobby';
    broadcastEvent(room, { type: 'toast', message: 'Nem sikerült lejátszható dalt találni. Próbáld újra!' });
    broadcastRoom(room);
    return;
  }

  room.roundNumber += 1;
  room.currentSong = drawn.song;
  room.currentAudio = drawn.audio;
  room.audioSequence += 1;
  room.phase = 'playing';
  room.isPlaying = true;
  room.startedAt = Date.now();

  if (room.settings.mode === 'classic') {
    const aliveIds = [...room.players.values()].filter((p) => p.connected).map((p) => p.id);
    const poolOrder = room.turnOrder.filter((id) => aliveIds.includes(id));
    for (const id of aliveIds) {
      if (!poolOrder.includes(id)) poolOrder.push(id);
    }
    room.turnOrder = poolOrder;
    if (room.turnOrder.length > 0) {
      room.activePlayerId = room.turnOrder[room.turnIndex % room.turnOrder.length];
    } else {
      room.activePlayerId = room.hostId;
    }
    room.endsAt = null; // Classic mode lets active player listen comfortably (timer starts on challenge)
  } else {
    room.activePlayerId = null;
    const dur = Math.max(20, Math.min(120, Number(room.settings.roundDurationSec) || 45));
    room.endsAt = Date.now() + dur * 1000;
    room.timerHandle = setTimeout(() => {
      if (room.phase === 'playing') {
        revealRound(room);
      }
    }, dur * 1000);
  }

  broadcastRoom(room);
  prewarmNextTrack(room);
}

function openClassicChallengeWindow(room) {
  clearRoomTimer(room);
  if (room.phase !== 'playing' || room.settings.mode !== 'classic') return;

  // If no one else has tokens to steal, reveal immediately
  const possibleChallengers = [...room.players.values()].filter(
    (p) => p.id !== room.activePlayerId && p.connected && p.tokens >= 1
  );
  if (possibleChallengers.length === 0) {
    revealRound(room);
    return;
  }

  room.phase = 'challenge';
  room.isPlaying = true;
  const challengeDurationMs = 15000;
  room.endsAt = Date.now() + challengeDurationMs;
  room.timerHandle = setTimeout(() => {
    if (room.phase === 'challenge') {
      revealRound(room);
    }
  }, challengeDurationMs);
  broadcastRoom(room);
}

function revealRound(room) {
  clearRoomTimer(room);
  if (!room.currentSong || (room.phase !== 'playing' && room.phase !== 'challenge')) return;

  const song = room.currentSong;
  const results = [];

  if (room.settings.mode === 'simultaneous') {
    for (const p of room.players.values()) {
      // Auto-accept whatever draft guess the player has selected — even if they didn't press "lock/OK"!
      const sub = room.submissions[p.id];
      const placed = Boolean(sub && sub.slotIndex !== undefined && sub.slotIndex !== null);
      let correct = false;
      let autoSubmitted = false;
      let pointsDelta = 0;
      let streakBonus = 0;
      let streakTokenBonus = 0;
      let exactYearBonus = 0;
      let yearDiff = null;
      let artistOk = false;
      let titleOk = false;
      let nameBonus = 0;
      let betDelta = 0;

      if (placed) {
        autoSubmitted = !sub.locked;
        correct = isPlacementCorrect(p.timeline, sub.slotIndex, song.year);
        if (correct) {
          p.timeline = insertCardSorted(p.timeline, {
            id: song.id,
            artist: song.artist,
            title: song.title,
            year: song.year
          });
          p.streak += 1;
          p.totalCorrect += 1;
          pointsDelta += 100;
          if (p.streak >= 2) {
            streakBonus = Math.min(100, (p.streak - 1) * 25);
            pointsDelta += streakBonus;
          }
          if (p.streak > 0 && p.streak % 3 === 0) {
            streakTokenBonus = 1;
          }
        } else {
          p.streak = 0;
        }
      } else {
        p.streak = 0;
      }

      // Bonus guesses still count even if the player typed them without locking in!
      if (sub) {
        // Year accuracy bonus (±0: +100p +2🪙, ±1-2: +50p +1🪙, ±3-5: +20p)
        if (sub.guessYear !== '' && sub.guessYear !== null && sub.guessYear !== undefined) {
          const gy = parseInt(sub.guessYear, 10);
          if (Number.isFinite(gy)) {
            yearDiff = Math.abs(gy - song.year);
            if (yearDiff === 0) {
              exactYearBonus = 2;
              pointsDelta += 100;
            } else if (yearDiff <= 2) {
              exactYearBonus = 1;
              pointsDelta += 50;
            } else if (yearDiff <= 5) {
              pointsDelta += 20;
            }
          }
        }

        // Artist & Title bonus (now rewards partial hits too!)
        if (room.settings.allowBonusGuess && (sub.guessArtist || sub.guessTitle)) {
          artistOk = sub.guessArtist ? fuzzyMatch(sub.guessArtist, song.artist) : false;
          titleOk = sub.guessTitle ? fuzzyMatch(sub.guessTitle, song.title) : false;
          if (artistOk && titleOk) {
            nameBonus = 2;
            pointsDelta += 100;
          } else if (artistOk || titleOk) {
            nameBonus = 1;
            pointsDelta += 40;
          }
        }

        // Confident bet ("Biztos tipp!") only applies when a slot was placed
        if (placed && sub.confident && p.tokens >= 1) {
          if (correct) {
            betDelta = 2;
            pointsDelta += 80;
          } else {
            betDelta = -1;
          }
        }
      }

      const totalTokensDelta = exactYearBonus + nameBonus + streakTokenBonus + betDelta;
      p.tokens = Math.max(0, p.tokens + totalTokensDelta);
      p.points = (p.points || 0) + pointsDelta;

      results.push({
        playerId: p.id,
        name: p.name,
        avatar: p.avatar,
        placed,
        autoSubmitted,
        correct,
        streak: p.streak,
        streakBonus,
        streakTokenBonus,
        exactYearBonus,
        yearDiff,
        artistOk,
        titleOk,
        nameBonus,
        betDelta,
        pointsDelta,
        totalTokensDelta,
        points: p.points,
        cardCount: p.timeline.length,
        tokens: p.tokens
      });
    }

    room.lastReveal = {
      mode: 'simultaneous',
      results: results.sort(
        (a, b) =>
          Number(b.correct) - Number(a.correct) ||
          b.pointsDelta - a.pointsDelta ||
          b.totalTokensDelta - a.totalTokensDelta
      )
    };
  } else {
    // Classic mode
    const active = room.players.get(room.activePlayerId);
    const activePlaced = room.activeSlotIndex !== null && room.activeSlotIndex !== undefined;
    const activeCorrect = active && activePlaced ? isPlacementCorrect(active.timeline, room.activeSlotIndex, song.year) : false;

    let artistOk = false;
    let titleOk = false;
    let nameBonus = 0;
    let activePointsDelta = 0;
    if (active && room.settings.allowBonusGuess && (room.activeGuessArtist || room.activeGuessTitle)) {
      artistOk = room.activeGuessArtist ? fuzzyMatch(room.activeGuessArtist, song.artist) : false;
      titleOk = room.activeGuessTitle ? fuzzyMatch(room.activeGuessTitle, song.title) : false;
      if (artistOk && titleOk) {
        nameBonus = 2;
        activePointsDelta += 100;
        active.tokens += 2;
      } else if (artistOk || titleOk) {
        nameBonus = 1;
        activePointsDelta += 40;
        active.tokens += 1;
      }
    }

    let stolenBy = null;
    const challengeOutcomes = [];

    if (active && activeCorrect) {
      active.timeline = insertCardSorted(active.timeline, {
        id: song.id,
        artist: song.artist,
        title: song.title,
        year: song.year
      });
      active.streak += 1;
      active.totalCorrect += 1;
      activePointsDelta += 100 + Math.min(100, Math.max(0, active.streak - 1) * 25);
      if (active.streak > 0 && active.streak % 3 === 0) active.tokens += 1;
      // Challengers lose their staked token
      for (const ch of room.challenges) {
        const cp = room.players.get(ch.playerId);
        if (cp) {
          cp.tokens = Math.max(0, cp.tokens - 1);
          challengeOutcomes.push({ playerId: cp.id, name: cp.name, avatar: cp.avatar, won: false, pointsDelta: 0 });
        }
      }
    } else if (active) {
      active.streak = 0;
      for (const ch of room.challenges) {
        const cp = room.players.get(ch.playerId);
        if (!cp) continue;
        const chCorrect = isPlacementCorrect(active.timeline, ch.slotIndex, song.year);
        if (chCorrect && !stolenBy) {
          stolenBy = { playerId: cp.id, name: cp.name, avatar: cp.avatar };
          cp.timeline = insertCardSorted(cp.timeline, {
            id: song.id,
            artist: song.artist,
            title: song.title,
            year: song.year
          });
          cp.totalCorrect += 1;
          cp.points = (cp.points || 0) + 120;
          challengeOutcomes.push({ playerId: cp.id, name: cp.name, avatar: cp.avatar, won: true, pointsDelta: 120 });
        } else {
          cp.tokens = Math.max(0, cp.tokens - 1);
          challengeOutcomes.push({ playerId: cp.id, name: cp.name, avatar: cp.avatar, won: false, pointsDelta: 0 });
        }
      }
    }

    if (active) {
      active.points = (active.points || 0) + activePointsDelta;
    }

    room.turnIndex = (room.turnIndex + 1) % Math.max(1, room.turnOrder.length);
    room.lastReveal = {
      mode: 'classic',
      activePlayerId: active?.id || null,
      activeName: active?.name || 'Játékos',
      activeAvatar: active?.avatar || '🎵',
      activeCorrect,
      activePointsDelta,
      artistOk,
      titleOk,
      nameBonus,
      stolenBy,
      challengeOutcomes
    };
  }

  // Check victory condition (ranked by cards, then points, then tokens)
  const target = Number(room.settings.targetCards) || 8;
  const contenders = getOrderedPlayers(room).filter((p) => p.timeline.length >= target);
  if (contenders.length > 0) {
    room.phase = 'gameover';
    room.winners = getOrderedPlayers(room).slice(0, 3).map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      cardCount: p.timeline.length,
      points: p.points || 0,
      tokens: p.tokens
    }));
  } else {
    room.phase = 'reveal';
  }

  room.endsAt = null;
  broadcastRoom(room);
}

// ---------------------------------------------------------------------------
// WebSocket Handling
// ---------------------------------------------------------------------------
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', async (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    const type = msg.type;

    if (type === 'create_room') {
      const { room, hostId } = createRoom(msg.name, msg.avatar);
      clients.set(ws, { roomCode: room.code, playerId: hostId });
      sendJson(ws, {
        type: 'joined',
        roomCode: room.code,
        playerId: hostId,
        isHost: true,
        state: buildRoomPayload(room, hostId)
      });
      return;
    }

    if (type === 'join_room') {
      const code = String(msg.roomCode || '').toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) {
        sendJson(ws, { type: 'error', message: `Nem található "${code}" kódú szoba.` });
        return;
      }

      // Attempt reconnect with existing playerId
      let playerId = msg.playerId && room.players.has(msg.playerId) ? msg.playerId : null;
      let player;

      if (playerId) {
        player = room.players.get(playerId);
        player.connected = true;
        if (msg.name) player.name = String(msg.name).trim().slice(0, 20) || player.name;
        if (msg.avatar && AVATARS.includes(msg.avatar)) player.avatar = msg.avatar;
      } else {
        playerId = crypto.randomUUID();
        const usedAvatars = new Set([...room.players.values()].map((p) => p.avatar));
        const fallbackAvatar = AVATARS.find((a) => !usedAvatars.has(a)) || AVATARS[Math.floor(Math.random() * AVATARS.length)];
        player = {
          id: playerId,
          name: String(msg.name || 'Vendég').trim().slice(0, 20) || 'Vendég',
          avatar: AVATARS.includes(msg.avatar) ? msg.avatar : fallbackAvatar,
          tokens: 2,
          points: 0,
          timeline: [],
          streak: 0,
          totalCorrect: 0,
          connected: true,
          joinedAt: Date.now()
        };

        // If joining mid-game, deal 1 starter card immediately so they can jump right in!
        if (room.phase !== 'lobby' && room.deckPool.length > 0) {
          player.timeline = [pickInitialCard(room.deckPool)];
          room.turnOrder.push(playerId);
        }
        room.players.set(playerId, player);
      }

      clients.set(ws, { roomCode: room.code, playerId });
      sendJson(ws, {
        type: 'joined',
        roomCode: room.code,
        playerId,
        isHost: room.hostId === playerId,
        state: buildRoomPayload(room, playerId)
      });
      broadcastRoom(room);
      broadcastEvent(room, { type: 'toast', message: `${player.avatar} ${player.name} csatlakozott!` });
      return;
    }

    const meta = clients.get(ws);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    if (!room) {
      sendJson(ws, { type: 'error', message: 'A szoba megszűnt.' });
      return;
    }
    const player = room.players.get(meta.playerId);
    if (!player) return;
    const isHost = meta.playerId === room.hostId;
    room.lastActivity = Date.now();

    if (type === 'update_settings' && isHost) {
      const s = msg.settings || {};
      if (['simultaneous', 'classic'].includes(s.mode)) room.settings.mode = s.mode;
      if (Array.isArray(s.decks) && s.decks.length > 0) room.settings.decks = s.decks.slice(0, 5);
      if ([6, 8, 10, 12, 15].includes(Number(s.targetCards))) room.settings.targetCards = Number(s.targetCards);
      if ([30, 45, 60, 90].includes(Number(s.roundDurationSec))) room.settings.roundDurationSec = Number(s.roundDurationSec);
      if (['host', 'everyone'].includes(s.speakerMode)) room.settings.speakerMode = s.speakerMode;
      if (typeof s.allowBonusGuess === 'boolean') room.settings.allowBonusGuess = s.allowBonusGuess;
      broadcastRoom(room);
      return;
    }

    if (type === 'add_custom_song' && isHost) {
      const song = msg.song;
      if (song && song.artist && song.title && Number.isFinite(Number(song.year))) {
        const year = Math.max(1930, Math.min(2026, parseInt(song.year, 10)));
        const custom = {
          id: `c_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          artist: String(song.artist).trim().slice(0, 80),
          title: String(song.title).trim().slice(0, 80),
          year,
          tags: ['custom'],
          directPreviewUrl: song.previewUrl || null,
          directPreviewExpiresAt: Date.now() + PREVIEW_CACHE_TTL_MS,
          artworkUrl: song.artworkUrl || '',
          source: song.source || 'custom',
          externalUrl: song.externalUrl || ''
        };
        room.customSongs.push(custom);
        if (room.phase !== 'lobby') {
          room.deckPool.unshift(custom);
        }
        broadcastRoom(room);
        broadcastEvent(room, { type: 'toast', message: `🎵 Hozzáadva a paklihoz: ${custom.artist} – ${custom.title}` });
      }
      return;
    }

    if (type === 'remove_custom_song' && isHost) {
      room.customSongs = room.customSongs.filter((s) => s.id !== msg.songId);
      broadcastRoom(room);
      return;
    }

    if (type === 'start_game' && isHost) {
      if (room.players.size < 1) return;
      await startGame(room);
      return;
    }

    if (type === 'next_round' && isHost) {
      await startNextRound(room);
      return;
    }

    if (type === 'restart_lobby' && isHost) {
      clearRoomTimer(room);
      room.phase = 'lobby';
      room.isPlaying = false;
      room.currentSong = null;
      room.currentAudio = null;
      room.lastReveal = null;
      room.winners = [];
      broadcastRoom(room);
      return;
    }

    if (type === 'toggle_playback' && isHost) {
      room.isPlaying = Boolean(msg.isPlaying);
      broadcastEvent(room, { type: 'playback', isPlaying: room.isPlaying });
      broadcastRoom(room);
      return;
    }

    if (type === 'replay_audio' && isHost) {
      room.isPlaying = true;
      room.audioSequence += 1;
      broadcastEvent(room, { type: 'replay', audioSequence: room.audioSequence });
      broadcastRoom(room);
      return;
    }

    if (type === 'reveal_now' && isHost) {
      revealRound(room);
      return;
    }

    if (type === 'skip_song' && isHost) {
      broadcastEvent(room, { type: 'toast', message: '⏭️ Másik dal következik...' });
      await startNextRound(room);
      return;
    }

    // Simultaneous mode: place card & update optional guesses (silent draft sync + optional early lock)
    if (type === 'submit_guess' && room.settings.mode === 'simultaneous' && room.phase === 'playing') {
      const existing = room.submissions[player.id] || {};
      const slotIndex =
        msg.slotIndex !== undefined && msg.slotIndex !== null
          ? Math.max(0, Math.min(player.timeline.length, parseInt(msg.slotIndex, 10)))
          : existing.slotIndex !== undefined
            ? existing.slotIndex
            : null;

      room.submissions[player.id] = {
        slotIndex,
        guessArtist: msg.guessArtist !== undefined ? String(msg.guessArtist).slice(0, 80) : existing.guessArtist || '',
        guessTitle: msg.guessTitle !== undefined ? String(msg.guessTitle).slice(0, 80) : existing.guessTitle || '',
        guessYear: msg.guessYear !== undefined ? String(msg.guessYear).replace(/\D/g, '').slice(0, 4) : existing.guessYear || '',
        confident: msg.confident !== undefined ? Boolean(msg.confident) && player.tokens >= 1 : Boolean(existing.confident),
        locked: msg.lock && slotIndex !== null ? true : Boolean(existing.locked)
      };

      // Avoid full-room re-render spam on silent text typing
      if (!msg.silent) {
        broadcastRoom(room);
      }

      // Auto-reveal if every connected player has clicked ready!
      if (msg.lock) {
        const connectedIds = [...room.players.values()].filter((p) => p.connected).map((p) => p.id);
        const allLocked = connectedIds.length > 0 && connectedIds.every((id) => room.submissions[id]?.locked);
        if (allLocked) {
          revealRound(room);
        }
      }
      return;
    }

    // Classic mode: active player places card & optionally locks in
    if (type === 'classic_place' && room.settings.mode === 'classic' && room.phase === 'playing' && meta.playerId === room.activePlayerId) {
      if (msg.slotIndex !== undefined && msg.slotIndex !== null) {
        room.activeSlotIndex = Math.max(0, Math.min(player.timeline.length, parseInt(msg.slotIndex, 10)));
      }
      if (msg.guessArtist !== undefined) room.activeGuessArtist = String(msg.guessArtist).slice(0, 80);
      if (msg.guessTitle !== undefined) room.activeGuessTitle = String(msg.guessTitle).slice(0, 80);

      if (msg.lock && room.activeSlotIndex !== null) {
        room.activeLocked = true;
        openClassicChallengeWindow(room);
        return;
      }
      if (!msg.silent) {
        broadcastRoom(room);
      }
      return;
    }

    // Classic mode: active player spends 1 token to swap/skip song
    if (type === 'classic_skip_token' && room.settings.mode === 'classic' && room.phase === 'playing' && meta.playerId === room.activePlayerId) {
      if (player.tokens < 1) {
        sendJson(ws, { type: 'error', message: 'Nincs elég zsetonod (1🪙 kell)!' });
        return;
      }
      player.tokens -= 1;
      broadcastEvent(room, { type: 'toast', message: `${player.avatar} ${player.name} 1🪙-ért másik dalt kért!` });
      await startNextRound(room);
      return;
    }

    // Spend 3 tokens to buy a free card (+100 pont) onto timeline!
    if (type === 'buy_card_token' && player.tokens >= 3 && (room.phase === 'playing' || room.phase === 'reveal')) {
      if (room.deckPool.length === 0) return;
      player.tokens -= 3;
      player.points = (player.points || 0) + 100;
      const bonusCard = pickInitialCard(room.deckPool);
      player.timeline = insertCardSorted(player.timeline, bonusCard);
      broadcastEvent(room, {
        type: 'toast',
        message: `🛍️ ${player.avatar} ${player.name} 3 zsetonért megvett egy +1 kártyát (${bonusCard.year})!`
      });
      const target = Number(room.settings.targetCards) || 8;
      if (player.timeline.length >= target) {
        room.phase = 'gameover';
        room.winners = getOrderedPlayers(room).slice(0, 3).map((p) => ({
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          cardCount: p.timeline.length,
          points: p.points || 0,
          tokens: p.tokens
        }));
      }
      broadcastRoom(room);
      return;
    }

    // Classic mode: challenge / steal ("HITSTER!")
    if (type === 'classic_challenge' && room.settings.mode === 'classic' && room.phase === 'challenge' && meta.playerId !== room.activePlayerId) {
      if (player.tokens < 1) {
        sendJson(ws, { type: 'error', message: 'A lopáshoz legalább 1 zseton kell!' });
        return;
      }
      const active = room.players.get(room.activePlayerId);
      if (!active) return;
      const slotIndex = Math.max(0, Math.min(active.timeline.length, parseInt(msg.slotIndex, 10)));
      if (slotIndex === room.activeSlotIndex) {
        sendJson(ws, { type: 'error', message: 'Válassz egy MÁSIK helyet, mint az aktív játékos!' });
        return;
      }
      const existing = room.challenges.find((c) => c.playerId === player.id);
      if (existing) {
        existing.slotIndex = slotIndex;
      } else {
        room.challenges.push({ playerId: player.id, slotIndex, createdAt: Date.now() });
        broadcastEvent(room, { type: 'toast', message: `⚡ ${player.avatar} ${player.name} HITSTER-t kiáltott!` });
      }
      broadcastRoom(room);
      return;
    }

    // Live party reaction emojis
    if (type === 'reaction') {
      const allowed = ['🔥', '😂', '😱', '🍻', '🪩', '🎉', '❤️', '👏'];
      const emoji = allowed.includes(msg.emoji) ? msg.emoji : '🎉';
      broadcastEvent(room, {
        type: 'reaction',
        emoji,
        name: player.name
      });
      return;
    }

    // Host kick player
    if (type === 'kick_player' && isHost && msg.playerId && msg.playerId !== room.hostId) {
      room.players.delete(msg.playerId);
      broadcastRoom(room);
      return;
    }
  });

  ws.on('close', () => {
    const meta = clients.get(ws);
    clients.delete(ws);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    if (!room) return;
    const player = room.players.get(meta.playerId);
    if (player) {
      player.connected = false;
    }
    // Check if host disconnected and promote another connected player after brief grace period
    if (meta.playerId === room.hostId) {
      setTimeout(() => {
        const currentHost = room.players.get(room.hostId);
        if (currentHost && !currentHost.connected) {
          const nextHost = [...room.players.values()].find((p) => p.connected);
          if (nextHost) {
            room.hostId = nextHost.id;
            broadcastEvent(room, { type: 'toast', message: `👑 ${nextHost.name} lett az új játékvezető!` });
            broadcastRoom(room);
          }
        }
      }, 15000);
    }
    broadcastRoom(room);
  });
});

// Keep mobile WebSockets alive
const heartbeatInterval = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 25000);

// Clean up stale rooms every 15 minutes
const cleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.lastActivity > ROOM_TTL_MS) {
      clearRoomTimer(room);
      rooms.delete(code);
    }
  }
}, 15 * 60 * 1000);

wss.on('close', () => {
  clearInterval(heartbeatInterval);
  clearInterval(cleanupInterval);
});

server.listen(PORT, HOST, () => {
  console.log(`SLÁGERIDŐ szerver elindult: http://localhost:${PORT}`);
});
