import express from 'express';
import multer from 'multer';
import { getProviderStatus } from '../config.js';
import {
  commitParsedAction,
  deleteCustomer,
  deleteProduct,
  deleteTransaction,
  getShopSnapshot,
  resetDemoData,
  updateCustomer,
  updateProduct,
  updateTransaction,
} from '../db.js';
import { parseShopCommand } from '../parser/index.js';
import { transcribeAudio } from '../voice/stt.js';
import { synthesizeSpeech } from '../voice/tts.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

router.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'shopdesk' });
});

router.get('/status', (_req, res) => {
  res.json({
    providers: getProviderStatus(),
    snapshot: getShopSnapshot(),
  });
});

router.get('/snapshot', (_req, res) => {
  res.json(getShopSnapshot());
});

router.post('/stt', upload.single('audio'), async (req, res) => {
  try {
    const language = req.body?.language || 'en';
    const result = await transcribeAudio(req.file, language);
    res.json(result);
  } catch (err) {
    res.status(502).json({
      ok: false,
      fallbackRequired: true,
      message: err.message || 'STT provider error — use browser mic or sample triggers.',
    });
  }
});

router.post('/parse', async (req, res) => {
  try {
    const { transcript, language = 'en' } = req.body || {};
    if (!transcript || !String(transcript).trim()) {
      return res.status(400).json({ error: 'Transcript is required.' });
    }
    const parsed = await parseShopCommand(String(transcript).trim(), language);
    return res.json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to parse command.' });
  }
});

router.post('/commit', (req, res) => {
  try {
    const result = commitParsedAction(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to commit transaction.' });
  }
});

router.post('/tts', async (req, res) => {
  try {
    const { text, language = 'en' } = req.body || {};
    if (!text) return res.status(400).json({ ok: false, message: 'Text is required.' });
    const result = await synthesizeSpeech(String(text), language);
    return res.json(result);
  } catch (err) {
    return res.json({
      ok: false,
      fallback: 'browser',
      message: err.message || 'TTS error — using browser speech synthesis.',
    });
  }
});

router.post('/reset', (_req, res) => {
  const snapshot = resetDemoData();
  res.json({ ok: true, snapshot });
});

router.patch('/transactions/:id', (req, res) => {
  try {
    const result = updateTransaction(Number(req.params.id), req.body || {});
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to update record.' });
  }
});

router.delete('/transactions/:id', (req, res) => {
  try {
    const result = deleteTransaction(Number(req.params.id));
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to delete record.' });
  }
});

router.patch('/customers/:id', (req, res) => {
  try {
    res.json(updateCustomer(Number(req.params.id), req.body || {}));
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to update customer.' });
  }
});

router.delete('/customers/:id', (req, res) => {
  try {
    res.json(deleteCustomer(Number(req.params.id)));
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to delete customer.' });
  }
});

router.patch('/products/:id', (req, res) => {
  try {
    res.json(updateProduct(Number(req.params.id), req.body || {}));
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to update product.' });
  }
});

router.delete('/products/:id', (req, res) => {
  try {
    res.json(deleteProduct(Number(req.params.id)));
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to delete product.' });
  }
});

export default router;

