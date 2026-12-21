import { execSync } from 'node:child_process';
import readline from 'node:readline';
import bcrypt from 'bcryptjs';
import pool, { closeDbPool } from './src/config/db.js';

const TARGET_EMAIL = 'aarav.admin@example.local';

function promptHidden(promptText) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    process.stdout.write(promptText);
    try {
      execSync('stty -echo', { stdio: 'inherit' });
    } catch {
      // Fallback if stty is unavailable
    }

    rl.question('', (answer) => {
      try {
        execSync('stty echo', { stdio: 'inherit' });
      } catch {
        // Ignore
      }
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function main() {
  try {
    const password = await promptHidden(`Enter new password for ${TARGET_EMAIL} (min 8 chars): `);
    if (!password || password.length < 8) {
      console.error('Error: Password must be at least 8 characters long.');
      process.exitCode = 1;
      return;
    }

    const confirm = await promptHidden('Confirm new password: ');
    if (password !== confirm) {
      console.error('Error: Passwords do not match.');
      process.exitCode = 1;
      return;
    }

    const hash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      'UPDATE users SET password_hash = ? WHERE email = ?',
      [hash, TARGET_EMAIL]
    );

    if (result.affectedRows === 0) {
      console.error(`Error: Account ${TARGET_EMAIL} not found.`);
      process.exitCode = 1;
      return;
    }

    const [rows] = await pool.query(
      `SELECT u.id, u.email, u.is_active, r.name AS role
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       WHERE u.email = ? LIMIT 1`,
      [TARGET_EMAIL]
    );

    const user = rows[0];
    console.log(
      `Success! Updated password for ${user.email} (id=${user.id}, role=${user.role}, is_active=${Boolean(user.is_active)}).`
    );
  } finally {
    await closeDbPool();
  }
}

main();
