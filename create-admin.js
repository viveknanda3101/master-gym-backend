// Run with: npm run create-admin
// Prompts for a username and password, hashes the password with bcrypt,
// and upserts it into the admin_users table.

require('dotenv').config();
const readline = require('readline');
const bcrypt = require('bcryptjs');
const pool = require('./db');

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    if (!hidden) {
      rl.question(question, (answer) => { rl.close(); resolve(answer.trim()); });
      return;
    }
    // Basic hidden input for the password prompt
    const stdin = process.stdin;
    process.stdout.write(question);
    let value = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (char) => {
      char = char.toString();
      if (char === '\n' || char === '\r' || char === '\u0004') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener('data', onData);
        process.stdout.write('\n');
        rl.close();
        resolve(value);
      } else if (char === '\u0003') {
        process.exit(1);
      } else if (char === '\u007f') {
        value = value.slice(0, -1);
      } else {
        value += char;
      }
    };
    stdin.on('data', onData);
  });
}

(async () => {
  try {
    const username = await ask('Admin username: ');
    const password = await ask('Admin password: ', true);

    if (!username || password.length < 8) {
      console.error('Username required and password must be at least 8 characters.');
      process.exit(1);
    }

    const hash = await bcrypt.hash(password, 10);

    await pool.query(
      `INSERT INTO admin_users (username, password_hash) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
      [username, hash]
    );

    console.log(`Admin user "${username}" saved.`);
    process.exit(0);
  } catch (err) {
    console.error('Failed to create admin user:', err.message);
    process.exit(1);
  }
})();
