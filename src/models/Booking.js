const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    ref: { type: String, required: true, unique: true, trim: true },
    passengerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    tripId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', required: true, index: true },
    operatorName: { type: String, required: true, trim: true },
    from: { type: String, required: true, trim: true },
    to: { type: String, required: true, trim: true },
    departureTime: { type: String, required: true, trim: true },
    travelDate: { type: String, required: true, trim: true },
    seat: { type: String, required: true, trim: true, uppercase: true },
    ticketType: { type: String, enum: ['Standard', 'Student', 'VIP'], required: true },
    price: { type: Number, required: true, min: 0 },
    passengerName: { type: String, required: true, trim: true },
    passengerPhone: { type: String, required: true, trim: true },
    paymentMethod: { type: String, enum: ['ZAAD', 'eDahab', 'Demo card'], default: 'ZAAD' },
    status: { type: String, enum: ['Confirmed', 'Cancelled'], default: 'Confirmed' },
    checkedIn: { type: Boolean, default: false }
  },
  { timestamps: true }
);

// Atomic concurrency guard: only one confirmed booking can hold a seat on a given trip & travel date.
bookingSchema.index(
  { tripId: 1, travelDate: 1, seat: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'Confirmed' }
  }
);

module.exports = mongoose.model('Booking', bookingSchema);
