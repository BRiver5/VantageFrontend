// Стенд сверки шага «Характеристики» мастера создания (pagecheck.mjs с CLICK): AbilitiesStep с черновиком в состоянии.
// Кости — свои, предсказуемые: 4к6 даёт одну и ту же последовательность на любой версии.
// ?ed=2014|2024 — редакция, ?m=roll|array|pointbuy|manual — способ по умолчанию.
import '../../../src/domGuard'
import { useCallback, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../../../src/index.css'
import { installSettings } from '../../../src/settings/apply'
import { registerDiceRoller } from '../../../src/dice/diceControl'
import AbilitiesStep from '../../../src/create/steps/AbilitiesStep'
import { initialDraft, type AbilityMethod, type CharacterDraft } from '../../../src/create/draft'
import type { Edition } from '../../../src/editions/edition'

installSettings()
const opt = new URLSearchParams(location.search)
let seq = 0
registerDiceRoller(async (notation) => {
  const n = parseInt(notation, 10) || 1
  return Array.from({ length: n }, (_, i) => 1 + ((seq++ * 5 + i * 3) % 6))
})

function App() {
  const [draft, setDraft] = useState<CharacterDraft>(() => ({
    ...initialDraft('private', (opt.get('ed') ?? '2024') as Edition),
    abilityMethod: (opt.get('m') ?? 'roll') as AbilityMethod,
  }))
  const update = useCallback((patch: Partial<CharacterDraft>) => setDraft((d) => ({ ...d, ...patch })), [])
  return (
    <div style={{ width: 1100 }}>
      <AbilitiesStep draft={draft} update={update} />
      <pre id="draft">{JSON.stringify({ m: draft.abilityMethod, s: draft.baseScores, p: draft.rolledPool, r: draft.abilityRolls })}</pre>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
