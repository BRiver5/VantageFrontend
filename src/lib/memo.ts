/**
 * Кэш одного значения по ключу. Ключ — список, сравнивается поэлементно по ссылкам
 * (мазки, объекты карты, размеры): поменялось хоть что-то — старое значение освобождается
 * через free и строится новое. Для дорогих текстур сцены, которые живут, пока сцена та же.
 */
export class KeyedMemo<V> {
  private key: readonly unknown[] | null = null
  private val: V | null = null
  private readonly free: (v: V) => void

  constructor(free: (v: V) => void = () => {}) {
    this.free = free
  }

  /** Текущее значение (null — ещё не строили или сбросили) */
  get value(): V | null {
    return this.val
  }

  /** Значение для key: прежнее, если ключ тот же, иначе make() */
  get(key: readonly unknown[], make: () => V): V {
    const old = this.key
    if (this.val !== null && old && old.length === key.length && key.every((k, i) => k === old[i])) return this.val
    this.drop()
    const v = make()
    this.key = key
    this.val = v
    return v
  }

  /** Освободить и забыть */
  drop() {
    if (this.val !== null) this.free(this.val)
    this.forget()
  }

  /** Забыть, не освобождая: ресурс уже пропал сам (например, вместе с контекстом WebGL) */
  forget() {
    this.val = null
    this.key = null
  }
}
