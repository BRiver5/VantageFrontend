/**
 * Монеты: цена с миниатюрой монеты своей валюты и картинка монеты для кошелька.
 */
import type { Cost } from './api'
import { CURRENCY_RU, formatCost, formatCostAmount, resolveCost } from './equipment'
import copperCoin from './assets/coins/copper.webp'
import silverCoin from './assets/coins/silver.webp'
import electrumCoin from './assets/coins/electrum.webp'
import goldCoin from './assets/coins/gold.webp'
import platinumCoin from './assets/coins/platinum.webp'
import { Img } from './media'

const COIN_SRC = {
  cp: copperCoin,
  sp: silverCoin,
  ep: electrumCoin,
  gp: goldCoin,
  pp: platinumCoin,
} as const

/**
 * Цена с миниатюрой монеты той валюты, в которой она указана.
 * Сумму пишем рядом, единицу не дублируем — её несёт сама иконка.
 */
export function PriceMark({
  cost,
  costCopper,
  className,
}: {
  cost?: Cost | null
  costCopper?: number | null
  className?: string
}) {
  const resolved = resolveCost(cost, costCopper)
  if (!resolved) return null
  const label = formatCost(resolved, null) ?? ''
  return (
    <span className={['price-mark', className].filter(Boolean).join(' ')} title={label}>
      <Img src={COIN_SRC[resolved.currency]} alt={CURRENCY_RU[resolved.currency]} />
      <b>{formatCostAmount(resolved.amount)}</b>
    </span>
  )
}

/** Картинка монеты нужной валюты — для кошелька и монет внутри предметов */
export function CoinImg({
  currency,
  size = 18,
  className,
}: {
  currency: keyof typeof COIN_SRC
  size?: number
  className?: string
}) {
  return (
    <Img
      src={COIN_SRC[currency]}
      alt={CURRENCY_RU[currency]}
      width={size}
      height={size}
      className={['coin-img', className].filter(Boolean).join(' ')}
      draggable={false}
    />
  )
}
