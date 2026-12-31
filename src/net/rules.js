// What the match server and the phones must agree on for online play.
export const HZ = 30, SEND = 2, MAX = 6, CAST = 20; // steps a second, steps per update, people in a room, bodies in a match
export const SIDES = { solo: { name: 'Every guest for themselves', note: 'One lifeboat seat. Friends can knock each other out.' }, team: { name: 'On the same side', note: 'You can’t hurt each other. Outlast the rivals and you all win.' } };
export const LEVELS = { gentle: { name: 'Gentle', ease: 0.85 }, fair: { name: 'Fair', ease: 0.45 }, fierce: { name: 'Fierce', ease: 0.05 } };
const RUDE = /fuck|shit|cunt|bitch|nigg|fag(g|$)|rape|nazi|hitler|slut|whore|penis|vagina|dick|cock|pussy|porn|kike|spic|chink|retard|cum(s|m|$)|anus|asshole|tits|wank|twat|kkk/;
/** Names: letters, digits and a few marks, fourteen at most, nothing rude */
export const cleanName = (s, d = 'Guest') => { const t = String(s ?? '').normalize('NFKC').replace(/[^\p{L}\p{N} '.-]/gu, '').replace(/\s+/g, ' ').trim(), n = [...t].slice(0, 14).join('').trim(), k = n.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), leet = k.replace(/[0134578@$]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' })[c] || c); return !n || RUDE.test(k) || RUDE.test(leet) ? d : n; };
export const cleanOpts = (o = {}, was = { side: 'solo', level: 'gentle' }) => ({ side: Object.hasOwn(SIDES, o.side) ? o.side : was.side, level: Object.hasOwn(LEVELS, o.level) ? o.level : was.level });
/** the same numbers from the same seed, on every machine */
export const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** parka colours, one for each person: see TINTS in action/people.js */
export const COATS = ['#e8503a', '#6b95e6', '#ecc443', '#3cbd95', '#f3913c', '#b4c0cb'], ORDER = [2, 1, 3, 4, 5, 0]; // red goes last: it is also the colour of trouble on the radar
