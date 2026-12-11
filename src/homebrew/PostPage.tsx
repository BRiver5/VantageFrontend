/** Пост: /posts/:id — сам пост и обсуждение под ним */
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Lock } from 'lucide-react'
import { getPost, type Post } from '../api'
import { useAuth } from '../auth/AuthContext'
import { ReviewsPanel } from '../reviews/Reviews'
import { PostItem, confirmDeletePost } from './posts'

export default function PostPage() {
  const { id = '' } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { hash } = useLocation()
  const [p, setP] = useState<Post | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setP(null)
    setError(null)
    getPost(id)
      .then((x) => alive && setP(x))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Пост не найден'))
    return () => {
      alive = false
    }
  }, [id, user?.id])

  useEffect(() => {
    if (p && hash === '#comments') document.getElementById('comments')?.scrollIntoView({ block: 'start' })
  }, [p, hash])

  return (
    <section className="post-page">
      <Link to="/homebrew" className="back-link">
        <ArrowLeft aria-hidden="true" /> Лента
      </Link>
      {error ? (
        <div className="it-empty">
          <Lock aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : !p ? (
        <p className="status-line">Открываем…</p>
      ) : (
        <>
          <PostItem
            full
            p={p}
            onChange={setP}
            onDelete={(x) =>
              void confirmDeletePost(x).then(
                (ok) => ok && navigate('/homebrew', { replace: true }),
                (e: unknown) => setError(e instanceof Error ? e.message : 'Не получилось'),
              )
            }
          />
          <div id="comments" className="hb-comments">
            <ReviewsPanel entity="posts" id={p.id} ratings={false} />
          </div>
        </>
      )}
    </section>
  )
}
