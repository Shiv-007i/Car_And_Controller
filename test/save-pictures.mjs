// Dev only: writes the pictures that test/capture.html sends. It listens on this computer only and accepts nothing but the known names.
import fs from 'node:fs';
import http from 'node:http';
http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3210');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') return res.end();
  if (req.method !== 'POST' || !/^\/(public\/(cars|maps)\/[a-z]+\.(webp|jpg)|public\/film\.jpg|public\/share\.jpg|src\/film\.webm)$/.test(req.url)) return res.writeHead(403).end();
  const parts = [];
  req.on('data', (d) => parts.push(d)).on('end', () => { const body = Buffer.concat(parts); fs.writeFileSync(`.${req.url}`, body); res.end(`${req.url} ${body.length >> 10} kB`); });
}).listen(3299, '127.0.0.1', () => console.log('ready'));
