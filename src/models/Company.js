const mongoose = require('mongoose');

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended'],
      default: 'pending',
      index: true
    },
    ticketPrices: {
      Standard: { type: Number, default: 5, min: 0.01 },
      Student: { type: Number, default: 3, min: 0.01 },
      VIP: { type: Number, default: 8, min: 0.01 }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Company', companySchema);
