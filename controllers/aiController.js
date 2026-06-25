const aiService = require('../services/aiService');

// ===============================
// Self Practice: POST /api/chatbot/ask
// ===============================
exports.askAI = async (req, res) => {
  try {
    const { question, sessionId } = req.body;

    // Validasi input
    if (!question || question.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Question wajib diisi.'
      });
    }

    if (question.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Question terlalu pendek, minimal 3 karakter.'
      });
    }

    if (question.trim().length > 500) {
      return res.status(400).json({
        success: false,
        message: 'Question terlalu panjang, maksimal 500 karakter.'
      });
    }

    console.log(`🤖 AI Question dari ${req.user?.email || 'guest'}: "${question}"`);

    // Call AI service (dengan optional sessionId untuk multi-turn)
    const result = await aiService.getHealthRecommendation(
      question.trim(),
      sessionId || null
    );

    if (!result.success) {
      return res.status(503).json(result);
    }

    res.json(result);

  } catch (error) {
    console.error('❌ AI Controller Error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Gagal memproses permintaan AI.'
    });
  }
};

// ===============================
// CHALLENGE #2: Clear conversation session
// ===============================
exports.clearSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    aiService.clearSession(sessionId);
    res.json({ success: true, message: `Session ${sessionId} berhasil dihapus.` });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal menghapus session.' });
  }
};

// Clear AI cache (admin only)
exports.clearCache = async (req, res) => {
  try {
    aiService.clearCache();
    res.json({ success: true, message: 'AI cache berhasil dibersihkan.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Gagal membersihkan cache.' });
  }
};