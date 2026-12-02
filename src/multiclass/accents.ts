/** Цвета классов в составе мультикласса: метки в таблице, полоса состава, счётчики */
export const MC_ACCENTS = ['#e4c46e', '#7fb8e6', '#7fd1a4', '#e68fae', '#e9a764', '#b9a2f2', '#6fd0cf', '#d8d27a']
export const accentOf = (i: number) => MC_ACCENTS[i % MC_ACCENTS.length]
