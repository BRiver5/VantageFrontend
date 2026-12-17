/**
 * Точка входа: защита DOM, стили, настройки до первого кадра, провайдеры (вход, термины,
 * боковая панель) и роутер вокруг App. Почему без StrictMode — ниже.
 */
import './domGuard' // ДО первого рендера: защита от расширений-переводчиков
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
// стили Leaflet — до своих, как раньше: карты теперь в ленивых чанках, а порядок каскада должен остаться прежним
import 'leaflet/dist/leaflet.css'
import './index.css'
import App from './App.tsx'
import ErrorBoundary from './ErrorBoundary.tsx'
import { AuthProvider } from './auth/AuthContext.tsx'
import { TermsProvider } from './terms/terms.tsx'
import { SidePanelProvider } from './sidePanel/SidePanel.tsx'
import { PANEL_KINDS } from './sidePanel/kinds.tsx'
import { TermLinkCatcher } from './terms/TermDrawer.tsx'
import { installSettings } from './settings/apply'

// масштаб шрифта и «меньше движения» — до первого кадра
installSettings()

// StrictMode отключён: двойной dev-монтаж ломает инициализацию 3D-кубиков —
// @3d-dice/dice-box поднимает свой WebGL-контекст и WASM-физику на общем
// контейнере #dice-box-stage (см. src/dice/DiceRoller.tsx) и не переживает
// повторный init. В проде StrictMode и так не действует.
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <BrowserRouter>
      <AuthProvider>
        <TermsProvider>
          <SidePanelProvider kinds={PANEL_KINDS}>
            <TermLinkCatcher />
            <App />
          </SidePanelProvider>
        </TermsProvider>
      </AuthProvider>
    </BrowserRouter>
  </ErrorBoundary>,
)
