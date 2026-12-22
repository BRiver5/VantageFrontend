/**
 * UI-кит: единственный источник контролов. Новый экран берёт кнопки, окна, вкладки и поля отсюда,
 * свой класс кнопки или окна не заводит (сторож: npm run check:ui). Стили — src/styles/ui/kit.css.
 */
export { Button, IconButton, CloseButton, type ButtonProps, type ButtonVariant, type ButtonTone, type IconButtonProps } from './Button'
export { buttonClass } from './buttonClass'
export { Modal, type ModalProps } from './Modal'
export { Menu, MenuItem, type MenuProps } from './Menu'
export { Tabs, Segmented, type TabOption, type TabsProps } from './Tabs'
export {
  TextField,
  TextArea,
  Select,
  Checkbox,
  Slider,
  NumberStepper,
  type TextFieldProps,
  type CheckboxProps,
  type SliderProps,
  type NumberStepperProps,
} from './Inputs'
