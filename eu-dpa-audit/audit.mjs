// Reproducible read-only DNS/ASN/MX/SPF/DMARC + passive HTML script audit of all 27 EU national DPAs + EDPB/EDPS
// Source list: Official EDPB Members directory (https://www.edpb.europa.eu/about-edpb/about-edpb/members_en, fetched 2026-12-21)
// Strictly read-only: passive DNS (A, MX, TXT SPF, _dmarc TXT, Team Cymru ASN) + single GET of public homepage. Never submits forms.
// Requires Node.js 18+ with zero external dependencies.

import dns from 'node:dns/promises';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DPAS = [
  { cc: 'EU', name: 'EDPB (European Data Protection Board)', domain: 'edpb.europa.eu' },
  { cc: 'EU', name: 'EDPS (European Data Protection Supervisor)', domain: 'edps.europa.eu' },
  { cc: 'AT', name: 'Datenschutzbehoerde (DSB)', domain: 'dsb.gv.at' },
  { cc: 'BE', name: 'Gegevensbeschermingsautoriteit (GBA/APD)', domain: 'gegevensbeschermingsautoriteit.be' },
  { cc: 'BG', name: 'Commission for Personal Data Protection (CPDP)', domain: 'cpdp.bg' },
  { cc: 'HR', name: 'Croatian Personal Data Protection Agency (AZOP)', domain: 'azop.hr' },
  { cc: 'CY', name: 'Commissioner for Personal Data Protection', domain: 'dataprotection.gov.cy' },
  { cc: 'CZ', name: 'Office for Personal Data Protection (UOOU)', domain: 'uoou.gov.cz' },
  { cc: 'DK', name: 'Datatilsynet', domain: 'datatilsynet.dk' },
  { cc: 'EE', name: 'Estonian Data Protection Inspectorate (AKI)', domain: 'aki.ee' },
  { cc: 'FI', name: 'Office of the Data Protection Ombudsman', domain: 'tietosuoja.fi' },
  { cc: 'FR', name: 'CNIL', domain: 'cnil.fr' },
  { cc: 'DE', name: 'BfDI (Federal Commissioner)', domain: 'bfdi.bund.de' },
  { cc: 'GR', name: 'Hellenic Data Protection Authority (HDPA)', domain: 'dpa.gr' },
  { cc: 'HU', name: 'NAIH', domain: 'naih.hu' },
  { cc: 'IE', name: 'Data Protection Commission (DPC)', domain: 'dataprotection.ie' },
  { cc: 'IT', name: 'Garante per la protezione dei dati personali', domain: 'garanteprivacy.it' },
  { cc: 'LV', name: 'Data State Inspectorate (DVI)', domain: 'dvi.gov.lv' },
  { cc: 'LT', name: 'State Data Protection Inspectorate (VDAI)', domain: 'vdai.lrv.lt' },
  { cc: 'LU', name: 'CNPD Luxembourg', domain: 'cnpd.lu' },
  { cc: 'MT', name: 'IDPC Malta', domain: 'idpc.org.mt' },
  { cc: 'NL', name: 'Autoriteit Persoonsgegevens (AP)', domain: 'autoriteitpersoonsgegevens.nl' },
  { cc: 'PL', name: 'UODO', domain: 'uodo.gov.pl' },
  { cc: 'PT', name: 'CNPD Portugal', domain: 'cnpd.pt' },
  { cc: 'RO', name: 'ANSPDCP', domain: 'dataprotection.ro' },
  { cc: 'SK', name: 'Office for Personal Data Protection (UOOU SR)', domain: 'dataprotection.gov.sk' },
  { cc: 'SI', name: 'Information Commissioner (IP-RS)', domain: 'ip-rs.si' },
  { cc: 'ES', name: 'AEPD', domain: 'aepd.es' },
  { cc: 'SE', name: 'IMY (Integritetsskyddsmyndigheten)', domain: 'imy.se' },
];

