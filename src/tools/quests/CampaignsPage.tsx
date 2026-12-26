/**
 * Кампании доски заданий (/tools/quests/campaigns): выбор заготовки и сама кампания по ссылке
 * (/tools/quests/campaigns/:campaign-:seed). Кампанию собирает сервер по зерну. Ниже — официальные
 * кампании (official/): готовый пересказ, адрес без зерна.
 */
import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Dices, Eye, Link2 } from 'lucide-react'
import { getCampaign, getCampaigns, type CampaignInfo, type QuestCampaign } from '../../api/questCampaigns'
import { useGlobalEdition } from '../../editions/useEdition'
import { useCopy } from '../../hooks/useCopy'
import { countLabel } from '../../lib/plural'
import { Button, buttonClass } from '../../ui/kit'
import { Campaign } from './Campaign'
import { loadOfficial, SHOWN, officialOf, type OfficialInfo } from './official'
import { useSpoiler } from './spoiler'
import { useCampaignParty, type PartyControl } from './party'
import { PartyBar, partyOf, partyQuery, QuestsHead, rememberParty, type Party } from './PartyBar'

const HUB = '/tools/quests/campaigns'
const SEED_MAX = 2 ** 31

export default function CampaignsPage() {
  const { campaignId } = useParams()
  const official = campaignId ? officialOf(campaignId) : undefined
  return (
    <section className="qb-page is-camps">
      {official ? <OfficialView key={official.id} info={official} /> : campaignId ? <CampaignView key={campaignId} id={campaignId} /> : <CampaignList />}
    </section>
  )
}

