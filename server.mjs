import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { extname } from 'node:path'
import { gzipSync } from 'node:zlib'

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
const files = new Map()
for (const file of readdirSync('dist', { recursive: true })) {
  const type = mime[extname(file)]
  if (!type) continue
  const data = readFileSync('dist/' + file)
  const gzip = /^(text|image\/svg)/.test(type) ? gzipSync(data) : null
  files.set('/' + file, { type, data, gzip })
}
if (!files.has('/index.html')) throw Error('Missing production build')
createServer((req, res) => {
  const path = req.url.split('?')[0]
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  if (path === '/health') return res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok')
  const file = files.get(path === '/' ? '/index.html' : path)
  if (!file) return res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found')
  const compress = file.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] || '')
  const body = compress ? file.gzip : file.data
  res.writeHead(200, {
    'Content-Type': file.type,
    'Content-Length': body.length,
    ...(compress ? { 'Content-Encoding': 'gzip' } : {}),
    Vary: 'Accept-Encoding',
    'Cache-Control': path.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache',
    'Content-Security-Policy':
      "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  })
  res.end(body)
}).listen(Number(process.env.PORT || 3000), '0.0.0.0', () =>
  console.log('Taxflow listening on port', process.env.PORT || 3000),
)
