#!/usr/bin/env node
/**
 * Secure Admin User Creation Helper
 * Generates a PBKDF2-SHA256 password hash compatible with Cloudflare Workers Web Crypto API
 * and outputs the SQL statement to insert an administrator into Cloudflare D1.
 *
 * Usage:
 *   node scripts/create-admin.mjs --email admin@smokeys.com --name "Store Admin" --password "YourStrongPassword123!"
 *   (Optional) --pepper "your-PASSWORD_PEPPER-from-dev-vars-or-secrets"
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const ITERATIONS = 100_000;
const KEY_LENGTH = 32;

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : '';
      args[key] = val;
      if (val) i++;
    }
  }
  return args;
}

function hashPassword(password, pepper = '') {
  const salt = crypto.randomBytes(16);
  const passwordWithPepper = `${password}${pepper}`;
  const derivedKey = crypto.pbkdf2Sync(passwordWithPepper, salt, ITERATIONS, KEY_LENGTH, 'sha256');
  return `pbkdf2_sha256$${ITERATIONS}$${salt.toString('hex')}$${derivedKey.toString('hex')}`;
}

function escapeSql(str) {
  return str.replace(/'/g, "''");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rl = readline.createInterface({ input, output });

  try {
    const email = (args.email || (await rl.question('Admin email: '))).trim().toLowerCase();
    const name = (args.name || (await rl.question('Admin display name: '))).trim();
    const password = args.password || (await rl.question('Admin password (min 12 chars): '));
    const pepper = args.pepper ?? '';

    if (!email || !email.includes('@')) {
      console.error('Error: Valid email is required.');
      process.exit(1);
    }
    if (!name) {
      console.error('Error: Display name is required.');
      process.exit(1);
    }
    if (!password || password.length < 12) {
      console.error('Error: Password must be at least 12 characters long.');
      process.exit(1);
    }

    const hash = hashPassword(password, pepper);
    const sql = `INSERT INTO admin_users (email, name, password_hash, is_active) VALUES ('${escapeSql(email)}', '${escapeSql(name)}', '${escapeSql(hash)}', 1) ON CONFLICT(email) DO UPDATE SET name=excluded.name, password_hash=excluded.password_hash, is_active=1, updated_at=datetime('now');\n`;

    fs.mkdirSync('.wrangler', { recursive: true });
    const sqlFile = path.join('.wrangler', 'create-admin.sql');
    fs.writeFileSync(sqlFile, sql, 'utf8');

    console.log('\n=== Admin SQL saved to .wrangler/create-admin.sql (gitignored) ===\n');
    console.log('=== Run locally with Wrangler ===');
    console.log('npx wrangler d1 execute smokeys-supplements-db --local --file=.wrangler/create-admin.sql');
    console.log('\n=== Run in production with Wrangler ===');
    console.log('npx wrangler d1 execute smokeys-supplements-db --remote --file=.wrangler/create-admin.sql');
    console.log('');
  } finally {
    rl.close();
  }
}

main();
