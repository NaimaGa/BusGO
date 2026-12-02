const mongoose = require('mongoose');

const salesReportSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, unique: true },
    total: { type: Number, required: true, min: 0, default: 10 },
    revenue: { type: Number, required: true, min: 0, default: 54 },
    luggage: { type: Number, required: true, min: 0, default: 120 },
    prices: {
      type: [Number],
      default: [5, 3, 8]
    },
    allowances: {
      type: [Number],
      default: [10, 5, 20]
    },
    breakdown: {
      standard: { type: Number, default: 2 },
      student: { type: Number, default: 4 },
      vip: { type: Number, default: 4 }
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('SalesReport', salesReportSchema);
