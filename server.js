require('dotenv').config();
const { connectDB } = require('./src/config/db');
const { seedDatabase } = require('./src/seed/seedData');
const { createApp } = require('./src/app');

const PORT = Number(process.env.PORT || 3000);

async function start() {
  await connectDB();
  if (process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1') {
    await seedDatabase();
  }
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`BusGo server listening on http://localhost:${PORT}`);
  });
}

start().catch(err => {
  console.error('Failed to start BusGo server:', err);
  process.exit(1);
});
