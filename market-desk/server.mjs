import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { managers, getManager, getNews } from './sources.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const port = Number(process.env.PORT || 4173);
const send = (res, status, type, body) => { res.writeHead(status, {'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store'}); res.end(body); };
const json = (res, status, body) => send(res, status, 'application/json; charset=utf-8', JSON.stringify(body));
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/managers') return json(res, 200, {managers});
    if (url.pathname === '/api/holdings') {
      const manager = managers.find(item => item.id === url.searchParams.get('manager'));
      if (!manager) return json(res, 400, {error: 'Unknown manager.'});
      try { return json(res, 200, await getManager(manager)); } catch (err) { return json(res, 502, {error: err.message}); }
    }
    if (url.pathname === '/api/news') {
      try { return json(res, 200, await getNews()); } catch (err) { return json(res, 502, {error: err.message}); }
    }
    const files = {'/': ['index.html','text/html'], '/app.js': ['app.js','text/javascript'], '/style.css': ['style.css','text/css']};
    const file = files[url.pathname];
    if (!file) return send(res, 404, 'text/plain', 'Not found');
    return send(res, 200, `${file[1]}; charset=utf-8`, await readFile(path.join(root, file[0])));
  } catch (err) { return json(res, 500, {error: 'Unexpected server error.'}); }
}).listen(port, '0.0.0.0', () => console.log(`Market Desk listening on port ${port}`));
