// Independent source workers. Only fixed, official SEC endpoints are fetched.
export const managers = [
  {id:'berkshire', name:'Berkshire Hathaway', person:'Warren Buffett', cik:'0001067983'},
  {id:'bridgewater', name:'Bridgewater Associates', person:'Bridgewater', cik:'0001350694'},
  {id:'citadel', name:'Citadel Advisors', person:'Ken Griffin', cik:'0001423053'},
  {id:'soros', name:'Soros Fund Management', person:'Soros Fund', cik:'0001029160'},
  {id:'scion', name:'Scion Asset Management', person:'Michael Burry', cik:'0001649339'},
];
const cache = new Map();
async function sec(url) {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.time < 15 * 60_000) return cached.text;
  const agent = process.env.SEC_USER_AGENT;
  if (!agent || !agent.includes('@')) throw new Error('Set SEC_USER_AGENT to your organization and contact email to request SEC data.');
  let response;
  try { response = await fetch(url, {headers: {'User-Agent': agent, 'Accept': 'application/json, application/xml, text/xml, */*'}, signal: AbortSignal.timeout(12000)}); }
  catch { throw new Error('Could not reach the SEC. Check network access and try again.'); }
  if (!response.ok) throw new Error(`SEC request failed (HTTP ${response.status}). Try again later.`);
  const text = await response.text();
  cache.set(url, {time: Date.now(), text});
  return text;
}
function decode(s='') { return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).trim(); }
function tag(text, name) { const match = text.match(new RegExp(`<(?:[\\w.-]+:)?${name}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${name}\\s*>`, 'i')); return match ? decode(match[1]) : ''; }
export function parseHoldings(xml, filingDate) {
  const rows = [...xml.matchAll(/<(?:[\w.-]+:)?infoTable\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?infoTable\s*>/gi)];
  if (!rows.length) throw new Error('This filing does not contain a readable 13F information table.');
  // The updated form applies to filings made on or after January 3, 2023.
  const multiplier = filingDate < '2023-01-03' ? 1000 : 1;
  return rows.map(([, row]) => ({issuer: tag(row,'nameOfIssuer'), title: tag(row,'titleOfClass'), cusip: tag(row,'cusip'), value: Number(tag(row,'value')) * multiplier, shares: Number(tag(row,'sshPrnamt')), unit: tag(row,'sshPrnamtType'), option: tag(row,'putCall')})).filter(r => r.issuer && Number.isFinite(r.value)).sort((a,b)=>b.value-a.value);
}
export function parseNews(xml) {
  return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item\s*>/gi)].map(([,item]) => ({title: tag(item,'title'), url: tag(item,'link'), date: tag(item,'pubDate')})).filter(i => i.title && /^https:\/\/www\.sec\.gov\//i.test(i.url)).slice(0,8);
}
export async function getNews() { return {items: parseNews(await sec('https://www.sec.gov/news/pressreleases.rss')), checkedAt: new Date().toISOString(), source: 'https://www.sec.gov/news/pressreleases.rss'}; }
export async function getManager(manager) {
  const data = JSON.parse(await sec(`https://data.sec.gov/submissions/CIK${manager.cik}.json`));
  const r = data.filings?.recent;
  if (!r?.form) throw new Error('SEC submissions were not available for this manager.');
  const index = r.form.findIndex(form => form === '13F-HR' || form === '13F-HR/A');
  if (index < 0) throw new Error('No recent 13F holdings report found in SEC submissions.');
  const accession = r.accessionNumber[index].replaceAll('-', '');
  const base = `https://www.sec.gov/Archives/edgar/data/${Number(manager.cik)}/${accession}`;
  const listing = JSON.parse(await sec(`${base}/index.json`));
  const files = listing.directory?.item || [];
  // Information tables are separate XML attachments; filenames vary by filer.
  const candidates = files.filter(f => /\.xml$/i.test(f.name) && !/^primary_doc\.xml$/i.test(f.name) && /^[a-zA-Z0-9_.-]+$/.test(f.name));
  let holdings;
  for (const file of candidates.slice(0, 8)) {
    const xml = await sec(`${base}/${file.name}`);
    if (/<(?:[\w.-]+:)?infoTable\b/i.test(xml)) { holdings = parseHoldings(xml, r.filingDate[index]); break; }
  }
  if (!holdings) throw new Error('No readable holdings attachment found for this filing.');
  return {manager, holdings, filingDate:r.filingDate[index], reportDate:r.reportDate[index], form:r.form[index], source:`${base}/${r.accessionNumber[index]}-index.htm`, checkedAt:new Date().toISOString()};
}
