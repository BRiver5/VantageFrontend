/** Импорт из Long Story Short: ответы на вопросы сервера о навыках по владениям из LSS. */
import { ApiError, getCharacter, resolvePending } from '../../api'
import { DEFAULT_SKILLS, type Prompt } from '../../types/character'

const norm = (s: unknown) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[\s-]+/g, '_')
const SKILL_LABEL = new Map(DEFAULT_SKILLS.map((s) => [norm(s.label), s.key]))
const skillOf = (v: unknown, label: unknown) => {
  const a = norm(v)
  const b = norm(label)
  for (const s of DEFAULT_SKILLS) if (a === s.key || a.endsWith(`.${s.key}`) || a.endsWith(`_${s.key}`)) return s.key
  return SKILL_LABEL.get(b) ?? SKILL_LABEL.get(a) ?? null
}

/** Вопросы о навыках: выбираем варианты, которые совпали с владениями LSS. Остальное — игроку */
export async function answerSkillPrompts(id: string, skills: string[], expertise: string[]): Promise<number> {
  let total = 0
  const tried = new Set<string>()
  for (let round = 0; round < 12; round++) {
    const ch = await getCharacter(id).catch(() => null)
    const next = ch?.pending_decisions?.find((d) => !tried.has(d.id))
    if (!next) break
    tried.add(next.id)
    let res
    try {
      res = await resolvePending(id, next.id, {})
    } catch (e) {
      if (e instanceof ApiError) continue
      break
    }
    const prompt = res?.prompt as Prompt | null | undefined
    if (res?.status !== 'needs_input' || !prompt) continue
    const answers: Record<string, unknown> = {}
    let ok = true
    for (const input of prompt.inputs) {
      const opts = input.options ?? []
      const asSkill = opts.map((o) => ({ o, key: skillOf(o.value, o.label) }))
      const isSkill = input.type === 'skill' || (asSkill.length > 0 && asSkill.filter((x) => x.key).length >= asSkill.length * 0.6)
      if (!isSkill) {
        if (input.required) ok = false
        continue
      }
      const want = /компетент|экспертиз|expert/i.test(`${prompt.title} ${input.label}`) ? expertise : skills
      const need = Math.max(1, input.count ?? input.max ?? 1)
      const chosen = asSkill
        .filter((x) => x.key && want.includes(x.key))
        .slice(0, need)
        .map((x) => x.o.value)
      if (chosen.length < need) {
        ok = false
        continue
      }
      answers[input.key] = input.multiple || input.type === 'multi_choice' || need > 1 ? chosen : chosen[0]
    }
    if (!ok || Object.keys(answers).length === 0) continue
    const done = await resolvePending(id, next.id, { [prompt.key]: answers }).catch(() => null)
    if (done?.status === 'completed') total += Object.values(answers).flat().length
  }
  return total
}
