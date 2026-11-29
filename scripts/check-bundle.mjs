import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dist = join(process.cwd(), 'dist');
if (!existsSync(dist)) {
  console.error('dist/ غير موجود. شغّل npm run build أولاً.');
  process.exit(1);
}

const assetsDir = join(dist, 'assets');
const files = readdirSync(assetsDir).map(name => join(assetsDir, name));
const js = files.filter(file => file.endsWith('.js'));
const css = files.filter(file => file.endsWith('.css'));
const rawSize = files.reduce((sum, file) => sum + statSync(file).size, 0);
const gzipSize = files.reduce((sum, file) => sum + gzipSync(readFileSync(file)).length, 0);
const jsGzip = js.reduce((sum, file) => sum + gzipSync(readFileSync(file)).length, 0);
const cssGzip = css.reduce((sum, file) => sum + gzipSync(readFileSync(file)).length, 0);

const budgets = { jsGzip: 120 * 1024, cssGzip: 20 * 1024 };
console.log(`Assets raw: ${(rawSize / 1024).toFixed(1)} KB`);
console.log(`Assets gzip: ${(gzipSize / 1024).toFixed(1)} KB`);
console.log(`JavaScript gzip: ${(jsGzip / 1024).toFixed(1)} KB / ${(budgets.jsGzip / 1024)} KB`);
console.log(`CSS gzip: ${(cssGzip / 1024).toFixed(1)} KB / ${(budgets.cssGzip / 1024)} KB`);

const failures = [];
if (jsGzip > budgets.jsGzip) failures.push('JavaScript gzip budget exceeded');
if (cssGzip > budgets.cssGzip) failures.push('CSS gzip budget exceeded');
if (failures.length) {
  failures.forEach(message => console.error(`FAIL: ${message}`));
  process.exit(1);
}
console.log('Bundle budgets: PASS');
