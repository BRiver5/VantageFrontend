import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Vantage API не отдаёт CORS-заголовки, поэтому в dev/preview ходим через прокси.
// API_TARGET переопределяет адрес в dev (например, локальный мок-сервер для проверок)
const API_TARGET = process.env.API_TARGET ?? 'https://vantage-api-production-0324.up.railway.app'
// картинки можно брать с другого адреса: у локальной базы ссылки ведут на боевую медиатеку
const MEDIA_TARGET = process.env.MEDIA_TARGET ?? API_TARGET

const proxy = {
  '/api': {
    target: API_TARGET,
    changeOrigin: true,
    // WebSocket комнат (/api/rooms/{id}/ws) идёт тем же прокси
    ws: true,
  },
  // картинки ассетов (/media/...) — тем же прокси: WebGL берёт их только с CORS, а с того же адреса CORS не нужен
  '/media': {
    target: MEDIA_TARGET,
    changeOrigin: true,
  },
}

// Только dev: /demo/sound слушает стартовую библиотеку звуков из кеша сервера
// (python -m scripts.assets.sound_library скачивает её в vantageserver/data/asset_cache/sounds)
function devSounds(): Plugin {
  const server = resolve(__dirname, '../vantageserver/data')
  return {
    name: 'vantage-dev-sounds',
    apply: 'serve',
    configureServer(s) {
      s.middlewares.use('/dev-sounds/', (req, res, next) => {
        const name = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/^\/+/, '')
        if (!/^[\w.-]+$/.test(name)) return next()
        const file = name === 'starter.json' ? join(server, 'sounds', name) : join(server, 'asset_cache', 'sounds', name)
        if (!existsSync(file)) return next()
        res.setHeader('Content-Type', name.endsWith('.json') ? 'application/json' : 'audio/mpeg')
        res.setHeader('Content-Length', String(statSync(file).size))
        res.setHeader('Accept-Ranges', 'none')
        createReadStream(file).pipe(res)
      })
    },
  }
}

// Декодеры PDF.js: без них не видны рисунки книг в JPEG 2000 и JBIG2. PDF.js сам берёт их по имени из папки
// (wasmUrl в src/reader/pdfKit.ts), поэтому имена без хеша, а версия стоит в адресе папки
function pdfDecoders(): Plugin {
  const pkg = resolve(__dirname, 'node_modules/pdfjs-dist')
  const base = `pdfjs/${JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).version}/`
  const files = readdirSync(join(pkg, 'wasm')).filter((f) => /^(jbig2|openjpeg|qcms)/.test(f))
  return {
    name: 'vantage-pdf-decoders',
    configureServer(s) {
      s.middlewares.use(`/${base}`, (req, res, next) => {
        const name = (req.url ?? '').split('?')[0].replace(/^\/+/, '')
        if (!files.includes(name)) return next()
        res.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : 'application/wasm')
        createReadStream(join(pkg, 'wasm', name)).pipe(res)
      })
    },
    generateBundle() {
      for (const f of files) this.emitFile({ type: 'asset', fileName: base + f, source: readFileSync(join(pkg, 'wasm', f)) })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), devSounds(), pdfDecoders()],
  server: { proxy },
  preview: { proxy },
})
