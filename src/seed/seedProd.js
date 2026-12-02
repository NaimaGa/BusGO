require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const { seedCatalog, generateSecurePassword } = require('./seedData');

async function run() {
  const ownerEmail = String(process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const ownerPassword = String(process.env.SUPER_ADMIN_PASSWORD || '');
  const companyPassword = String(process.env.COMPANY_ADMIN_PASSWORD || '');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail) || ownerEmail === 'admin@busgo.com') {
    throw new Error('Set SUPER_ADMIN_EMAIL to your private admin email address (not admin@busgo.com or a placeholder).');
  }
  if (ownerPassword.length < 10 || ownerPassword === 'Admin123' || /your_strong_password/i.test(ownerPassword)) {
    throw new Error('Set a strong SUPER_ADMIN_PASSWORD (min 10 chars, not Admin123 or a placeholder).');
  }
  if (companyPassword && (companyPassword.length < 10 || companyPassword === 'Company123')) {
    throw new Error('COMPANY_ADMIN_PASSWORD must be at least 10 characters and not Company123.');
  }

  await connectDB();
  const seeded = await seedCatalog({
    ownerEmail,
    ownerPassword,
    getCompanyPassword: () => companyPassword || generateSecurePassword(),
    includeDemoPassenger: false
  });

  console.log(
    seeded
      ? `Production catalog seeded with Super Admin ${ownerEmail}.`
      : `Super Admin verified (${ownerEmail}); existing companies preserved.`
  );
}

run()
  .catch(err => {
    console.error('Production seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect().catch(() => {}));
