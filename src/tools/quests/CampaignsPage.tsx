/**
 * Кампании доски заданий (/tools/quests/campaigns): выбор заготовки и сама кампания по ссылке
 * (/tools/quests/campaigns/:campaign-:seed). Кампанию собирает сервер по зерну.
 */
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Dices } from 'lucide-react'
import { getCampaign, getCampaigns, type CampaignInfo, type QuestCampaign } from '../../api/questCampaigns'
import { useGlobalEdition } from '../../editions/useEdition'
import { countLabel } from '../../lib/plural'
import { Button } from '../../ui/kit'
import { Campaign } from './Campaign'
import { PartyBar, partyOf, partyQuery, QuestsHead, rememberParty, type Party } from './PartyBar'

const HUB = '/tools/quests/campaigns'
const SEED_MAX = 2 ** 31

export default function CampaignsPage() {
  const { campaignId } = useParams()
  return <section className="qb-page">{campaignId ? <CampaignView key={campaignId} id={campaignId} /> : <CampaignList />}</section>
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
  return <Campaign campaign={campaign} back={`${HUB}?${partyQuery({ level, size, theme, edition })}`} />
}