function CampaignList() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [globalEdition] = useGlobalEdition()
  const [list, setList] = useState<CampaignInfo[] | null>(null)
  const [levelMax, setLevelMax] = useState(16)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    getCampaigns().then(
      (r) => {
        setList(r.campaigns)
        setLevelMax(r.level_max)
      },
      () => setFailed(true),
    )
  }, [])
  const asked = partyOf(params, globalEdition)
  const party = { ...asked, level: Math.min(asked.level, levelMax) }
  const change = (next: Party) => {
    rememberParty(next, party.theme)
    setParams(partyQuery(next), { replace: true })
  }
  const start = (c: CampaignInfo) => navigate(`${HUB}/${c.id}-${Math.floor(Math.random() * SEED_MAX)}?${partyQuery(party)}`)
  return (
    <>
      <QuestsHead value="campaigns" party={party} />
      <PartyBar party={party} onChange={change} levelMax={levelMax} />
      {failed && <p className="qb-board-msg">Не удалось связаться с сервером.</p>}
      {!failed && !list && <p className="qb-board-msg">Загружаем кампании…</p>}
      <ul className="qb-camps">
        {list?.map((c) => (
          <li key={c.id}>
            <div>
              <h2>{c.label}</h2>
              <p>{c.about}</p>
              <small>
                Готовая кампания · {countLabel(c.acts, ['акт', 'акта', 'актов'])} · вечеров: {c.evenings}
              </small>
            </div>
            <Button variant="frame" onClick={() => start(c)}>
              <Dices aria-hidden="true" /> Собрать
            </Button>
          </li>
        ))}
      </ul>
      <h2 className="qb-h qb-camps-h">Официальные кампании</h2>
      <ul className="qb-camps">
        {SHOWN.map((o) => (
          <li key={o.id}>
            <div>
              <h3>{o.label}</h3>
              <p>{o.about}</p>
              <small>
                {o.draft ? 'Краткий пересказ, на сайте скрыт' : 'Подробный сценарий для мастера'} · {countLabel(o.acts, ['акт', 'акта', 'актов'])} · уровни{' '}
                {o.levels[0]}–{o.levels[1]}
              </small>
            </div>
            <Link className={buttonClass({ variant: 'frame' })} to={`${HUB}/${o.id}`}>
              Открыть
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

function CampaignView({ id }: { id: string }) {
  const [params] = useSearchParams()
  const [globalEdition] = useGlobalEdition()
  const m = /^([a-z_]+)-(\d+)$/.exec(id)
  const { level, size, theme, edition } = partyOf(params, globalEdition)
  const [campaign, setCampaign] = useState<QuestCampaign | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!m) return
    let live = true
    setFailed(false)
    getCampaign({ campaign: m[1], seed: Number(m[2]), level, size, theme, edition }).then(
      (c) => live && setCampaign(c),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, level, size, theme, edition])

  if (!m) return <p className="qb-board-msg">Такой кампании нет.</p>
  if (!campaign) return <p className="qb-board-msg">{failed ? 'Не удалось связаться с сервером.' : 'Собираем кампанию…'}</p>
  const query = partyQuery({ level, size, theme, edition })
  const meta = [
    `уровни ${campaign.level}–${campaign.level_to}`,
    `героев: ${campaign.size}`,
    campaign.theme ? campaign.theme_label : null,
    `правила ${campaign.edition}`,
  ]
  return <CampaignScreen campaign={campaign} back={`${HUB}?${query}`} link={`${HUB}/${id}?${query}`} meta={meta.filter(Boolean).join(' · ')} />
}

function OfficialView({ info }: { info: OfficialInfo }) {
  const [campaign, setCampaign] = useState<QuestCampaign | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    loadOfficial(info).then(
      (c) => live && setCampaign(c),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
  }, [info])
  if (!campaign) return <p className="qb-board-msg">{failed ? 'Не удалось загрузить кампанию.' : 'Загружаем кампанию…'}</p>
  const books = [...new Set([info.book, ...campaign.acts.flatMap((a) => a.book ?? [])])]
  const meta = (
    <>
      Официальная кампания · уровни {info.levels[0]}–{info.levels[1]} · правила {campaign.edition} ·{' '}
      {books.map((id, i) => (
        <Fragment key={id}>
          {i > 0 && ' · '}
          <Link className={buttonClass({ variant: 'link' })} to={`/books/${id}`}>
            {books.length > 1 ? `Книга ${i + 1}` : 'Страница книги'}
          </Link>
        </Fragment>
      ))}
    </>
  )
  return <OfficialScreen book={campaign} link={`${HUB}/${info.id}`} meta={meta} />
}

function OfficialScreen({ book, link, meta }: { book: QuestCampaign; link: string; meta: ReactNode }) {
  const { campaign, ...party } = useCampaignParty(book)
  return <CampaignScreen campaign={campaign} back={HUB} link={link} meta={meta} party={party} />
}

/** Сначала то, что можно видеть игрокам, сюжет — по кнопке */
function CampaignScreen({ campaign, back, link, meta, party }: { campaign: QuestCampaign; back: string; link: string; meta: ReactNode; party?: PartyControl }) {
  const [open, setOpen] = useSpoiler(campaign.id)
  const { copied, copy } = useCopy()
  if (open) return <Campaign campaign={campaign} back={back} meta={meta} party={party} onHide={() => setOpen(false)} />
  return (
    <div className="qb-dossier">
      <nav className="qb-nav">
        <Link to={back} className={buttonClass({ variant: 'link' })}>
          <ArrowLeft aria-hidden="true" /> Кампании
        </Link>
      </nav>
      {copied && (
        <p className="it-added" role="status">
          {copied}
        </p>
      )}
      <h1 className="qb-title">{campaign.title}</h1>
      <p className="qb-meta">{meta}</p>
      <p className="qb-synopsis">{campaign.pitch}</p>
      <div className="qb-teaser-actions">
        <Button variant="frame" onClick={() => copy(`${window.location.origin}${link}`, 'Ссылка скопирована')}>
          <Link2 aria-hidden="true" /> Скопировать ссылку для мастера
        </Button>
        <Button variant="flat" onClick={() => setOpen(true)}>
          <Eye aria-hidden="true" /> Открыть сюжет: спойлеры
        </Button>
      </div>
    </div>
  )
}
