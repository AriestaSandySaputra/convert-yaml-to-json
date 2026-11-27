import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseConfig } from './src/parser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// POST /api/convert  body: { text: string, options?: { typeCast?: boolean, duplicate?: 'first'|'last' } }
app.post('/api/convert', (req, res) => {
  const { text, options } = req.body || {};
  if (typeof text !== 'string') {
    return res.status(400).json({ error: 'Field "text" wajib berupa string.' });
  }
  try {
    res.json(parseConfig(text, options));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`Config → JSON converter berjalan di http://localhost:${PORT}`);
});
