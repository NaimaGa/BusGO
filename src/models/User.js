const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['owner', 'admin', 'passenger'], required: true, default: 'passenger' },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    phone: { type: String, trim: true, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
