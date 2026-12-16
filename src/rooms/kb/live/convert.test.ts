import { describe, expect, it } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import { docToMd, mdToDoc } from './convert'

const round = (md: string) => docToMd(mdToDoc(md))

describe('заметка ⇄ живой редактор', () => {
  const canonical = [
    '## Впечатление\n\n## Кто здесь\n\n## Что можно найти\n',
    'Просто текст с **жирным**, _курсивом_ и ~~зачёркнутым~~.\n',
    'Строка\nи перенос внутри абзаца\n',
    'Идите к [[Мельница]] или к [[Старый Кузнец|кузнецу]], а ![[Слухи]] встроены.\n',
    'Ссылка [на сайт](https://example.com) и `код`.\n',
    '- один\n- два\n  - вложенный\n- три\n',
    '1. первый\n2. второй\n',
    '- [ ] найти ключ\n- [x] открыть дверь\n',
    '> Цитата\n>\n> вторая строка цитаты\n',
    '> [!tip] Зацепка\n> Как герои узнают о деле.\n',
    ':::secret id=k3f9a0 Кто убийца\nМельник.\n:::\n',
    '```board\n{"h":360,"items":[]}\n```\n',
    '```random\nСлухи\n- Огни на болотах\n- Долг гильдии\n```\n',
    '@Embed[creature:goblin]\n',
    'Встроенное @Embed[item:rope] в тексте.\n',
    '![карта](https://example.com/map.png)\n',
    '| к6 | Событие |\n| --- | --- |\n| 1 | Дождь |\n',
    '```js\nconst a = 1\n```\n',
    '---\n',
    'Теги #город и #север.\n',
  ]
  for (const md of canonical) {
    it(`без потерь: ${md.split('\n')[0].slice(0, 40)}`, () => {
      expect(round(md)).toBe(md)
    })
  }

  it('разметка в обычном тексте экранируется и не ломается при повторном сохранении', () => {
    const doc: JSONContent = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: '1. не список, *не курсив*, [[не ссылка]] и snake_case' }] },
        { type: 'paragraph', content: [{ type: 'text', text: '# не заголовок' }] },
        { type: 'paragraph', content: [{ type: 'text', text: '- не пункт' }] },
      ],
    }
    const md = docToMd(doc)
    const back = mdToDoc(md)
    expect(back.content!.map((n) => n.type)).toEqual(['paragraph', 'paragraph', 'paragraph'])
    expect(back.content![0].content).toEqual([{ type: 'text', text: '1. не список, *не курсив*, [[не ссылка]] и snake_case' }])
    expect(round(md)).toBe(md)
  })

  it('жирный и курсив вместе', () => {
    const doc: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'a ', marks: [{ type: 'bold' }] },
            { type: 'text', text: 'b', marks: [{ type: 'bold' }, { type: 'italic' }] },
            { type: 'text', text: ' c' },
          ],
        },
      ],
    }
    const md = docToMd(doc)
    expect(md).toBe('**a** **_b_** c\n')
    expect(round(md)).toBe(md)
  })

  it('тайна без номера и пустая выноска', () => {
    expect(round(':::secret\nТекст\n:::\n')).toBe(':::secret\nТекст\n:::\n')
    const md = docToMd({ type: 'doc', content: [{ type: 'callout', attrs: { kind: 'note', fold: '', title: '' }, content: [{ type: 'paragraph' }] }] })
    expect(md).toBe('> [!note]\n')
  })

  it('пустая страница', () => {
    expect(round('')).toBe('')
    expect(mdToDoc('')).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] })
  })
})
