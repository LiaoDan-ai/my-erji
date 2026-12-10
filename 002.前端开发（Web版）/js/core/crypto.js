/* ============================================================
   crypto.js —— SHA-256 / HMAC / PBKDF2（纯 JS 实现）
   为什么不用 Web Crypto：
   crypto.subtle 只在安全上下文（https 或 localhost）可用。
   用户常通过局域网 http://192.168.x.x 访问，subtle 会整个不可用，
   账号功能会随之失效。所以这里自带实现，保证任何环境下都能用。
   Web Crypto 可用时优先用它（更快），两条路径输出完全一致。
   ============================================================ */
/* ============================================================
   crypto.js —— SHA-256 / HMAC / PBKDF2（纯 JS 实现）
   为什么不用 Web Crypto：
   crypto.subtle 只在安全上下文（https 或 localhost）可用。
   用户常通过局域网 http://192.168.x.x 访问，subtle 会整个不可用，
   账号功能会随之失效。所以这里自带实现，保证任何环境下都能用。
   Web Crypto 可用时优先用它（更快），两条路径输出完全一致。
   ============================================================ */
/* ============================================================
   crypto.js —— SHA-256 / HMAC / PBKDF2（纯 JS 实现）
   为什么不用 Web Crypto：
   crypto.subtle 只在安全上下文（https 或 localhost）可用。
   用户常通过局域网 http://192.168.x.x 访问，subtle 会整个不可用，
   账号功能会随之失效。所以这里自带实现，保证任何环境下都能用。
   Web Crypto 可用时优先用它（更快），两条路径输出完全一致。
   ============================================================ */
/* ============================================================
   crypto.js —— SHA-256 / HMAC / PBKDF2（纯 JS 实现）
   为什么不用 Web Crypto：
   crypto.subtle 只在安全上下文（https 或 localhost）可用。
   用户常通过局域网 http://192.168.x.x 访问，subtle 会整个不可用，
   账号功能会随之失效。所以这里自带实现，保证任何环境下都能用。
   Web Crypto 可用时优先用它（更快），两条路径输出完全一致。
   ============================================================ */
/* ============================================================
   crypto.js —— SHA-256 / HMAC / PBKDF2（纯 JS 实现）
   为什么不用 Web Crypto：
   crypto.subtle 只在安全上下文（https 或 localhost）可用。
   用户常通过局域网 http://192.168.x.x 访问，subtle 会整个不可用，
   账号功能会随之失效。所以这里自带实现，保证任何环境下都能用。
   Web Crypto 可用时优先用它（更快），两条路径输出完全一致。
   ============================================================ */
/* ============================================================
   crypto.js —— SHA-256 / HMAC / PBKDF2（纯 JS 实现）
   为什么不用 Web Crypto：
   crypto.subtle 只在安全上下文（https 或 localhost）可用。
   用户常通过局域网 http://192.168.x.x 访问，subtle 会整个不可用，
   账号功能会随之失效。所以这里自带实现，保证任何环境下都能用。
   Web Crypto 可用时优先用它（更快），两条路径输出完全一致。
   ============================================================ */
/* ============================================================
   crypto.js —— SHA-256 / HMAC / PBKDF2（纯 JS 实现）
   为什么不用 Web Crypto：
   crypto.subtle 只在安全上下文（https 或 localhost）可用。
   用户常通过局域网 http://192.168.x.x 访问，subtle 会整个不可用，
   账号功能会随之失效。所以这里自带实现，保证任何环境下都能用。
   Web Crypto 可用时优先用它（更快），两条路径输出完全一致。
   ============================================================ */
/* ============================================================
   crypto.js —— SHA-256 / HMAC / PBKDF2（纯 JS 实现）
   为什么不用 Web Crypto：
   crypto.subtle 只在安全上下文（https 或 localhost）可用。
   用户常通过局域网 http://192.168.x.x 访问，subtle 会整个不可用，
   账号功能会随之失效。所以这里自带实现，保证任何环境下都能用。
   Web Crypto 可用时优先用它（更快），两条路径输出完全一致。
   ============================================================ */
/* ============================================================
   crypto.js —— SHA-256 / HMAC / PBKDF2（纯 JS 实现）
   为什么不用 Web Crypto：
   crypto.subtle 只在安全上下文（https 或 localhost）可用。
   用户常通过局域网 http://192.168.x.x 访问，subtle 会整个不可用，
   账号功能会随之失效。所以这里自带实现，保证任何环境下都能用。
   Web Crypto 可用时优先用它（更快），两条路径输出完全一致。
   ============================================================ */
/* ============================================================
   crypto.js —— SHA-256 / HMAC / PBKDF2（纯 JS 实现）
   为什么不用 Web Crypto：
   crypto.subtle 只在安全上下文（https 或 localhost）可用。
   用户常通过局域网 http://192.168.x.x 访问，subtle 会整个不可用，
   账号功能会随之失效。所以这里自带实现，保证任何环境下都能用。
   Web Crypto 可用时优先用它（更快），两条路径输出完全一致。
   ============================================================ */
/* ============================================================
   crypto.js —— SHA-256 / HMAC / PBKDF2（纯 JS 实现）
   为什么不用 Web Crypto：
   crypto.subtle 只在安全上下文（https 或 localhost）可用。
   用户常通过局域网 http://192.168.x.x 访问，subtle 会整个不可用，
   账号功能会随之失效。所以这里自带实现，保证任何环境下都能用。
   Web Crypto 可用时优先用它（更快），两条路径输出完全一致。
   ============================================================ */
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;

