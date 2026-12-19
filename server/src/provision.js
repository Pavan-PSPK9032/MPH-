import bcrypt from 'bcryptjs';
import { User } from './models/index.js';
import { audit, normaliseEmail, strongPassword, validEmail } from './security.js';

const DEFAULT_SUPER_ADMIN_EMAIL = 'admin@mph.com';

/**
 * Securely provision the initial Super Admin from deployment secrets only.
 * The password is never written to source, logs or API responses. This is
 * idempotent: existing accounts are never deleted and passwords are never
 * silently overwritten.
 */
export async function provisionSuperAdmin() {
  const email = normaliseEmail(process.env.ADMIN_EMAIL || DEFAULT_SUPER_ADMIN_EMAIL);
  const password = String(process.env.ADMIN_PASSWORD || '');

  if (!validEmail(email)) {
    console.error('[admin] ADMIN_EMAIL is not a valid email address; Super Admin was not provisioned.');
    return;
  }
  if (!strongPassword(password)) {
    console.error('[admin] ADMIN_PASSWORD is missing or too weak; Super Admin was not provisioned.');
    return;
  }

  const existing = await User.findOne({ email }).select('+password');
  if (existing) {
    if (existing.role !== 'superadmin') {
      existing.role = 'superadmin';
      existing.active = true;
      await existing.save({ validateBeforeSave: false });
      console.log(`[admin] promoted ${email} to Super Admin`);
    }
    return;
  }

  // Never create additional privileged accounts in an established database.
  if (await User.countDocuments({ role: 'superadmin' })) {
    console.warn(`[admin] a Super Admin already exists; ${email} was not created.`);
    return;
  }

  await User.create({
    name: 'Super Admin',
    email,
    password: await bcrypt.hash(password, 12),
    role: 'superadmin',
    active: true
  });
  console.log(`[admin] provisioned Super Admin ${email}`);
  await audit(null, 'superadmin.provisioned', { resource: 'users', detail: `Provisioned ${email}` });
}
