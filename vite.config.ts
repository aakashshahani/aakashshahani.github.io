import http from 'node:http'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Three of the projects only allow the published portfolio to show them in a frame. While developing,
 * pass each through a port of its own without that one rule. This exists only in `npm run dev`.
 */
const passThrough = (sites: Record<number, string>): Plugin => ({
  name: 'pass-through',
  apply: 'serve',
  configureServer(server) {
    const open = Object.entries(sites).map(([port, site]) =>
      http.createServer((req, res) => {
        void fetch(site + (req.url ?? '/'), { method: req.method === 'HEAD' ? 'HEAD' : 'GET' }).then(async (r) => {
          const head: Record<string, string> = {}
          r.headers.forEach((v, k) => { if (!/^(content-(encoding|length|security-policy)|x-frame-options|transfer-encoding|strict-transport-security|set-cookie)$/i.test(k)) head[k] = v })
          res.writeHead(r.status, head)
          res.end(Buffer.from(await r.arrayBuffer()))
        }).catch(() => { res.writeHead(502); res.end() })
      }).on('error', () => {}).listen(Number(port), 'localhost'))
    server.httpServer?.on('close', () => open.forEach((s) => s.close()))
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), passThrough({ 5191: 'https://highwater-brown.vercel.app', 5192: 'https://splatforge3d.vercel.app', 5193: 'https://scholarlens-research.vercel.app' })],
})
