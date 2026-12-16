import { readFileSync } from 'node:fs';

const readDomains = file => new Set(readFileSync(new URL(file, import.meta.url), 'utf8').trim().split(/\r?\n/));
const disposableDomains = readDomains('./disposable-email-domains.txt');
const publicDomains = readDomains('./public-email-domains.txt');

function matchesDomain(normalizedEmail, domains) {
  let domain = normalizedEmail.slice(normalizedEmail.lastIndexOf('@') + 1);
  for (let separator = domain.indexOf('.'); separator !== -1; separator = domain.indexOf('.')) {
    if (domains.has(domain)) return true;
    domain = domain.slice(separator + 1);
  }
  return false;
}

export const isDisposableEmail = email => matchesDomain(email, disposableDomains);
export const isCorporateEmail = email => !isDisposableEmail(email) && !matchesDomain(email, publicDomains);
