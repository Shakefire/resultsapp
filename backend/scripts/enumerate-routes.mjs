// backend/scripts/enumerate-routes.mjs
import { app } from '../src/app.ts';

console.log('Registered Routes in Hono Application:');
console.log('Method | Path');
console.log('-------|-----');

const routes = app.routes;
const sorted = [...routes].sort((a, b) => a.path.localeCompare(b.path));

for (const r of sorted) {
  console.log(`${r.method.padEnd(6)} | ${r.path}`);
}
console.log(`\nTotal registered route handlers: ${routes.length}`);
