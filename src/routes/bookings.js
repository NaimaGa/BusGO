const crypto = require('node:crypto');
const express = require('express');
const Trip = require('../models/Trip');
const Company = require('../models/Company');
const Booking = require('../models/Booking');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireRole('passenger'));

function isValidSeatForBus(seat, seatCount) {
  const match = /^([A-Z])([1-4])$/.exec(seat);
  if (!match) return false;
  const row = match[1].charCodeAt(0) - 65;
  const col = Number(match[2]);
  const seatIndex = row * 4 + col;
  return row >= 0 && seatIndex >= 1 && seatIndex <= seatCount;
}

function serializeBooking(b) {
  return {
    id: b._id.toString(),
    ref: b.ref,
    tripId: b.tripId.toString(),
    companyId: b.companyId.toString(),
    operator: b.operatorName,
    from: b.from,
    to: b.to,
    time: b.departureTime,
    date: b.travelDate,
    seat: b.seat,
    type: b.ticketType,
    price: b.price,
    passenger: b.passengerName,
    phone: b.passengerPhone,
    method: b.paymentMethod,
    status: b.status,
    checkedIn: b.checkedIn,
    createdAt: b.createdAt
  };
}

router.get('/', async (req, res, next) => {
  try {
    const bookings = await Booking.find({ passengerId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ bookings: bookings.map(serializeBooking) });
  } catch (err) {
    next(err);
  }
});

router.get('/:ref', async (req, res, next) => {
  try {
    const ref = String(req.params.ref || '').trim().toUpperCase();
    const booking = await Booking.findOne({ ref, passengerId: req.user._id }).lean();
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    return res.json({ booking: serializeBooking(booking) });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const tripId = String(req.body?.tripId || '').trim();
    const travelDate = String(req.body?.date || req.body?.travelDate || '').trim();
    const seat = String(req.body?.seat || '').trim().toUpperCase();
    const ticketType = String(req.body?.type || req.body?.ticketType || '').trim();
    const passengerName = String(req.body?.passenger || req.body?.passengerName || '').trim();
    const passengerPhone = String(req.body?.phone || req.body?.passengerPhone || '').trim();
    const paymentMethod = String(req.body?.method || req.body?.paymentMethod || 'ZAAD').trim();

    if (!tripId || !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
      return res.status(400).json({ error: 'Trip and valid travel date (YYYY-MM-DD) are required.' });
    }
    if (!['Standard', 'Student', 'VIP'].includes(ticketType)) {
      return res.status(400).json({ error: 'Invalid ticket category.' });
    }
    if (passengerName.length < 2 || passengerPhone.length < 6) {
      return res.status(400).json({ error: 'Please enter valid passenger information.' });
    }
    if (!['ZAAD', 'eDahab', 'Demo card'].includes(paymentMethod)) {
      return res.status(400).json({ error: 'Invalid payment method.' });
    }

    const trip = await Trip.findById(tripId).lean();
    if (!trip || trip.status !== 'scheduled') {
      return res.status(404).json({ error: 'Selected trip is not available.' });
    }

    const company = await Company.findById(trip.companyId).select('status name').lean();
    if (!company || company.status !== 'approved') {
      return res.status(403).json({ error: 'Transport company is not currently approved.' });
    }

    if (!isValidSeatForBus(seat, trip.seatCount)) {
      return res.status(400).json({ error: 'Selected seat is invalid for this bus.' });
    }

    const price = Number(trip.prices?.[ticketType]);
    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ error: 'Trip fare configuration is invalid.' });
    }

    const ref = `BG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const booking = await Booking.create({
      ref,
      passengerId: req.user._id,
      companyId: trip.companyId,
      tripId: trip._id,
      operatorName: trip.operatorName,
      from: trip.from,
      to: trip.to,
      departureTime: trip.departureTime,
      travelDate,
      seat,
      ticketType,
      price,
      passengerName,
      passengerPhone,
      paymentMethod,
      status: 'Confirmed',
      checkedIn: false
    });

    return res.status(201).json({ booking: serializeBooking(booking) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'That seat has been reserved. Please choose another.' });
    }
    return next(err);
  }
});

router.patch('/:ref/cancel', async (req, res, next) => {
  try {
    const ref = String(req.params.ref || '').trim().toUpperCase();
    const booking = await Booking.findOne({ ref, passengerId: req.user._id });
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (booking.status === 'Cancelled') {
      return res.status(400).json({ error: 'Booking is already cancelled.' });
    }
    booking.status = 'Cancelled';
    await booking.save();
    return res.json({ booking: serializeBooking(booking) });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
