const mongoose = require('mongoose');

const routeSchema = new mongoose.Schema(
  {
    from: { type: String, required: true, trim: true },
    to: { type: String, required: true, trim: true },
    estimatedDuration: { type: String, trim: true, default: 'Scheduled' },
    image: { type: String, trim: true, default: 'assets/bus.png' }
  },
  { timestamps: true }
);

routeSchema.index({ from: 1, to: 1 }, { unique: true });

module.exports = mongoose.model('Route', routeSchema);
