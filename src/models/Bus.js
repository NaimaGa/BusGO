const mongoose = require('mongoose');

const busSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true },
    plateNumber: { type: String, required: true, trim: true },
    busType: { type: String, enum: ['Standard', 'Comfort', 'VIP'], default: 'Standard' },
    seatCount: { type: Number, required: true, min: 4, max: 60 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

busSchema.index({ companyId: 1, plateNumber: 1 }, { unique: true });

module.exports = mongoose.model('Bus', busSchema);
