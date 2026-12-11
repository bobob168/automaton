const $ = id => document.getElementById(id);
const money = n => n >= 1e9 ? `$${(n/1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n/1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;
const date = value => { const d = new Date(value); return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'}); };
const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
async function api(url) { const response = await fetch(url); const body = await response.json(); if (!response.ok) throw new Error(body.error || 'Data unavailable.'); return body; }
function empty(target, title, detail) { target.replaceChildren(); const box = el('div','empty'); box.append(el('div','empty-icon','◌'), el('strong','',title), el('p','',detail)); target.append(box); }
let requestId = 0;
async function loadHoldings() {
  const current = ++requestId, body = $('holdings-body');
  $('total').textContent = '—'; $('filing-meta').textContent = 'Loading SEC filing…'; $('holding-count').textContent = '13F DATA · SEC EDGAR'; $('filing-link').href = 'https://www.sec.gov/edgar/search/';
  $('filing-status').textContent = '●  LOADING'; empty(body,'Fetching the filing','Retrieving the latest reported positions.');
  try {
    const data = await api(`/api/holdings?manager=${encodeURIComponent($('manager').value)}`);
    if (current !== requestId) return;
    const total = data.holdings.reduce((sum,row)=>sum + row.value, 0);
    $('total').textContent = money(total); $('filing-meta').textContent = `As of ${date(data.reportDate)} · Filed ${date(data.filingDate)}${data.form.endsWith('/A') ? ' · Amendment may be partial' : ''}`;
    $('filing-link').href = data.source; $('holding-count').textContent = `${data.holdings.length.toLocaleString()} REPORTED LINES · ${data.form}`;
    $('filing-status').textContent = '●  DATA LOADED'; body.replaceChildren();
    const list = el('div','holding-list');
    data.holdings.slice(0,6).forEach((row, index) => {
      const line = el('div','holding-row');
      const top = el('div','holding-top'); const name = el('div','stock-name');
      name.append(el('span','stock-index',String(index+1).padStart(2,'0')),el('span','',row.issuer));
      const value = el('div','stock-value',money(row.value)); top.append(name,value);
      const bottom = el('div','holding-bottom'); bottom.append(el('span','',`${row.title}${row.option ? ` · ${row.option}` : ''} · ${row.cusip}`),el('span','',total ? `${(row.value/total*100).toFixed(1)}%` : '—'));
      const track = el('div','bar-track'); const bar = el('div','bar'); bar.style.width = `${total ? Math.min(100,row.value/total*100) : 0}%`; track.append(bar); line.append(top,bottom,track); list.append(line);
    });
    body.append(list);
  } catch (err) { if (current !== requestId) return; $('filing-meta').textContent = 'Filing unavailable'; $('filing-status').textContent = '●  SOURCE UNAVAILABLE'; empty(body,'Unable to load holdings',err.message); }
}
async function loadNews() {
  const body = $('news-list'); $('news-status').textContent = '●  LOADING'; empty(body,'Fetching the headlines','Checking the official SEC news feed.');
  try {
    const data = await api('/api/news'); body.replaceChildren();
    if (!data.items.length) { empty(body,'No headlines found','The SEC feed returned no readable headlines.'); $('news-status').textContent = '●  NO ITEMS'; return; }
    data.items.slice(0,5).forEach(item=>{ const a=el('a','news-item'); a.href=item.url; a.target='_blank'; a.rel='noreferrer'; const meta=el('div','news-meta'); meta.append(el('span','news-tag','SEC NEWS'),el('span','',date(item.date))); a.append(meta,el('strong','',item.title),el('span','news-read','Read release ↗')); body.append(a); });
    $('news-status').textContent = '●  DATA LOADED';
  } catch(err) { $('news-status').textContent = '●  SOURCE UNAVAILABLE'; empty(body,'Unable to load news',err.message); }
}
$('today').textContent = new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}).toUpperCase();
try { const data = await api('/api/managers'); data.managers.forEach(manager=>{ const option=el('option','',`${manager.name} · ${manager.person}`); option.value=manager.id; $('manager').append(option); }); loadHoldings(); loadNews(); } catch { empty($('holdings-body'),'Unable to load managers','Please refresh and try again.'); }
$('manager').addEventListener('change', loadHoldings);
for (const id of ['refresh','refresh-main']) $(id).addEventListener('click',()=>{loadHoldings();loadNews();});
