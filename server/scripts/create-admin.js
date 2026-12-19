import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB, closeDB } from '../src/db.js';
import { User } from '../src/models/index.js';

/**
 * Create or promote the initial admin account.
 *
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-long-password' npm run create-admin
 *   ... npm run create-admin -- --reset-password
 *
 * Safe to re-run: it never deletes content or duplicates accounts, and it
 * never prints the password.
 */
async function main() {
  const email = String(process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = String(process.env.ADMIN_PASSWORD || '');
  const name = String(process.env.ADMIN_NAME || 'Admin').trim();
  const resetPassword = process.argv.includes('--reset-password');

  if (!email) {
    console.error('[admin] ADMIN_EMAIL is required.');
    process.exit(1);
  }
  if (password.length < 10 || password === 'ChangeMe123!') {
    console.error('[admin] ADMIN_PASSWORD must be set to at least 10 characters and must not be the sample password.');
    process.exit(1);
  }

  await connectDB();
  try {
    const existing = await User.findOne({ email }).select('+password');
    if (existing) {
      existing.role = 'superadmin';
      existing.active = true;
      if (resetPassword || !existing.password) {
        existing.password = await bcrypt.hash(password, 12);
      }
      await existing.save();
      console.log(`[admin] ${resetPassword ? 'password reset for' : 'updated'} existing admin ${email}`);
    } else {
      await User.create({ name, email, password: await bcrypt.hash(password, 12), role: 'superadmin', active: true });
      console.log(`[admin] created admin ${email}`);
    }
  } finally {
    await closeDB();
  }
}

main().catch(async (err) => {
  console.error('[admin] failed:', err.message);
  await closeDB().catch(() => {});
  process.exit(1);
});