/** SHA-256 → Uint8Array(32) */
export function sha256(msg) {
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const len = msg.length;
  const bitLenHi = Math.floor((len * 8) / 4294967296);
  const bitLenLo = (len * 8) >>> 0;
  const blocks = Math.ceil((len + 9) / 64);
  const total = blocks * 64;
  const buf = new Uint8Array(total);
  buf.set(msg);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, bitLenHi);
  dv.setUint32(total - 4, bitLenLo);

  const w = new Uint32Array(64);
  for (let blk = 0; blk < blocks; blk++) {
    const off = blk * 64;
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15], y = w[i - 2];
      const s0 = (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0;
      const s1 = (rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let v0 = H[0], v1 = H[1], v2 = H[2], v3 = H[3];
    let v4 = H[4], v5 = H[5], v6 = H[6], v7 = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = (rotr(v4, 6) ^ rotr(v4, 11) ^ rotr(v4, 25)) >>> 0;
      const ch = ((v4 & v5) ^ (~v4 & v6)) >>> 0;
      const t1 = (v7 + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = (rotr(v0, 2) ^ rotr(v0, 13) ^ rotr(v0, 22)) >>> 0;
      const maj = ((v0 & v1) ^ (v0 & v2) ^ (v1 & v2)) >>> 0;
      const t2 = (S0 + maj) >>> 0;
      v7 = v6; v6 = v5; v5 = v4; v4 = (v3 + t1) >>> 0;
      v3 = v2; v2 = v1; v1 = v0; v0 = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + v0) >>> 0; H[1] = (H[1] + v1) >>> 0;
    H[2] = (H[2] + v2) >>> 0; H[3] = (H[3] + v3) >>> 0;
    H[4] = (H[4] + v4) >>> 0; H[5] = (H[5] + v5) >>> 0;
    H[6] = (H[6] + v6) >>> 0; H[7] = (H[7] + v7) >>> 0;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) odv.setUint32(i * 4, H[i]);
  return out;
}

/** HMAC-SHA-256 */
export function hmacSha256(key, msg) {
  const BLOCK = 64;
  let k = key.length > BLOCK ? sha256(key) : key;
  const oKey = new Uint8Array(BLOCK);
  const iKey = new Uint8Array(BLOCK);
  for (let i = 0; i < BLOCK; i++) {
    const kb = i < k.length ? k[i] : 0;
    oKey[i] = kb ^ 0x5c;
    iKey[i] = kb ^ 0x36;
  }
  const inner = sha256(concat(iKey, msg));
  return sha256(concat(oKey, inner));
}

/** PBKDF2-HMAC-SHA256 */
export function pbkdf2Sha256(passwordBytes, saltBytes, iterations, dkLen) {
  const hLen = 32;
  const blocks = Math.ceil(dkLen / hLen);
  const out = new Uint8Array(blocks * hLen);
  for (let i = 1; i <= blocks; i++) {
    const idx = new Uint8Array(4);
    idx[0] = (i >>> 24) & 0xff; idx[1] = (i >>> 16) & 0xff;
    idx[2] = (i >>> 8) & 0xff; idx[3] = i & 0xff;
    let u = hmacSha256(passwordBytes, concat(saltBytes, idx));
    const t = u.slice();
    for (let j = 1; j < iterations; j++) {
      u = hmacSha256(passwordBytes, u);
      for (let k = 0; k < hLen; k++) t[k] ^= u[k];
    }
    out.set(t, (i - 1) * hLen);
  }
  return out.slice(0, dkLen);
}

function concat(...arrs) {
  const total = arrs.reduce((n, a) => n + a.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const a of arrs) { out.set(a, o); o += a.length; }
  return out;
}

/* —— base64 —— */
export function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}
export function fromB64(str) {
  const bin = atob(str || '');
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function utf8(str) { return new TextEncoder().encode(str); }

/* —— 随机数 —— */
export function randomBytes(len) {
  const out = new Uint8Array(len);
  const c = globalThis.crypto;
  if (c?.getRandomValues) { c.getRandomValues(out); return out; }
  for (let i = 0; i < len; i++) out[i] = Math.floor(Math.random() * 256);
  return out;
}
export function randomSalt(len = 16) { return toB64(randomBytes(len)); }

/* ============================================================
   密码派生
   ============================================================ */
export const PBKDF2_ITERATIONS = 100000;
export const PBKDF2_ALGO = 'pbkdf2-hmac-sha256';
export const KEY_LEN = 32;

/**
 * 派生密码哈希。两条路径（Web Crypto / 纯 JS）输出完全一致，
 * 因此同一账号在任何环境下都能登录。
 */
export async function derivePassword(password, saltB64, iterations = PBKDF2_ITERATIONS) {
  const salt = fromB64(saltB64);
  const pw = utf8(password);
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const key = await subtle.importKey('raw', pw, 'PBKDF2', false, ['deriveBits']);
    const bits = await subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, KEY_LEN * 8
    );
    return toB64(new Uint8Array(bits));
  }
  return toB64(pbkdf2Sha256(pw, salt, iterations, KEY_LEN));
}

/** 常量时间比较，避免时序侧信道 */
export function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** 恢复码：去掉易混字符 0/O/1/I */
const RECOVERY_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export function generateRecoveryCode() {
  const bytes = randomBytes(8);
  let s = '';
  for (let i = 0; i < 8; i++) {
    s += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
    if (i === 3) s += '-';
  }
  return s; // 形如 7K2M-9QHT
}
export function normalizeRecoveryCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
