const { GoogleGenerativeAI } = require('@google/generative-ai');
const Product = require('../models/Product');

class AIService {
  constructor() {
    this.apiKey = process.env.GOOGLE_AI_API_KEY;
    this.modelName = process.env.GOOGLE_AI_MODEL || 'gemini-2.5-flash';
    this.cache = new Map();
    this.CACHE_TTL = 60 * 60 * 1000; // 1 jam

    // ===============================
    // CHALLENGE #2: Conversation History
    // ===============================
    this.conversationHistory = new Map(); // sessionId → history[]

    if (!this.apiKey || this.apiKey === 'AIza...your-key-here') {
      console.warn('⚠️  GOOGLE_AI_API_KEY belum diset. AI tidak akan berfungsi.');
      this.genAI = null;
    } else {
      this.genAI = new GoogleGenerativeAI(this.apiKey);
      console.log(`✅ Gemini AI initialized dengan model: ${this.modelName}`);
    }
  }

  // ===============================
  // MAIN: Get Health Recommendation
  // ===============================
  async getHealthRecommendation(userQuestion, sessionId = null) {
    if (!this.genAI) {
      return {
        success: false,
        message: 'AI service belum dikonfigurasi. Tambahkan GOOGLE_AI_API_KEY di .env',
        fallback: 'Silakan hubungi customer service kami.'
      };
    }

    try {
      // Check cache (skip jika ada sessionId — conversation mode)
      if (!sessionId) {
        const cacheKey = userQuestion.toLowerCase().trim();
        const cached = this.cache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
          console.log('📦 Returning cached AI response');
          return { ...cached.data, cached: true };
        }
      }

      // Fetch produk dari database
      const products = await Product.find({ isActive: true })
        .select('name category price description manufacturer')
        .limit(30);

      if (products.length === 0) {
        return { success: false, message: 'Tidak ada produk tersedia di database.' };
      }

      // Build product context
      const productList = products
        .map(p =>
          `- ${p.name} (${p.category}): ${p.description || 'Produk kesehatan'}. Harga: Rp${p.price.toLocaleString('id-ID')}. Dari: ${p.manufacturer}`
        )
        .join('\n');

      // ===============================
      // CHALLENGE #2: Multi-turn conversation
      // ===============================
      let conversationContext = '';
      if (sessionId && this.conversationHistory.has(sessionId)) {
        const history = this.conversationHistory.get(sessionId);
        conversationContext = '\nRIWAYAT PERCAKAPAN SEBELUMNYA:\n' +
          history.map(h => `User: ${h.question}\nHealthBot: ${h.answer}`).join('\n\n') +
          '\n';
      }

      // Build prompt
      const prompt = `Kamu adalah asisten apotek digital bernama "HealthBot" untuk Health E-Commerce.

PRODUK TERSEDIA:
${productList}
${conversationContext}
PERTANYAAN USER SEKARANG: "${userQuestion}"

INSTRUKSI:
1. Jawab dalam Bahasa Indonesia yang ramah dan natural
2. Rekomendasikan maksimal 3 produk yang paling relevan
3. Jelaskan KENAPA produk tersebut cocok untuk kondisi user
4. Sebutkan nama produk PERSIS seperti di list produk
5. Jika ada riwayat percakapan, pertimbangkan konteks sebelumnya
6. Tambahkan disclaimer singkat untuk konsultasi dokter
7. Format jawaban natural, bukan bullet points

JAWABAN:`;

      // Call Gemini API
      const model = this.genAI.getGenerativeModel({ model: this.modelName });
      const sdkResult = await model.generateContent(prompt);
      const response = await sdkResult.response;
      const aiAnswer = response.text();

      // Extract recommended products
      const recommendations = this.extractRecommendations(aiAnswer, products);

      const result = {
        success: true,
        answer: aiAnswer,
        recommendedProducts: recommendations,
        totalAvailable: products.length,
        sessionId,
        timestamp: new Date()
      };

      // Simpan ke conversation history
      if (sessionId) {
        if (!this.conversationHistory.has(sessionId)) {
          this.conversationHistory.set(sessionId, []);
        }
        const history = this.conversationHistory.get(sessionId);
        history.push({ question: userQuestion, answer: aiAnswer });
        // Batasi history 10 pesan terakhir
        if (history.length > 10) history.shift();
      }

      // Cache jika bukan conversation mode
      if (!sessionId) {
        const cacheKey = userQuestion.toLowerCase().trim();
        this.cache.set(cacheKey, { data: result, timestamp: Date.now() });
      }

      return result;

    } catch (error) {
      console.error('❌ Gemini AI Error:', error.message);
      return {
        success: false,
        message: 'AI service sedang tidak tersedia.',
        fallback: 'Silakan browse produk kami atau hubungi customer service.',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      };
    }
  }

  extractRecommendations(aiText, products) {
    const recommendations = [];
    products.forEach(product => {
      if (aiText.toLowerCase().includes(product.name.toLowerCase())) {
        recommendations.push({
          id: product._id,
          name: product.name,
          category: product.category,
          price: product.price,
          description: product.description
        });
      }
    });
    return recommendations.slice(0, 3);
  }

  // ===============================
  // CHALLENGE #5: Dynamic Rate Limit check
  // ===============================
  getRateLimitByRole(role) {
    const limits = {
      admin: null,      // unlimited
      premium: 50,      // 50 per 15 menit
      user: 10          // 10 per 15 menit
    };
    return limits[role] ?? 10;
  }

  clearCache() {
    this.cache.clear();
    console.log('🧹 AI cache cleared');
  }

  clearSession(sessionId) {
    this.conversationHistory.delete(sessionId);
    console.log(`🧹 Session ${sessionId} cleared`);
  }
}

module.exports = new AIService();