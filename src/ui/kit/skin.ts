/**
 * Шкурка экрана (data-skin, styles/ui/skins.css) у элемента: окна и списки рендерятся в body через портал
 * и шкурку предка не наследуют — берут её у того, откуда их открыли.
 */
export const skinAt = (el: Element | null | undefined): string | undefined => (el?.closest('[data-skin]') as HTMLElement | null)?.dataset.skin
