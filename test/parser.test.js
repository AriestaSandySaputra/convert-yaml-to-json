import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseConfig } from '../src/parser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const sample = fs.readFileSync(path.join(__dirname, 'sample.yaml'), 'utf8');
const { json, stats, entries } = parseConfig(sample);

// Contoh dari kebutuhan
assert.strictEqual(json.APP_PROFILE, 'development');
assert.strictEqual(json.APP_NAME, 'IconPay BSI VA Integrator');
assert.strictEqual(json.APP_OTEL_OTLP, 'alloy.monitoring.svc.cluster.local:4317');
assert.strictEqual(json.APP_POSTGRES_URL, '');
assert.strictEqual(json.APP_REDIS_MODE, 'standalone'); // komentar diabaikan
assert.strictEqual(json.APP_MONGO_ENABLE, 'false');
assert.strictEqual(json.APP_REDIS_PREFIX, 'iconpay-bsi');
assert.strictEqual(json.APP_MARIADB_CONN_MAX_LIFETIME, '10m');
assert.strictEqual(stats.total, 44);
assert.strictEqual(entries.find((e) => e.name === 'APP_OTEL_ENABLE').path, 'app.otel.enable');
assert.strictEqual(entries.find((e) => e.name === 'APP_MARIADB_URL').path, 'mariadb.icpay.url');

// Variasi sintaks
const v = parseConfig(`
# komentar \${ IGNORED | x }
a: \${HOST:-localhost}
b: \${PORT:8080}
c: \${TOKEN}
d: "\${ COLOR | #fff }"   # warna
e: \${ QUOTED | "hello world" }
f: \${ HOST | other }
`).json;
assert.deepStrictEqual(v, { HOST: 'localhost', PORT: '8080', TOKEN: '', COLOR: '#fff', QUOTED: 'hello world' });
assert.ok(!('IGNORED' in v));

// Type cast
const t = parseConfig('x: ${ A | true }\ny: ${ B | 20 }\nz: ${ C | 10m }', { typeCast: true }).json;
assert.deepStrictEqual(t, { A: true, B: 20, C: '10m' });

// Duplikat = last
const d = parseConfig('a: ${ X | 1 }\nb: ${ X | 2 }', { duplicate: 'last' });
assert.strictEqual(d.json.X, '2');
assert.strictEqual(d.stats.duplicates, 1);

console.log('✓ Semua tes lulus');
console.log(JSON.stringify(json, null, 2));
