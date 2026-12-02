const mongoose = require('mongoose');

const tripSchema = new mongoose.Schema(
  {
    tripCode: { type: String, required: true, unique: true, trim: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    busId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bus', required: true },
    routeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Route', required: true },
    operatorName: { type: String, required: true, trim: true },
    from: { type: String, required: true, trim: true },
    to: { type: String, required: true, trim: true },
    departureTime: { type: String, required: true, trim: true },
    arrivalTime: { type: String, required: true, trim: true },
    duration: { type: String, trim: true, default: 'Scheduled' },
    seatCount: { type: Number, required: true, min: 4, max: 60 },
    busType: { type: String, enum: ['Standard', 'Comfort', 'VIP'], default: 'Standard' },
    image: { type: String, trim: true, default: 'assets/bus.png' },
    prices: {
      Standard: { type: Number, required: true, min: 0.01, default: 5 },
      Student: { type: Number, required: true, min: 0.01, default: 3 },
      VIP: { type: Number, required: true, min: 0.01, default: 8 }
    },
    status: { type: String, enum: ['scheduled', 'cancelled'], default: 'scheduled' }
  },
  { timestamps: true }
);

tripSchema.index({ from: 1, to: 1, status: 1 });

module.exports = mongoose.model('Trip', tripSchema);
