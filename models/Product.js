const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Nama produk wajib diisi'],
      trim: true,
      maxlength: [100, 'Nama maksimal 100 karakter']
    },
    description: {
      type: String,
      required: [true, 'Deskripsi wajib diisi']
    },
    category: {
      type: String,
      required: [true, 'Kategori wajib diisi'],
      enum: ['Vitamin', 'Supplement', 'Medicine', 'Medical Equipment', 'Other']
    },
    price: {
      type: Number,
      required: [true, 'Harga wajib diisi'],
      min: [0, 'Harga harus positif']
    },
    stock: {
      type: Number,
      required: [true, 'Stock wajib diisi'],
      min: [0, 'Stock tidak boleh negatif'],
      default: 0
    },
    manufacturer: {
      type: String,
      required: [true, 'Manufacturer wajib diisi']
    },
    imageUrl: {
      type: String,
      default: '/images/default-product.jpg'
    },
    // Field khusus untuk Kemenkes integration
    kemenkesId: {
      type: String,
      unique: true,
      sparse: true
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

// Index untuk search & filter
productSchema.index({ name: 'text', description: 'text' });
productSchema.index({ category: 1, price: 1 });

module.exports = mongoose.model('Product', productSchema);