const express = require('express');
const Company = require('../models/Company');
const Route = require('../models/Route');
const Trip = require('../models/Trip');
const Booking = require('../models/Booking');

const router = express.Router();

router.get('/companies', async (req, res, next) => {
  try {
    const companies = await Company.find({ status: 'approved' })
      .select('name status ticketPrices')
      .sort({ name: 1 })
      .lean();
    res.json({
      companies: companies.map(c => ({
        id: c._id.toString(),
        name: c.name,
        status: c.status,
        ticketPrices: c.ticketPrices
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.get('/routes', async (req, res, next) => {
  try {
    const routes = await Route.find().sort({ from: 1, to: 1 }).lean();
    res.json({
      routes: routes.map(r => ({
        id: r._id.toString(),
        from: r.from,
        to: r.to,
        estimatedDuration: r.estimatedDuration,
        image: r.image
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.get('/trips', async (req, res, next) => {
  try {
    const approvedCompanies = await Company.find({ status: 'approved' }).select('_id name').lean();
    const approvedIds = approvedCompanies.map(c => c._id);

    const filter = {
      status: 'scheduled',
      companyId: { $in: approvedIds }
    };
    if (req.query.from) filter.from = String(req.query.from).trim();
    if (req.query.to) filter.to = String(req.query.to).trim();
    if (req.query.company) filter.operatorName = String(req.query.company).trim();

    const trips = await Trip.find(filter).sort({ departureTime: 1 }).lean();
    res.json({
      trips: trips.map(t => ({
        id: t._id.toString(),
        tripCode: t.tripCode,
        companyId: t.companyId.toString(),
        operator: t.operatorName,
        from: t.from,
        to: t.to,
        time: t.departureTime,
        arrival: t.arrivalTime,
        duration: t.duration,
        seats: t.seatCount,
        type: t.busType,
        image: t.image,
        prices: t.prices
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.get('/trips/:tripId/seats', async (req, res, next) => {
  try {
    const date = String(req.query.date || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Valid travel date (YYYY-MM-DD) is required.' });
    }

    const trip = await Trip.findById(req.params.tripId).lean();
    if (!trip || trip.status !== 'scheduled') {
      return res.status(404).json({ error: 'Trip not found.' });
    }

    const company = await Company.findById(trip.companyId).select('status').lean();
    if (!company || company.status !== 'approved') {
      return res.status(404).json({ error: 'Trip is not available.' });
    }

    const activeBookings = await Booking.find({
      tripId: trip._id,
      travelDate: date,
      status: { $ne: 'Cancelled' }
    })
      .select('seat')
      .lean();

    return res.json({
      seatCount: trip.seatCount,
      bookedSeats: activeBookings.map(b => b.seat)
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
