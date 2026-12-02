const mongoose = require('mongoose');

const globalCache = globalThis.__busgoMongoose || (globalThis.__busgoMongoose = {
  conn: null,
  promise: null,
  indexesReady: false
});

async function ensureIndexes() {
  if (globalCache.indexesReady) return;
  const User = require('../models/User');
  const Company = require('../models/Company');
  const Bus = require('../models/Bus');
  const Route = require('../models/Route');
  const Trip = require('../models/Trip');
  const Booking = require('../models/Booking');
  const SalesReport = require('../models/SalesReport');

  await Promise.all([
    User.init(),
    Company.init(),
    Bus.init(),
    Route.init(),
    Trip.init(),
    Booking.init(),
    SalesReport.init()
  ]);
  globalCache.indexesReady = true;
}

async function connectDB(uri) {
  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn;
  }

  const mongoUri = uri || process.env.MONGODB_URI || (
    process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
      ? ''
      : 'mongodb://127.0.0.1:27017/busgo'
  );

  if (!mongoUri) {
    throw new Error('MONGODB_URI environment variable is required in production.');
  }

  if (!globalCache.promise) {
    globalCache.promise = mongoose
      .connect(mongoUri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000
      })
      .then(async mongooseInstance => {
        await ensureIndexes();
        return mongooseInstance.connection;
      })
      .catch(err => {
        globalCache.promise = null;
        throw err;
      });
  }

  globalCache.conn = await globalCache.promise;
  return globalCache.conn;
}

module.exports = { connectDB, ensureIndexes };
