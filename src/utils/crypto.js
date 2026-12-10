import { normalizeName } from './matcher.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const PBKDF2_ITERATIONS = 100_000;
const ADMIN_SALT = encoder.encode('nav-secret-santa-admin-v2');

export function toBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function sha256Hex(text) {
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function shortSha256(text) {
  const hex = await sha256Hex(text);
  return hex.slice(0, 12);
}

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

async function encryptJson(payload, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = encoder.encode(JSON.stringify(payload));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return {
    iv: toBase64Url(iv),
    d: toBase64Url(new Uint8Array(ciphertext)),
  };
}

async function decryptJson(block, key) {
  const iv = fromBase64Url(block.iv);
  const ciphertext = fromBase64Url(block.d);
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return JSON.parse(decoder.decode(plaintext));
}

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
 * Generates an RSA-OAEP keypair so participants can encrypt their chosen PIN
 * for the admin without knowing the admin's master secret.
 */
export async function generateAdminKeyPair() {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt']
  );

  const publicKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);
  return { publicKeyJwk, privateKeyJwk };
}

export async function encryptWithAdminPublicKey(publicKeyJwk, text) {
  const publicKey = await crypto.subtle.importKey(
    'jwk',
    publicKeyJwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );
  const encrypted = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    publicKey,
    encoder.encode(text)
  );
  return toBase64Url(new Uint8Array(encrypted));
}

export async function decryptWithAdminPrivateKey(privateKeyJwk, cipherB64) {
  const privateKey = await crypto.subtle.importKey(
    'jwk',
    privateKeyJwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt']
  );
  const decrypted = await crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    privateKey,
    fromBase64Url(cipherB64)
  );
  return decoder.decode(decrypted);
}

/**
 * Encrypts a participant's receiver using their self-chosen 4-digit PIN.
 */
export async function encryptReceiverForParticipant(participantName, participantId, pin, payload) {
  const normName = normalizeName(participantName);
  const salt = encoder.encode(`nav-secret-santa-v2:${participantId}`);
  const key = await deriveAesKey(`${normName}:${String(pin).trim()}`, salt);
  return encryptJson(payload, key);
}

export async function decryptReceiverForParticipant(participantName, participantId, pin, block) {
  const normName = normalizeName(participantName);
  const salt = encoder.encode(`nav-secret-santa-v2:${participantId}`);
  const key = await deriveAesKey(`${normName}:${String(pin).trim()}`, salt);
  return decryptJson(block, key);
}

export async function encryptAdminBundle(adminSecret, bundle) {
  const key = await deriveAesKey(`ADMIN:${String(adminSecret).trim()}`, ADMIN_SALT);
  return encryptJson(bundle, key);
}

export async function decryptAdminBundle(adminSecret, adminBlock) {
  const key = await deriveAesKey(`ADMIN:${String(adminSecret).trim()}`, ADMIN_SALT);
  return decryptJson(adminBlock, key);
}
