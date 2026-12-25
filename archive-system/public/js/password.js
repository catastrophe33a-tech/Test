// The heavy part of password hashing runs here, on the person's device.
// The server adds its own salt and rounds and never sees the password itself.
export const CLIENT_ROUNDS = 600000;
export const MIN_LENGTH = 10;

const text = new TextEncoder();
export const toHex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');

export const cleanUsername = username => String(username).trim().toLowerCase();

export async function stretch(username, password) {
  const key = await crypto.subtle.importKey('raw', text.encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const salt = text.encode(`archive-system:${cleanUsername(username)}`);
  return toHex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: CLIENT_ROUNDS }, key, 256));
}

// Letters and digits that are not mistaken for each other when read aloud or copied by hand.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export function temporaryPassword() {
  const out = [];
  while (out.length < 12) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    if (byte < 248) out.push(ALPHABET[byte % 31]);
  }
  return [out.slice(0, 4), out.slice(4, 8), out.slice(8)].map(part => part.join('')).join('-');
}

export const sha256Hex = async bytes => toHex(await crypto.subtle.digest('SHA-256', bytes));
