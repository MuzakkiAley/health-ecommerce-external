const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');

const aiController = require('../controllers/aiController');
const kemenkesService = require('../services/kemenkesService');
const midtransService = require('../services/midtransService');
const { authenticateToken } = require('../middleware/auth');
const { authorizeRole } = require('../middleware/authorize');

// ===============================
// CHALLENGE #5: Dynamic Rate Limit per Role
// ===============================
const createAILimiter = (role) => {
  const limits = { admin: 10000, premium: 50, user: 10 };
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: limits[role] || 10,
    message: { success: false, message: 'Terlalu banyak request AI. Coba lagi nanti.' }
  });
};

const dynamicAILimiter = (req, res, next) => {
  const role = req.user?.role || 'user';
  const limiter = createAILimiter(role);
  return limiter(req, res, next);
};

// ==========================================
// AI Chatbot Routes
// ==========================================
router.post('/ai/ask', authenticateToken, dynamicAILimiter, aiController.askAI);
router.delete('/ai/session/:sessionId', authenticateToken, aiController.clearSession);
router.post('/ai/cache/clear', authenticateToken, authorizeRole('admin'), aiController.clearCache);

// ==========================================
// Kemenkes Routes
// ==========================================
router.get('/kemenkes/medications', authenticateToken, async (req, res) => {
  try {
    const { search, limit } = req.query;
    const result = await kemenkesService.getMedications(search, limit);
    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal mengambil data Kemenkes.' });
  }
});

router.post('/kemenkes/sync', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const result = await kemenkesService.syncToDatabase();
    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Sinkronisasi gagal.' });
  }
});

// ==========================================
// Payment Routes
// ==========================================
router.post('/payment/create', authenticateToken, async (req, res) => {
  try {
    const { items } = req.body;
    if (!items || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Items wajib diisi.' });
    }

    const amount = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const orderId = `ORDER-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const result = await midtransService.createTransaction({
      orderId,
      amount,
      customerName: req.user.name,
      customerEmail: req.user.email,
      customerPhone: req.user.phone || '08123456789',
      items
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal membuat pembayaran.' });
  }
});

router.post('/payment/webhook', async (req, res) => {
  try {
    const notification = req.body;
    const result = midtransService.handleNotification(notification);
    res.json(result);
  } catch (error) {
    res.json({ success: false, message: 'Webhook gagal diproses.' });
  }
});

module.exports = router;