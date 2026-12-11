# Market Desk

A standalone, read-only research dashboard. The filings and news workers independently request official SEC data; the UI combines their results and ranks reported 13F lines by value. These are deterministic source workers, not LLM agents. No brokerage actions, notifications, account creation, mock data, or paid services are enabled.

## Run

Requires Node.js 20 or newer and network access to `data.sec.gov` and `www.sec.gov`.

```sh
SEC_USER_AGENT='Your Organization contact@example.com' node market-desk/server.mjs
```

Open http://localhost:4173. Set `PORT` to change the listening port. Supply a real contact email in `SEC_USER_AGENT` as required by SEC fair-access guidance. Requests are cached in memory for 15 minutes. If the SEC is unreachable or rejects a request, the dashboard shows the error instead of fabricating data.

## Scope and limitations

- Five curated managers, latest recent 13F-HR or amendment, top six lines shown; the total is the sum of all parsed 13F lines. Some filings may have no readable XML attachment. 13F holdings are not complete portfolios: they exclude many asset types and short positions, can include options, and may be filed up to 45 days after quarter end. Values are as reported, not live quotes. Amendments may not be complete replacements. Tickers are not inferred from CUSIPs.
- There is no congressional trade feed, actual buy/sell feed, automated pattern analysis, AI reasoning, historical charts, or text delivery yet. In particular, a change in reported holdings is not itself a verified trade. The dashboard labels these gaps rather than inventing results.
- Headlines are SEC press releases, not a comprehensive market news feed. Source URLs lead to SEC filings and releases. Check the original filing before making decisions; this is not investment advice.
- SEC endpoints may require fair-access identification and can block certain networks. This sandbox may not have outbound access to SEC domains, but a deployment with appropriate access can fetch the data. No user data is sent to the SEC other than the configured User-Agent.

Run parser tests with `node --test market-desk/sources.test.mjs`.
