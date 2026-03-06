const express = require('express');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3002;

app.use(express.json());

const gameBrainClient = axios.create({
  baseURL: 'https://api.gamebrain.co/v1',
  timeout: 8000,
  headers: {
    'x-api-key': process.env.GAMEBRAIN_API_KEY || '',
    'Content-Type': 'application/json',
  },
});

function normalizeGame(raw) {
  const rating = raw.gbs ?? raw.score ?? raw.rating ?? raw.metacritic ?? null;
  return {
    id: raw.id,
    name: raw.name || raw.title || 'Sin título',
    slug: raw.slug || '',
    description: raw.description || raw.summary || '',
    coverImage: raw.cover_image || raw.background_image || raw.image || raw.thumbnail || null,
    rating: typeof rating === 'number' ? rating : null,
    genres: (raw.genres || []).map((g) => (typeof g === 'string' ? g : g.name || g)),
    platforms: (raw.platforms || []).map((p) => (typeof p === 'string' ? p : p.name || p)),
    releaseDate: raw.release_date || raw.released || null,
    developer: raw.developer || null,
  };
}

app.get('/health', (_req, res) => {
  res.json({ service: 'games-service', status: 'ok', port: PORT });
});

app.get('/games', async (req, res) => {
  const { query = '*', limit = 20, genre, platform } = req.query;
  try {
    const params = { query, limit };
    if (genre) params.genre = genre;
    if (platform) params.platform = platform;
    const { data } = await gameBrainClient.get('/games', { params });
    if (data.results?.[0]) console.log('[GAMES-SERVICE] Sample raw fields:', Object.keys(data.results[0]));
    const games = (data.results || data.games || data || []).map(normalizeGame);
    res.json({ success: true, count: games.length, data: games });
  } catch (err) {
    console.error('[GAMES-SERVICE] Error:', err.message);
    res.status(err.response?.status || 500).json({ success: false, error: err.response?.data?.message || err.message });
  }
});

app.get('/games/suggestions', async (req, res) => {
  const { query = '', limit = 5 } = req.query;
  try {
    const { data } = await gameBrainClient.get('/games/suggestions', { params: { query, limit } });
    res.json({ success: true, data: data || [] });
  } catch (err) {
    res.status(err.response?.status || 500).json({ success: false, error: err.message });
  }
});

app.get('/games/:id/similar', async (req, res) => {
  try {
    const { data } = await gameBrainClient.get(`/games/${req.params.id}/similar`);
    const games = (data.results || data || []).map(normalizeGame);
    res.json({ success: true, count: games.length, data: games });
  } catch (err) {
    res.status(err.response?.status || 500).json({ success: false, error: err.message });
  }
});

app.get('/games/:id', async (req, res) => {
  try {
    const { data } = await gameBrainClient.get(`/games/${req.params.id}`);
    res.json({ success: true, data: normalizeGame(data) });
  } catch (err) {
    res.status(err.response?.status || 500).json({ success: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`✅ [GAMES SERVICE] corriendo en http://localhost:${PORT}`);
  if (!process.env.GAMEBRAIN_API_KEY) console.warn('  GAMEBRAIN_API_KEY no configurada');
});
