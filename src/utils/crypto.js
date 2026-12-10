import { normalizeName } from './matcher.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const PBKDF2_ITERATIONS = 100_000;
const ADMIN_SALT = encoder.encode('nav-secret-santa-admin-v1');

/**
 * Encodes a Uint8Array to a URL-safe Base64URL string (no padding).
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function toBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Decodes a Base64URL string back to Uint8Array.
 * @param {string} str
 * @returns {Uint8Array}
 */
export function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Computes SHA-256 hex digest and returns the first 12 characters.
 * @param {string} text
 * @returns {Promise<string>}
 */
export async function shortSha256(text) {
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex.slice(0, 12);
}

/**
 * Derives a 256-bit AES-GCM CryptoKey using PBKDF2-SHA256.
 * @param {string} secret
 * @param {Uint8Array} salt
 * @returns {Promise<CryptoKey>}
 */
async function deriveAesKey(secret, salt) {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts a JSON-serializable object with AES-256-GCM.
 * @param {unknown} payload
 * @param {CryptoKey} key
 * @returns {Promise<{ iv: string, d: string }>}
 */
async function encryptJson(payload, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = encoder.encode(JSON.stringify(payload));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return {
    iv: toBase64Url(iv),
    d: toBase64Url(new Uint8Array(ciphertext)),
  };
}

/**
 * Decrypts an AES-256-GCM encrypted block back into a parsed JSON object.
 * @param {{ iv: string, d: string }} block
 * @param {CryptoKey} key
 * @returns {Promise<any>}
 */
async function decryptJson(block, key) {
  const iv = fromBase64Url(block.iv);
  const ciphertext = fromBase64Url(block.d);
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return JSON.parse(decoder.decode(plaintext));
}

/**
 * Compresses a string using native CompressionStream('deflate-raw') if available.
 * @param {string} text
 * @returns {Promise<string>}
 */
async function compressToBase64Url(text) {
  const rawBytes = encoder.encode(text);
  if (typeof CompressionStream === 'undefined') {
    return 'u.' + toBase64Url(rawBytes);
  }
  const stream = new Blob([rawBytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const compressedBuffer = await new Response(stream).arrayBuffer();
  return 'z.' + toBase64Url(new Uint8Array(compressedBuffer));
}

/**
 * Decompresses a Base64URL hash payload back to the original string.
 * @param {string} encoded
 * @returns {Promise<string>}
 */
async function decompressFromBase64Url(encoded) {
  const clean = encoded.startsWith('#') ? encoded.slice(1) : encoded;
  if (clean.startsWith('u.')) {
    return decoder.decode(fromBase64Url(clean.slice(2)));
  }
  if (clean.startsWith('z.')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Tu navegador no soporta DecompressionStream para abrir este enlace.');
    }
    const compressedBytes = fromBase64Url(clean.slice(2));
    const stream = new Blob([compressedBytes])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'));
    const decompressedBuffer = await new Response(stream).arrayBuffer();
    return decoder.decode(decompressedBuffer);
  }
  // Fallback for raw base64url JSON without prefix
  return decoder.decode(fromBase64Url(clean));
}

/**
 * Generates a cryptographically random 4-digit PIN string (0000-9999).
 * @returns {string}
 */
export function generatePin() {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return String(array[0] % 10000).padStart(4, '0');
}

/**
 * Generates a readable random Admin Master Key.
 * @returns {string}
 */
export function generateAdminSecret() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  let code = '';
  for (let i = 0; i < bytes.length; i++) {
    if (i > 0 && i % 4 === 0) code += '-';
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

/**
 * Builds and encrypts the full Secret Santa payload into a compact URL hash string.
 *
 * @param {object} params
 * @param {string} params.title - Event title
 * @param {string} params.budget - Suggested budget
 * @param {string} params.date - Event date
 * @param {string} params.adminSecret - Master key for Konami audit modal
 * @param {Array<{ giver: string, receiver: string, pin: string }>} params.assignments
 * @returns {Promise<string>} Encoded hash string (without leading '#')
 */
export async function createEncryptedEventHash({
  title,
  budget,
  date,
  adminSecret,
  assignments,
}) {
  if (!adminSecret || !adminSecret.trim()) {
    throw new Error('La Clave Maestra de Administrador es obligatoria.');
  }

  // Encrypt each participant's individual block in parallel
  const participantBlocks = await Promise.all(
    assignments.map(async ({ giver, receiver, pin }) => {
      const normName = normalizeName(giver);
      const id = await shortSha256(normName);
      const salt = encoder.encode(`nav-secret-santa-v1:${id}`);
      const key = await deriveAesKey(`${normName}:${pin}`, salt);
      const encrypted = await encryptJson(
        {
          receiver,
          budget: budget || '',
          date: date || '',
        },
        key
      );
      return {
        n: giver,
        id,
        iv: encrypted.iv,
        d: encrypted.d,
      };
    })
  );

  // Encrypt admin audit block
  const adminKey = await deriveAesKey(`ADMIN:${adminSecret.trim()}`, ADMIN_SALT);
  const adminBlock = await encryptJson(assignments, adminKey);

  const payload = {
    t: title.trim() || 'Intercambio Navideño',
    p: participantBlocks,
    a: adminBlock,
  };

  return compressToBase64Url(JSON.stringify(payload));
}

/**
 * Decodes and validates the URL hash into the public event structure.
 * @param {string} hash
 * @returns {Promise<{ t: string, p: Array<{ n: string, id: string, iv: string, d: string }>, a: { iv: string, d: string } }>}
 */
export async function parseEventHash(hash) {
  if (!hash || hash === '#') {
    throw new Error('No hay datos de sorteo en el enlace.');
  }
  const jsonText = await decompressFromBase64Url(hash);
  const data = JSON.parse(jsonText);
  if (!data || !Array.isArray(data.p) || !data.a || typeof data.t !== 'string') {
    throw new Error('El enlace del sorteo está corrupto o incompleto.');
  }
  return data;
}

/**
 * Decrypts a single participant's assignment using their personal 4-digit PIN.
 * @param {{ n: string, id: string, iv: string, d: string }} participantBlock
 * @param {string} pin
 * @returns {Promise<{ receiver: string, budget: string, date: string }>}
 */
export async function decryptParticipantResult(participantBlock, pin) {
  const normName = normalizeName(participantBlock.n);
  const salt = encoder.encode(`nav-secret-santa-v1:${participantBlock.id}`);
  const key = await deriveAesKey(`${normName}:${String(pin).trim()}`, salt);
  return decryptJson({ iv: participantBlock.iv, d: participantBlock.d }, key);
}

/**
 * Decrypts the admin audit block using the Master Key.
 * @param {{ iv: string, d: string }} adminBlock
 * @param {string} adminSecret
 * @returns {Promise<Array<{ giver: string, receiver: string, pin: string }>>}
 */
export async function decryptAdminAudit(adminBlock, adminSecret) {
  const key = await deriveAesKey(`ADMIN:${String(adminSecret).trim()}`, ADMIN_SALT);
  return decryptJson(adminBlock, key);
}
