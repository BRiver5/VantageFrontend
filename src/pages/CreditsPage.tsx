/** Источники: чьи значки и записи звучат и рисуются на сайте. Лицензия CC BY требует назвать авторов */
const ICON_AUTHORS = [
  'Lorc',
  'Delapouite',
  'Skoll',
  'sbed',
  'Caro Asercion',
  'DarkZaitzev',
  'Willdabeast',
  'Carl Olsen',
  'HeavenlyDog',
  'Badges',
  'Cathelineau',
  'Felbrigg',
  'SeregaCthtuf',
  'Zeromancer',
  'Faithtoken',
  'Sparker',
  'lucasms',
]
const STEPS: [string, string, string][] = [
  ['Камень и земля', 'Hiking Boot Footsteps on Stone', 'Fission9'],
  ['Дерево', 'Indoor Footsteps', 'WakuWakuWakuWaku'],
  ['Трава', 'running in grass', 'EvanSki'],
  ['Вода', 'Running on grass with wet feet', 'nathanaelsams'],
]

export default function CreditsPage() {
  return (
    <section className="book-page cr-page">
      <h1 className="book-title gold-text">Источники</h1>
      <h2>Значки</h2>
      <p>
        <a href="https://game-icons.net" target="_blank" rel="noreferrer">
          game-icons.net
        </a>
        ,{' '}
        <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">
          CC BY 3.0
        </a>
        , цвет изменён. Авторы: {ICON_AUTHORS.join(', ')} и другие участники проекта.
      </p>
      <h2>Звуки шагов</h2>
      <p>
        <a href="https://freesound.org" target="_blank" rel="noreferrer">
          freesound.org
        </a>
        , CC0.
      </p>
      <ul>
        {STEPS.map(([where, title, author]) => (
          <li key={where}>
            {where}: «{title}», {author}
          </li>
        ))}
      </ul>
    </section>
  )
}