const US_ASN_PATTERNS = [
  { name: 'Amazon AWS', re: /\b(16509|14618|AMAZON)\b/i },
  { name: 'Microsoft Azure', re: /\b(8075|8068|MICROSOFT)\b/i },
  { name: 'Cloudflare', re: /\b(13335|CLOUDFLARE)\b/i },
  { name: 'Google Cloud', re: /\b(15169|396982|GOOGLE)\b/i },
  { name: 'Akamai / Linode', re: /\b(20940|16625|63949|AKAMAI|LINODE)\b/i },
  { name: 'Fastly', re: /\b(54113|FASTLY)\b/i },
  { name: 'Imperva / Incapsula', re: /\b(19551|INCAPSULA|IMPERVA)\b/i },
  { name: 'Sucuri / GoDaddy', re: /\b(30148|26496|SUCURI|GODADDY)\b/i },
  { name: 'DigitalOcean', re: /\b(14061|DIGITALOCEAN)\b/i },
  { name: 'Oracle Cloud', re: /\b(31898|ORACLE)\b/i },
];

const US_MAIL_PATTERNS = [
  { name: 'Microsoft 365 / Exchange Online', re: /protection\.outlook\.com|spf\.protection\.outlook\.com|mail\.protection\.outlook\.com/i },
  { name: 'Google Workspace', re: /google\.com|googlemail\.com|_spf\.google\.com/i },
  { name: 'Proofpoint (US)', re: /pphosted\.com|proofpoint\.com/i },
  { name: 'Mimecast (US)', re: /mimecast\.com/i },
  { name: 'Cisco / Barracuda / US ESP', re: /iphmx\.com|barracudanetworks\.com|sendgrid\.net|amazonses\.com|mailgun\.org|mailchimp|mcsv\.net/i },
];

const US_HTML_PATTERNS = [
  { name: 'Google reCAPTCHA', re: /google\.com\/recaptcha|gstatic\.com\/recaptcha/i },
  { name: 'Cloudflare Turnstile', re: /challenges\.cloudflare\.com\/turnstile/i },
  { name: 'Google Analytics / GTM', re: /googletagmanager\.com|google-analytics\.com/i },
  { name: 'Google Fonts', re: /fonts\.googleapis\.com|fonts\.gstatic\.com/i },
  { name: 'YouTube Embed', re: /youtube\.com\/embed|youtube-nocookie\.com/i },
  { name: 'Cloudflare Insights / CDN', re: /static\.cloudflareinsights\.com|cdnjs\.cloudflare\.com/i },
  { name: 'US Form Backend', re: /formspree\.io|api\.web3forms\.com|usebasin\.com|getform\.io|hsforms\.net|typeform\.com/i },
];

const asnCache = new Map();
async function ipToAsn(ip) {
  const rev = ip.split('.').reverse().join('.');
  try {
    const txts = await dns.resolveTxt(`${rev}.origin.asn.cymru.com`);
    const parts = txts.flat().join('').split('|').map((s) => s.trim());
    const asn = parts[0]?.split(/\s+/)[0] || '';
    const cc = parts[2] || '';
    if (!asn) return null;
    if (!asnCache.has(asn)) {
      try {
        const atxt = await dns.resolveTxt(`AS${asn}.asn.cymru.com`);
        const aparts = atxt.flat().join('').split('|').map((s) => s.trim());
        asnCache.set(asn, { asn, cc: aparts[1] || cc, org: aparts[4] || '' });
      } catch {
        asnCache.set(asn, { asn, cc, org: '' });
      }
    }
    return asnCache.get(asn);
  } catch {
    return null;
  }
}

