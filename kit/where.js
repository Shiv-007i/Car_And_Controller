// Which server a room or a laptop lives on. Normally the one this page came from. For big crowds the game is built with
// VITE_SERVERS="https://g0.example,https://g1.example": then every code starts with two signs that name its server.
const ALL = (import.meta.env?.VITE_SERVERS ?? '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
export const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0 or 1: they look alike
/** The two signs of server number n, for rooms (digits) and for laptops (letters). */
export const signs = (n) => ({ digits: String(10 + n), letters: LETTERS[Math.floor(n / LETTERS.length)] + LETTERS[n % LETTERS.length] });
export const numberOf = (code = '') => (/^\d{8}$/.test(code) ? code.slice(0, 2) - 10 : /^[A-Z2-9]{2}([A-Z2-9]{5}$|T[0-9A-F]{60})/.test(code) ? LETTERS.indexOf(code[0]) * LETTERS.length + LETTERS.indexOf(code[1]) : -1);
/** The server for a code. Without a code any server will do, and each try takes another one, so a full or broken server is left alone. */
export const serverOf = (code, all = ALL) => (all.length ? all[numberOf(code ?? '')] ?? all[Math.floor(Math.random() * all.length)] : `${location.protocol}//${location.host}`);
export const lineTo = (code, path) => serverOf(code).replace(/^http/, 'ws') + path;
