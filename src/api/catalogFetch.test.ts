import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchPage, getBookContents, getBookFull, getEditions, getMetaEnums, getOne, getSubList } from './catalog'

/** Ответ сервера на каждый запрос; запоминает адреса */
function serve(status: number, body: unknown) {
  const urls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      urls.push(url)
      return new Response(JSON.stringify(body), { status })
    }),
  )
  return urls
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('запросы каталога: адреса и ответ на ошибку', () => {
  it('список и запись: JSON, ошибка — Error «ресурс: статус»', async () => {
    const urls = serve(200, { items: [{ id: 'a' }], total: 1 })
    expect((await fetchPage('creatures', { edition: null })).total).toBe(1)
    expect(urls[0]).toBe('/api/creatures?skip=0&limit=50')

    serve(404, { detail: 'class not found' })
    await expect(fetchPage('classes', { edition: null })).rejects.toThrow(new Error('classes: 404'))
    await expect(getOne('classes', 'x')).rejects.toThrow(new Error('classes: 404'))
    await expect(getBookFull('b')).rejects.toThrow(new Error('book: 404'))
    await expect(getBookContents('b')).rejects.toThrow(new Error('contents: 404'))
  })

  it('под-список: массив или { items }, ошибка — пустой список', async () => {
    const urls = serve(200, [{ id: 's' }])
    expect(await getSubList('classes', 'c', 'subclasses')).toEqual([{ id: 's' }])
    expect(urls[0]).toBe('/api/classes/c/subclasses')
    serve(200, { items: [{ id: 't' }] })
    expect(await getSubList('classes', 'c', 'subclasses')).toEqual([{ id: 't' }])
    serve(500, { detail: 'boom' })
    expect(await getSubList('classes', 'c', 'subclasses')).toEqual([])
  })

  it('редакции и справочники: ошибка и обрыв сети — null', async () => {
    serve(404, {})
    expect(await getEditions('spells', 'nope-1')).toBeNull()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('network'))),
    )
    expect(await getEditions('spells', 'nope-2')).toBeNull()
    expect(await getMetaEnums()).toBeNull()
  })
})
