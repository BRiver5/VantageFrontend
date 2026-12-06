/**
 * Свет и обзор карты. Движок — src/scene/light: что загораживает (стены и
 * объекты с высотой), видимость, источники и уровень света как у сервера,
 * карта освещённости поверх кадра. Здесь — прежние имена для стола.
 */
export { eyeSights, inSight, lightOrigin, levelAt, type Sight } from '../../scene/light/engine'
export { drawLighting as drawDarkness, EXPLORED_SHADE } from '../../scene/light/lightmap'
