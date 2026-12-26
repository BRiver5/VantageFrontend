import { describe, expect, it, vi } from 'vitest'

vi.mock('pixi.js', () => ({}))
const { textureUrl } = await import('./SceneRenderer')

describe('textureUrl', () => {
  const api = 'https://vantage-api-production-0324.up.railway.app/media/assets/83/x.webp?quality=low'
  it('в разработке картинка сервера — через прокси с того же адреса', () => {
    expect(textureUrl(api, true, 'http://localhost:5180')).toBe('/media/assets/83/x.webp?quality=low')
  })
  it('в сборке и для чужих путей — как есть', () => {
    // свой адрес у WebGL: иначе он берёт из кэша копию, которую <img> скачал без CORS
    expect(textureUrl(api, false, 'http://localhost:5180')).toBe(`${api}&cors=1`)
    expect(textureUrl('/media/a.webp', false, 'http://localhost:5180')).toBe('/media/a.webp')
    expect(textureUrl('https://cdn.example/a.png', false, 'http://localhost:5180')).toBe('https://cdn.example/a.png')
    expect(textureUrl('https://cdn.example/a.png', true, 'http://localhost:5180')).toBe('https://cdn.example/a.png')
    expect(textureUrl('/media/a.webp', true, 'http://localhost:5180')).toBe('/media/a.webp')
  })
})
