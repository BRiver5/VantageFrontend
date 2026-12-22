// Отдельная точка входа лаборатории контролов (dev): та же страница, что /dev/ui, но без оболочки сайта.
import '../domGuard'
import { createRoot } from 'react-dom/client'
import '../index.css'
import { installSettings } from '../settings/apply'
import UiLab from './UiLab'

installSettings()
createRoot(document.getElementById('root')!).render(<UiLab />)
