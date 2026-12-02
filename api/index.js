require('dotenv').config();
const { connectDB } = require('../src/config/db');
const { createApp } = require('../src/app');

const app = createApp();

module.exports = async (req, res) => {
  try {
    await connectDB();
    return app(req, res);
  } catch (err) {
    console.error('Serverless request failed:', err);
    return res.status(500).json({ error: 'Database connection failed.' });
  }
};
