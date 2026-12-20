import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.join(here, '..', 'app', 'src', 'main', 'assets', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const start = html.indexOf('// ===== TOTP CORE');
const end = html.indexOf('// ===== END TOTP CORE');
assert(start >= 0 && end > start, 'core block markers missing');
const core = html.slice(start, end);
const api = new Function(core + '\nreturn { base32Decode, hotp, hmac, sha1, sha256, sha512 };')();

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; }
  catch (err) { console.error('FAIL: ' + name + '\n' + err.stack); process.exitCode = 1; }
}
const ascii = (s) => Uint8Array.from(Buffer.from(s, 'ascii'));
const hex = (u8) => Buffer.from(u8).toString('hex');

// ---- Base32 ----
test('base32: RFC 4226 secret', () => {
  const res = api.base32Decode('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.equal(res.error, undefined);
  assert.equal(Buffer.from(res.bytes).toString('ascii'), '12345678901234567890');
});
test('base32: lowercase, spaces, hyphens, padding', () => {
  const res = api.base32Decode('  gezd gnbv-gy3t qojq gezd gnbv gy3t qojq==== ');
  assert.equal(Buffer.from(res.bytes).toString('ascii'), '12345678901234567890');
});
test('base32: JBSWY3DPEHPK3PXP = Hello!', () => {
  const res = api.base32Decode('JBSWY3DPEHPK3PXP');
  assert.equal(Buffer.from(res.bytes).toString('latin1'), 'Hello!\xde\xad\xbe\xef');
});
test('base32: invalid char reported', () => {
  const res = api.base32Decode('ABC0DEF');
  assert.equal(res.error, 'invalid');
  assert.equal(res.char, '0');
});
test('base32: empty and too short', () => {
  assert.equal(api.base32Decode('   ').error, 'empty');
  assert.equal(api.base32Decode('A').error, 'short');
});

// ---- SHA vectors vs OpenSSL ----
test('sha1/sha256/sha512 match node crypto across boundary lengths', () => {
  const lengths = [0, 1, 2, 3, 7, 8, 9, 55, 56, 57, 63, 64, 65, 111, 112, 113, 127, 128, 129, 200, 1000];
  for (const len of lengths) {
    const data = Uint8Array.from({ length: len }, (_, i) => (i * 37 + 11) & 0xff);
    const buf = Buffer.from(data);
    assert.equal(hex(api.sha1(data)), crypto.createHash('sha1').update(buf).digest('hex'), 'sha1 len ' + len);
    assert.equal(hex(api.sha256(data)), crypto.createHash('sha256').update(buf).digest('hex'), 'sha256 len ' + len);
    assert.equal(hex(api.sha512(data)), crypto.createHash('sha512').update(buf).digest('hex'), 'sha512 len ' + len);
  }
});

test('sha abc vectors', () => {
  const abc = ascii('abc');
  assert.equal(hex(api.sha1(abc)), 'a9993e364706816aba3e25717850c26c9cd0d89d');
  assert.equal(hex(api.sha256(abc)), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(hex(api.sha512(abc)), 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f');
});

// ---- HMAC vs node crypto ----
test('hmac matches node crypto (incl. long keys)', () => {
  const keys = [ascii('key'), ascii('12345678901234567890'), Uint8Array.from({ length: 64 }, (_, i) => i), Uint8Array.from({ length: 200 }, (_, i) => (i * 13) & 0xff)];
  const msgs = [ascii('The quick brown fox jumps over the lazy dog'), Uint8Array.from({ length: 200 }, (_, i) => i & 0xff)];
  const map = { SHA1: 'sha1', SHA256: 'sha256', SHA512: 'sha512' };
  for (const alg of Object.keys(map)) {
    for (const key of keys) {
      for (const msg of msgs) {
        const mine = hex(api.hmac(alg, key, msg));
        const ref = crypto.createHmac(map[alg], Buffer.from(key)).update(Buffer.from(msg)).digest('hex');
        assert.equal(mine, ref, alg + ' key ' + key.length + ' msg ' + msg.length);
      }
    }
  }
});

// ---- RFC 4226 HOTP ----
test('RFC 4226 HOTP test vectors', () => {
  const key = ascii('12345678901234567890');
  const expected = ['755224', '287082', '359152', '969429', '338314', '254676', '287922', '162583', '399871', '520489'];
  for (let c = 0; c < expected.length; c++) {
    assert.equal(api.hotp('SHA1', key, c, 6), expected[c], 'counter ' + c);
  }
});

// ---- RFC 6238 TOTP ----
test('RFC 6238 TOTP test vectors', () => {
  const table = [
    [59, '94287082', '46119246', '90693936'],
    [1111111109, '07081804', '68084774', '25091201'],
    [1111111111, '14050471', '67062674', '99943326'],
    [1234567890, '89005924', '91819424', '93441116'],
    [2000000000, '69279037', '90698825', '38618901'],
    [20000000000, '65353130', '77737706', '47863826']
  ];
  const secrets = {
    SHA1: ascii('12345678901234567890'),
    SHA256: ascii('12345678901234567890123456789012'),
    SHA512: ascii('1234567890123456789012345678901234567890123456789012345678901234')
  };
  for (const row of table) {
    const time = row[0];
    const step = Math.floor(time / 30);
    assert.equal(api.hotp('SHA1', secrets.SHA1, step, 8), row[1], 'SHA1 t=' + time);
    assert.equal(api.hotp('SHA256', secrets.SHA256, step, 8), row[2], 'SHA256 t=' + time);
    assert.equal(api.hotp('SHA512', secrets.SHA512, step, 8), row[3], 'SHA512 t=' + time);
  }
});

test('hotp 8 digit leading zeros padded', () => {
  const code = api.hotp('SHA1', ascii('12345678901234567890'), 0, 8);
  assert.equal(code.length, 8);
  assert.equal(code, '84755224');
});

// ---- CSP / network posture of the page ----
test('CSP blocks network and external resources', () => {
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /https?:\/\//);
  assert.doesNotMatch(html, /<link\b/);
  assert.doesNotMatch(html, /<script\s+src=/);
});

if (!process.exitCode) console.log('OK  ' + passed + ' tests passed');
