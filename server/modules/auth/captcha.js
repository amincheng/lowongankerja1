import { randomBytes, randomInt } from 'node:crypto';
import sharp from 'sharp';

const challenges = new Map();
const lifetime = 5 * 60 * 1000;

// Draw the digits as strokes so the production container needs no system fonts.
const digits = [
  'M9 0C-2 0 -2 30 9 30S20 0 9 0Z',
  'M3 7L10 0V30M3 30H17',
  'M1 7C3 -5 23 -1 16 11L1 30H18',
  'M1 3Q19 -5 16 7Q15 13 7 14C25 13 18 37 1 28',
  'M14 30V0L0 21H19',
  'M17 0H3L1 14C23 4 23 38 1 28',
  'M16 0Q1 4 1 21C1 34 18 33 18 21S2 10 1 21',
  'M0 0H18L5 30',
  'M9 14C-14 0 32 -7 9 14C-18 32 36 38 9 14Z',
  'M2 30Q17 26 17 9C17 -4 0 -3 0 9S16 20 17 9'
];

async function captchaImage(answer) {
  const strokes = [...answer].map((digit, index) =>
    `<path transform="translate(${14 + index * 32 + randomInt(-3, 4)} ${randomInt(8, 17)}) rotate(${randomInt(-15, 16)} 9 15)" d="${digits[digit]}"/>`
  ).join('');
  const lines = Array.from({ length: 5 }, () =>
    `<path d="M0 ${randomInt(54)} Q90 ${randomInt(-40, 95)} 174 ${randomInt(54)}"/>`
  ).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="348" height="108" viewBox="0 0 174 54">
    <rect width="174" height="54" fill="#edf5ee"/>
    <g fill="none" stroke="#163f30" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${strokes}</g>
    <g fill="none" stroke="#529477" opacity=".65" stroke-width="1.5">${lines}</g>
  </svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return 'data:image/png;base64,' + png.toString('base64');
}

setInterval(() => {
  for (const [id, entry] of challenges) {
    if (entry.expires <= Date.now()) challenges.delete(id);
  }
}, 60000).unref();

export async function issueCaptcha(ip) {
  const captchaId = randomBytes(24).toString('hex');
  const answer = String(randomInt(100000)).padStart(5, '0');
  const image = await captchaImage(answer);
  if (challenges.size >= 10000) challenges.delete(challenges.keys().next().value);
  challenges.set(captchaId, { ip, answer, expires: Date.now() + lifetime });
  return { captchaId, image };
}

export function consumeCaptcha(ip, { captchaId, captchaAnswer } = {}) {
  const entry = challenges.get(captchaId);
  if (!entry || entry.ip !== ip) return false;
  challenges.delete(captchaId);
  return entry.expires > Date.now() && entry.answer === captchaAnswer;
}
