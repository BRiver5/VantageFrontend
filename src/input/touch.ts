/**
 * Сенсорный экран: фокус в поле ввода поднимает клавиатуру и закрывает пол-экрана.
 */

/** Главный указатель — палец. */
export const isTouch = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches

/**
 * autoFocus для поиска над списком: с мышью печатать можно сразу, на телефоне клавиатура
 * открывается только касанием поля — иначе она прячет список, ради которого окно открыли.
 */
export const focusSearch = (): boolean => !isTouch()
