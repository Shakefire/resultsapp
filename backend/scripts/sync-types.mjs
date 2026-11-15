// backend/scripts/sync-types.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const drizzleDir = path.resolve(__dirname, '../node_modules/drizzle-orm');

if (fs.existsSync(drizzleDir)) {
  function walk(dir) {
    for (const file of fs.readdirSync(dir)) {
      const fullPath = path.join(dir, file);
      if (fs.statSync(fullPath).isDirectory()) {
        walk(fullPath);
      } else if (file.endsWith('.d.cts')) {
        const target = fullPath.replace(/\.d\.cts$/, '.d.ts');
        if (!fs.existsSync(target)) {
          fs.copyFileSync(fullPath, target);
        }
      }
    }
  }
  walk(drizzleDir);
}
