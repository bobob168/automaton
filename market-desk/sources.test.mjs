import { test } from 'node:test';
import assert from 'node:assert/strict';
import {parseHoldings, parseNews} from './sources.mjs';
test('parses and sorts namespaced 13F rows and preserves option types', () => {
  const xml = `<informationTable><ns:infoTable><ns:nameOfIssuer>Alpha &amp; Co</ns:nameOfIssuer><ns:titleOfClass>COM</ns:titleOfClass><ns:cusip>123</ns:cusip><ns:value>42</ns:value><ns:shrsOrPrnAmt><ns:sshPrnamt>3</ns:sshPrnamt><ns:sshPrnamtType>SH</ns:sshPrnamtType></ns:shrsOrPrnAmt></ns:infoTable><infoTable><nameOfIssuer>Beta</nameOfIssuer><value>99</value><putCall>PUT</putCall></infoTable></informationTable>`;
  const rows = parseHoldings(xml, '2024-12-31');
  assert.equal(rows[0].issuer,'Beta'); assert.equal(rows[0].option,'PUT'); assert.equal(rows[1].issuer,'Alpha & Co'); assert.equal(rows[1].shares,3); assert.equal(rows[1].value,42);
  assert.equal(parseHoldings(xml, '2022-12-31')[1].value,42000);
  assert.equal(parseHoldings(xml, '2023-01-03')[1].value,42);
});
test('rejects missing information tables', () => assert.throws(()=>parseHoldings('<xml/>','2024-12-31')));
test('accepts only official SEC news URLs', () => {
  const items=parseNews('<rss><item><title><![CDATA[Official & update]]></title><link>https://www.sec.gov/news/test</link><pubDate>Mon, 01 Jan 2024 00:00:00 GMT</pubDate></item><item><title>Bad</title><link>https://example.com/</link></item></rss>');
  assert.equal(items.length,1); assert.equal(items[0].title,'Official & update');
});

test('filings worker combines submissions and the official information table', async () => {
  const {getManager} = await import('./sources.mjs');
  const originalFetch = globalThis.fetch;
  const oldAgent = process.env.SEC_USER_AGENT;
  process.env.SEC_USER_AGENT = 'Test Desk test@example.com';
  const requested = [];
  globalThis.fetch = async url => {
    requested.push(url);
    if (url.includes('/submissions/')) return new Response(JSON.stringify({filings:{recent:{form:['13F-HR'],accessionNumber:['0001234567-24-000001'],filingDate:['2024-05-01'],reportDate:['2024-03-31']}}}));
    if (url.endsWith('/index.json')) return new Response(JSON.stringify({directory:{item:[{name:'primary_doc.xml'},{name:'infotable.xml'}]}}));
    if (url.endsWith('/infotable.xml')) return new Response('<informationTable><infoTable><nameOfIssuer>Example</nameOfIssuer><titleOfClass>COM</titleOfClass><cusip>123456789</cusip><value>500</value></infoTable></informationTable>');
    throw new Error(`Unexpected URL ${url}`);
  };
  try {
    const result = await getManager({id:'test',name:'Test',person:'Test',cik:'0001234567'});
    assert.equal(result.holdings[0].value,500);
    assert.equal(result.reportDate,'2024-03-31');
    assert.match(result.source,/www\.sec\.gov\/Archives/);
    assert.equal(requested.length,3);
  } finally {
    globalThis.fetch = originalFetch;
    if (oldAgent === undefined) delete process.env.SEC_USER_AGENT; else process.env.SEC_USER_AGENT = oldAgent;
  }
});
