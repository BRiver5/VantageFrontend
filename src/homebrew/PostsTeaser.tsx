/**
 * «Лента» на главной: три поста — популярные за неделю, не хватает — свежие. Пост ведёт на свою страницу,
 * «Читать ещё» — в ленту. На узком экране посты листаются вбок.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, MessageCircle, Play } from 'lucide-react'
import { listPosts, type Post } from '../api'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { splitPost } from './postBody'
import { KIND_SHORT } from './kinds'
import { HexAva } from './rows'
<<<<<<< HEAD
import { useAsync } from '../hooks/useAsync'
=======
import { ago } from '../lib/time'
>>>>>>> 9c96b3d (lib/time: общие форматы дат и «N мин назад»)

const SHOW = 3

/** Текст поста без разметки и строк-карточек */
export function postExcerpt(text: string): string {
  return splitPost(text)
    .flatMap((s) => (s.t === 'md' ? [s.src] : []))
    .join('\n')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,6}\s+|>\s?|[-*+]\s+|\d+\.\s+)/gm, '')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/(^|[\s(])[*_]([^*_\s][^*_]*)[*_](?=[\s).,!?:;]|$)/g, '$1$2')
    .replace(/\\([\\`*_{}[\]()#+\-.!>~|])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

async function teaserPosts(): Promise<Post[]> {
  const top = (await listPosts({ sort: 'top', days: 7, limit: SHOW })).items
  if (top.length >= SHOW) return top
  const fresh = (await listPosts({ sort: 'new', limit: SHOW * 2 })).items
  const seen = new Set(top.map((p) => p.id))
  return [...top, ...fresh.filter((p) => !seen.has(p.id))].slice(0, SHOW)
}

export function PostsTeaser({ className }: { className?: string }) {
  const [posts, setPosts] = useState<Post[] | null>(null)
  useAsync(
    [],
    () => teaserPosts(),
    setPosts,
    () => setPosts([]),
  )
  if (!posts?.length) return null
  return (
    <section className={`pt-wrap${className ? ` ${className}` : ''}`} aria-label="Лента">
      <header className="sec-head">
        <h2>Лента</h2>
        <Link to="/feed">Читать ещё</Link>
      </header>
      <ol className="pt-row">
        {posts.map((p) => (
          <li key={p.id}>
            <Teaser p={p} />
          </li>
        ))}
      </ol>
    </section>
  )
}

function Teaser({ p }: { p: Post }) {
  const name = p.author.display_name || p.author.nickname || 'Автор удалён'
  const media = p.media?.[0]
  const picture = media?.kind === 'image' ? media.url : (p.homebrew?.data.image ?? null)
  const text = postExcerpt(p.text)
  return (
    <Link to={`/posts/${p.id}`} className="pt">
      <span className="pt-head">
        <HexAva name={name} avatar={p.author.avatar_url} />
        <b>{name}</b>
        <time dateTime={p.created_at}>{ago(p.created_at)}</time>
      </span>
      {picture ? (
        <Img className="pt-pic" src={imageVariant(picture, 'medium')} alt="" loading="lazy" />
      ) : media?.kind === 'video' ? (
        <span className="pt-pic is-video">
          <video src={media.url} preload="metadata" muted playsInline />
          <Play aria-hidden="true" />
        </span>
      ) : null}
      {text && <span className="pt-text">{text}</span>}
      {p.homebrew && (
        <span className="pt-att">
          {KIND_SHORT[p.homebrew.kind]} · <b>{p.homebrew.name}</b>
        </span>
      )}
      <span className="pt-foot">
        <span>
          <Heart aria-hidden="true" /> {p.likes}
        </span>
        <span>
          <MessageCircle aria-hidden="true" /> {p.comments}
        </span>
      </span>
    </Link>
  )
}