async function probe(dpa) {
  const row = {
    cc: dpa.cc,
    name: dpa.name,
    domain: dpa.domain,
    resolved_host: '',
    ip: '',
    asn: '',
    asn_country: '',
    asn_org: '',
    us_web_edge: false,
    us_web_provider: '',
    mx_hosts: [],
    us_mail_mx: false,
    us_mail_mx_provider: '',
    spf: null,
    us_mail_spf: false,
    us_mail_spf_provider: '',
    dmarc: null,
    dmarc_enforced: false,
    http_status: null,
    us_html_scripts: [],
  };

  for (const host of [`www.${dpa.domain}`, dpa.domain]) {
    try {
      const ips = await dns.resolve4(host);
      if (ips.length > 0) {
        row.resolved_host = host;
        row.ip = ips[0];
        break;
      }
    } catch {}
  }

  if (row.ip) {
    const info = await ipToAsn(row.ip);
    if (info) {
      row.asn = `AS${info.asn}`;
      row.asn_country = info.cc;
      row.asn_org = info.org;
      const blob = `${info.asn} ${info.org}`;
      for (const p of US_ASN_PATTERNS) {
        if (p.re.test(blob)) {
          row.us_web_edge = true;
          row.us_web_provider = p.name;
          break;
        }
      }
      if (!row.us_web_edge && info.cc === 'US') {
        row.us_web_edge = true;
        row.us_web_provider = `Other US ASN (${row.asn})`;
      }
    }
  }

  try {
    const mx = await dns.resolveMx(dpa.domain);
    const exchanges = mx.sort((a, b) => a.priority - b.priority).map((m) => m.exchange.toLowerCase());
    row.mx_hosts = exchanges;
    const mxStr = exchanges.join(' ');
    for (const p of US_MAIL_PATTERNS) {
      if (p.re.test(mxStr)) {
        row.us_mail_mx = true;
        row.us_mail_mx_provider = p.name;
        break;
      }
    }
  } catch {}

  try {
    const txts = await dns.resolveTxt(dpa.domain);
    const spf = txts.map((t) => t.join('')).find((s) => /^v=spf1\b/i.test(s));
    if (spf) {
      row.spf = spf;
      for (const p of US_MAIL_PATTERNS) {
        if (p.re.test(spf)) {
          row.us_mail_spf = true;
          row.us_mail_spf_provider = p.name;
          break;
        }
      }
    }
  } catch {}

  try {
    const dtxts = await dns.resolveTxt(`_dmarc.${dpa.domain}`);
    const dmarc = dtxts.map((t) => t.join('')).find((s) => /^v=DMARC1\b/i.test(s));
    if (dmarc) {
      row.dmarc = dmarc;
      row.dmarc_enforced = /\bp=(reject|quarantine)\b/i.test(dmarc);
    }
  } catch {}

  const fetchHost = row.resolved_host || dpa.domain;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(`https://${fetchHost}/`, {
      method: 'GET',
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'User-Agent': 'FormHaven-EU-Audit/1.0 (+https://formhaven.net/tools/eu-form-checker)' },
    });
    clearTimeout(t);
    row.http_status = res.status;
    const html = (await res.text()).slice(0, 350000);
    for (const p of US_HTML_PATTERNS) {
      if (p.re.test(html)) {
        row.us_html_scripts.push(p.name);
      }
    }
  } catch {}

  row.us_any = row.us_web_edge || row.us_mail_mx || row.us_mail_spf || row.us_html_scripts.length > 0;
  return row;
}

const results = await Promise.all(DPAS.map((d) => probe(d)));
fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify({ measured_at: new Date().toISOString(), count: results.length, results }, null, 2));

const nat = results.filter((r) => r.cc !== 'EU');
const usWeb = nat.filter((r) => r.us_web_edge);
const usMail = nat.filter((r) => r.us_mail_mx || r.us_mail_spf);
const usScripts = nat.filter((r) => r.us_html_scripts.length > 0);
const usAny = nat.filter((r) => r.us_any);
const noDmarc = nat.filter((r) => !r.dmarc);

console.log(`=== 27 EU National GDPR Regulators (measured ${new Date().toISOString()}) ===`);
console.log(`US Web/TLS Edge (ASN): ${usWeb.length}/27 (${((usWeb.length/27)*100).toFixed(1)}%)`);
console.log(`US Mail (MX or SPF):   ${usMail.length}/27 (${((usMail.length/27)*100).toFixed(1)}%)`);
console.log(`US Scripts on Home:    ${usScripts.length}/27 (${((usScripts.length/27)*100).toFixed(1)}%)`);
console.log(`ANY US Touchpoint:     ${usAny.length}/27 (${((usAny.length/27)*100).toFixed(1)}%)`);
console.log(`Missing DMARC:         ${noDmarc.length}/27 (${((noDmarc.length/27)*100).toFixed(1)}%)`);
console.log('\n--- Breakdown ---');
for (const r of results) {
  const flags = [];
  if (r.us_web_edge) flags.push(`WEB:${r.us_web_provider}(${r.asn})`);
  if (r.us_mail_mx) flags.push(`MX:${r.us_mail_mx_provider}`);
  if (r.us_mail_spf && !r.us_mail_mx) flags.push(`SPF:${r.us_mail_spf_provider}`);
  if (r.us_html_scripts.length) flags.push(`HTML:[${r.us_html_scripts.join(', ')}]`);
  if (!r.dmarc) flags.push('NO_DMARC');
  console.log(`${r.cc} | ${r.domain.padEnd(34)} | ${flags.length ? flags.join(' | ') : 'CLEAN_EU'}`);
}
