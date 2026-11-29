import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { config } from './config.js';
import { getDb } from './db.js';
import apiRouter from './routes/api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '..', 'client', 'dist');

getDb();

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use('/api', apiRouter);

if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.send('ShopDesk API is running. Build client/ or run Vite dev server.');
  });
}

app.listen(config.port, '0.0.0.0', () => {
  console.log(`ShopDesk server listening on http://0.0.0.0:${config.port}`);
});

