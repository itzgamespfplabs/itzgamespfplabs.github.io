const un = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97)).split(' ');
const INSIDE = un('avttre avttn snttbg sntbg xvxr fcvp puvax tbbx jrgonpx genaal ergneq pbba ornare qlxr phag shpx shx spx fuvg ovgpu chffl cravf intvan qvyqb cbea uragnv oybjwbo unaqwbo phzfubg wvmm juber fyhg encvfg encvat zbyrfg crqb cqssvyr vaprfg anmv uvgyre xxx wvunq fhvpvqr xvyylbhefrys nffubyr qvpxurnq onfgneq znfgheo baylsnaf zvys oqfz gvggvrf rcfgrva pbpnvar urebva ahgfnpx onyyfnpx fpebghz grfgvpyr ohggcyht qrrcguebng tnatonat ohxxnxr pbpxfhpx wrexbss tbngfr pyvg');
const ALONE = new Set(un('nff nefr snt phz qvpx pbpx gvg obbo frk frkl encr nany nahf ubr avt avtt arteb wnc ubzb gubg cvff cevpx gjng zrgu jrrq qvp qvx kkk frzra ahqr anxrq snc tbbare tbbavat pc xlf cnxv jnax obare betnfz ubeal vfvf urvy fyhggl fung'));
const FINE = /raccoons?|cocoon|tycoon|spicy|spice|spices|despicable|conspic\w*|auspic\w*|suspic\w*|hospice|shitake|shiitake|scunthorpe|torpedo\w*|vandyke|cooney|fukui\w*/g;
const LEET = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i', '|': 'i', '+': 't', '(': 'c', '<': 'c', '\u20ac': 'e' };
const ALIKE = { '\u0430': 'a', '\u0435': 'e', '\u043e': 'o', '\u0440': 'p', '\u0441': 'c', '\u0443': 'u', '\u0445': 'x', '\u0456': 'i', '\u0438': 'n', '\u043a': 'k', '\u0442': 't', '\u043d': 'h', '\u0432': 'b', '\u043c': 'm', '\u03b1': 'a', '\u03bf': 'o', '\u03b5': 'e', '\u03b9': 'i', '\u03bd': 'v', '\u03c1': 'p', '\u03c4': 't', '\u03ba': 'k', '\u03c5': 'u', '\u0444': 'f', '\u0437': 'e', '\u0455': 's', '\u0458': 'j' };
const plain = (s) => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f\u200b-\u200f\u2060\ufeff]/g, '').replace(/[^\x00-\x7f]/g, (c) => ALIKE[c] || c);
const leet = (s, one) => s.replace(/[^a-z]/g, (c) => (c === '1' || c === '!' || c === '|' ? one : LEET[c] || (/[\s_.\-]/.test(c) ? ' ' : '')));
const once = (s) => s.replace(/(.)\1+/g, '$1');
const HARD = INSIDE.map(once);
const bare = (w) => ALONE.has(w) || (w.endsWith('s') && ALONE.has(w.slice(0, -1)));
export function isBad(raw) {
  const base = plain(String(raw));
  if (/https?:|www\.|\.(com|net|gg|org|io|xyz)\b|discord|\d{7,}/.test(base) || /(^|\D)(69|1488|88|420)$/.test(base) || /1488/.test(base)) return true;
  for (const one of ['i', 'l']) for (const v of [base, base.replace(/ph/g, 'f'), base.replace(/v/g, 'u')]) {
    const s = leet(v, one).replace(FINE, ' '), tight = s.replace(/ /g, ''), thin = once(tight), split = v.replace(/[\d_]+/g, ' ').replace(/[^a-z ]/g, '');
    if (INSIDE.some((w) => tight.includes(w)) || HARD.some((w, i) => w.length > 3 && w === INSIDE[i] && thin.includes(w)) || HARD.some((w, i) => w.length > 4 && thin.includes(w))) return true;
    if ([...s.split(/ +/), ...split.split(/ +/), tight].some((w) => bare(w) || (/(.)\1\1/.test(w) && bare(once(w))) || (/(.)\1\1/.test(w) && bare(w.replace(/(.)\1{2,}/g, '$1'))))) return true;
    if (/^x/.test(tight)) { const w = tight.replace(/^x+/, ''), c = once(w); if ([w, c, c.replace(/x$/, ''), w.replace(/x+$/, '')].some(bare)) return true; }
  }
  return false;
}
export const tidy = (raw) => String(raw ?? '').normalize('NFKC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
export const guest = () => 'Bandit' + (100 + Math.floor(Math.random() * 900));
const STAFF = /owner|admin|moderator/;
export const isStaff = (raw) => ['i', 'l'].some((one) => STAFF.test(once(leet(plain(String(raw)), one).replace(/ /g, '')).replace(/downer/g, '')));
export function cleanName(raw, owner = false) { if (typeof raw !== 'string' || isBad(raw) || !owner && isStaff(raw)) return guest(); const n = tidy(raw); return n.length < 2 || isBad(n) ? guest() : n; }
export const CHAT = 80;
const OUTSIDE = /https?:|www\.|[a-z0-9]\s*(\.|\bdot\b)\s*(com|net|gg|org|io|xyz|me|tv|co)\b|@\w+\.|(\d[\s.\-()]*){7,}|\b(discord|snapchat|snap ?me|instagram|insta|tiktok|whats ?app|telegram|kik)\b/;
export function cleanChat(raw) {
  if (typeof raw !== 'string') return null;
  const text = raw.slice(0, 400).normalize('NFKC').replace(/[^\p{L}\p{N}\p{P}\p{S} ]/gu, ' ').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/(.)\1{4,}/gu, '$1$1$1$1').replace(/\s+/g, ' ').trim().slice(0, CHAT).trim();
  if (!text) return null;
  const words = text.split(' '), hidden = [];
  if (OUTSIDE.test(plain(text))) return null;
  let run = '';
  for (const w of [...words, 'stop']) { const l = plain(w).replace(/[^a-z0-9@$!]/g, ''); if (l.length < 3 && w !== 'stop') run += l; else { if (run.length > 2) hidden.push(run); run = ''; } }
  if (hidden.some((h) => INSIDE.some((w) => leet(h, 'i').replace(/ /g, '').includes(w)))) return null;
  return words.map((w) => (/^[\d:.,!?%+\-]+$/.test(w) && !/1488/.test(w) ? w : isBad(w) ? '***' : w)).join(' ');
}
