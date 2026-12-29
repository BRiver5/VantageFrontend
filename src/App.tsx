/**
 * Оболочка приложения: боковое меню, подсказки терминов, синхронизация избранного и все маршруты.
 * Тяжёлые разделы грузятся своими чанками (lazyRoute), страница показывается через RouteReadyGate.
 */
import { useNavOriginTracker } from './lib/navOrigin'
import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './auth/AuthContext'
import { BestiaryPage, BackgroundsPage, EquipmentPage, FeatsPage, ItemsPage, RacesPage, SpellsPage, TerminsPage } from './pages/CatalogPage'
import ClassesPage from './pages/ClassesPage'
import BookPage from './pages/BookPage'
import SettingPage from './pages/SettingPage'
// PDF.js тяжёлый — грузится, только когда открывают книгу
const BookReaderPage = lazy(() => import('./reader/ReaderPage'))
const NovelPage = lazy(() => import('./library/NovelPage'))
const LibraryHubPage = lazy(() => import('./library/LibraryHub'))
const NovelReaderPage = lazy(() => import('./library/EpubReader'))
// печать листа и карточек заклинаний — своя вёрстка A4, грузится по требованию
const CharacterPrintPage = lazy(() => import('./print/CharacterPrintPage'))
const MapPainterPage = lazy(() => import('./homebrew/world/map/MapPainterPage'))
const CityPage = lazy(() => import('./homebrew/world/city/CityPage'))
const DiceWorkbenchPage = lazy(() => import('./dice/workbench/WorkbenchPage'))
const SpellCardsPage = lazy(() => import('./print/SpellCardsPage'))
// демо сцены — только в разработке: в сборку для сайта не попадает
const DemoScenePage = import.meta.env.DEV ? lazy(() => import('./scene/DemoScenePage')) : null
const BattlePage = lazy(() => import('./scene/battles/BattlePage'))
const DemoSoundPage = import.meta.env.DEV ? lazy(() => import('./rooms/audio/DemoSoundPage')) : null
const UiLab = import.meta.env.DEV ? lazy(() => import('./dev/UiLab')) : null
const SpellIcons = import.meta.env.DEV ? lazy(() => import('./dev/SpellIcons')) : null
const CreditsPage = lazy(() => import('./pages/CreditsPage'))
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import { MeRedirect } from './users/OwnProfile'
import { TerminDetailPage } from './pages/details/TerminDetail'
import { EquipmentDetailPage } from './pages/details/EquipmentDetail'
import { ItemDetailPage } from './pages/details/ItemDetail'
import { FeatDetailPage } from './pages/details/FeatDetail'
import { BackgroundDetailPage } from './pages/details/BackgroundDetail'
import { SubclassDetailPage } from './pages/details/SubclassDetail'
import { RaceDetailPage, SubraceDetailPage } from './pages/details/RaceDetail'
import { CreatureDetailPage } from './pages/details/CreatureDetail'
import { SpellDetailPage } from './pages/details/SpellDetail'
import DiceRoller from './dice/DiceRoller'
import { FavoritesSync } from './favorites/FavoriteStar'
import RouteReadyGate from './RouteReadyGate'
import { useAppShell } from './shell'
import { SearchProvider } from './search/GlobalSearch'
import { TermDetailPage, TermsIndexPage } from './terms/TermPages'
import { LanguageDetailPage, LanguagesIndexPage } from './languages/LanguagePages'
import { Sidebar } from './shell/Sidebar'
import { TermTipHost } from './terms/TermTipHost'
import { HomePage } from './pages/home/HomePage'
import { AppTabBar } from './shell/AppTabBar'
import { ScrollToTop } from './shell/ScrollToTop'
import { SettingsHost } from './settings/SettingsHost'
import { TourHost } from './tours/TourHost'
import { lazyRoute, prefetchLazyRoutes } from './lazyRoute'

// Тяжёлые разделы — своими чанками; после первого кадра подгружаются в фоне (см. lazyRoute.ts)
const CharacterEditorPage = lazyRoute(() => import('./pages/CharacterEditorPage'))
const CharactersPage = lazyRoute(() => import('./pages/CharactersPage'))
const RoomsPage = lazyRoute(() => import('./pages/RoomsPage'))
const RoomPage = lazyRoute(() => import('./rooms/RoomPage'))
const CreateCharacterWizard = lazyRoute(() => import('./create/CreateCharacterWizard'))
const LevelUpWizard = lazyRoute(() => import('./create/LevelUpWizard'))
const PublicProfilePage = lazyRoute(() => import('./users/PublicProfilePage'))
const ModerationPage = lazyRoute(() => import('./reviews/ModerationPage'))
const InitiativePage = lazyRoute(() => import('./initiative/InitiativePage'))
const ToolsPage = lazyRoute(() => import('./tools/ToolsPage'))
const EncounterPage = lazyRoute(() => import('./tools/EncounterPage'))
const EncounterGuidePage = lazyRoute(() => import('./tools/EncounterGuidePage'))
const GeneratorsPage = lazyRoute(() => import('./tools/GeneratorsPage'))
const GeneratorsLab = lazyRoute(() => import('./tools/generators/lab/LabPage'))
const QuestBoardPage = lazyRoute(() => import('./tools/quests/QuestBoardPage'))
const CampaignsPage = lazyRoute(() => import('./tools/quests/CampaignsPage'))
const PuzzlesPage = lazyRoute(() => import('./tools/quests/PuzzlesPage'))
const FavoritesPage = lazyRoute(() => import('./favorites/FavoritesPage'))
const CollectionPage = lazyRoute(() => import('./favorites/CollectionPage'))
const WorkshopPage = lazyRoute(() => import('./homebrew/HomebrewPage'))
const FeedPage = lazyRoute(() => import('./homebrew/HomebrewPage').then((m) => ({ default: m.FeedPage })))
const HomebrewEditPage = lazyRoute(() => import('./homebrew/HomebrewEditPage'))
const HomebrewViewPage = lazyRoute(() => import('./homebrew/HomebrewViewPage'))
const PostPage = lazyRoute(() => import('./homebrew/PostPage'))

/** Пока грузится чанк страницы — та же заставка, что у RouteReadyGate */
function RouteFallback() {
  return (
    <div className="page-boot" role="status" aria-live="polite" aria-busy="true">
      <p className="page-boot-text">Листаем кодекс…</p>
    </div>
  )
}

/* ---------- Приложение ---------- */

export default function App() {
  const { app } = useAppShell()
  useNavOriginTracker()
  useEffect(() => prefetchLazyRoutes(), [])
  return (
    <SearchProvider>
      <div className="app-shell">
        <ScrollToTop />
        <Sidebar />
        <TermTipHost />
        <FavoritesSync />
        <main className="page">
          <RouteReadyGate>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                {DemoSoundPage && (
                  <Route
                    path="/demo/sound"
                    element={
                      <Suspense fallback={<p className="status-line">Готовим звук…</p>}>
                        <DemoSoundPage />
                      </Suspense>
                    }
                  />
                )}
                {UiLab && (
                  <Route
                    path="/dev/ui"
                    element={
                      <Suspense fallback={null}>
                        <UiLab />
                      </Suspense>
                    }
                  />
                )}
                {SpellIcons && (
                  <Route
                    path="/dev/spell-icons"
                    element={
                      <Suspense fallback={null}>
                        <SpellIcons />
                      </Suspense>
                    }
                  />
                )}
                {DemoScenePage && (
                  <Route
                    path="/demo/scene"
                    element={
                      <Suspense fallback={<p className="status-line">Готовим сцену…</p>}>
                        <DemoScenePage />
                      </Suspense>
                    }
                  />
                )}
                <Route path="/classes" element={<ClassesPage />}>
                  <Route index element={null} />
                  <Route path=":id" element={null} />
                </Route>
                <Route path="/subclasses/:id" element={<SubclassDetailPage />} />
                <Route path="/races" element={<RacesPage />} />
                <Route path="/races/:id" element={<RaceDetailPage />} />
                <Route path="/subraces/:id" element={<SubraceDetailPage />} />
                <Route path="/backgrounds" element={<BackgroundsPage />} />
                <Route path="/backgrounds/:id" element={<BackgroundDetailPage />} />
                <Route path="/feats" element={<FeatsPage />} />
                <Route path="/feats/:id" element={<FeatDetailPage />} />
                <Route path="/spells" element={<SpellsPage />} />
                <Route path="/spells/:id" element={<SpellDetailPage />} />
                <Route path="/equipment" element={<EquipmentPage />} />
                <Route path="/equipment/:id" element={<EquipmentDetailPage />} />
                <Route path="/items" element={<ItemsPage />} />
                <Route path="/items/:id" element={<ItemDetailPage />} />
                <Route path="/bestiary" element={<BestiaryPage />} />
                <Route path="/bestiary/:id" element={<CreatureDetailPage />} />
                <Route path="/initiative" element={<Navigate to="/tools/initiative" replace />} />
                <Route path="/tools" element={<ToolsPage />} />
                <Route path="/tools/initiative" element={<InitiativePage />} />
                <Route path="/tools/encounter" element={<EncounterPage />} />
                <Route path="/tools/encounter/how" element={<EncounterGuidePage />} />
                <Route path="/tools/generators" element={<GeneratorsPage />} />
                <Route path="/tools/generators/:genId" element={<GeneratorsPage />} />
                {/* черновик «Доска»: задел под инструмент подготовки к игре; убрать вместе с src/tools/generators/lab */}
                <Route path="/tools/generators/lab/:variant?/:genId?" element={<GeneratorsLab />} />
                <Route path="/tools/quests" element={<QuestBoardPage />} />
                <Route path="/tools/quests/campaigns" element={<CampaignsPage />} />
                <Route path="/tools/quests/campaigns/:campaignId" element={<CampaignsPage />} />
                <Route
                  path="/tools/quests/campaigns/:campaignId/map/:battleId"
                  element={
                    <Suspense fallback={<p className="status-line">Загружаем карту…</p>}>
                      <BattlePage />
                    </Suspense>
                  }
                />
                <Route path="/tools/quests/:questId" element={<QuestBoardPage />} />
                <Route path="/tools/puzzles" element={<PuzzlesPage />} />
                <Route path="/favorites" element={<FavoritesPage />} />
                <Route path="/collections/:id" element={<CollectionPage />} />
                <Route path="/feed" element={<FeedPage />} />
                <Route path="/homebrew" element={<WorkshopPage />} />
                <Route path="/homebrew/new/:kind" element={<HomebrewEditPage />} />
                <Route path="/homebrew/:id/edit" element={<HomebrewEditPage />} />
                <Route
                  path="/homebrew/:id/map"
                  element={
                    <Suspense fallback={<p className="status-line">Открываю редактор карты…</p>}>
                      <MapPainterPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/homebrew/:id/city/:cityId"
                  element={
                    <Suspense fallback={<p className="status-line">Открываю город…</p>}>
                      <CityPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/dice"
                  element={
                    <Suspense fallback={<p className="status-line">Расставляем склянки…</p>}>
                      <DiceWorkbenchPage />
                    </Suspense>
                  }
                />
                <Route path="/homebrew/:id" element={<HomebrewViewPage />} />
                <Route path="/posts/:id" element={<PostPage />} />
                <Route
                  path="/credits"
                  element={
                    <Suspense fallback={null}>
                      <CreditsPage />
                    </Suspense>
                  }
                />
                <Route path="/terms" element={<TermsIndexPage />} />
                <Route path="/terms/:slug" element={<TermDetailPage />} />
                <Route path="/languages" element={<LanguagesIndexPage />} />
                <Route path="/languages/:slug" element={<LanguageDetailPage />} />
                <Route path="/termins" element={<TerminsPage />} />
                <Route path="/termins/:id" element={<TerminDetailPage />} />
                <Route path="/character" element={<Navigate to="/characters" replace />} />
                <Route
                  path="/characters"
                  element={
                    <RequireAuth>
                      <CharactersPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/characters/new"
                  element={
                    <RequireAuth>
                      <CreateCharacterWizard />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/characters/:id/level-up"
                  element={
                    <RequireAuth>
                      <LevelUpWizard />
                    </RequireAuth>
                  }
                />
                <Route path="/characters/:id" element={<CharacterEditorPage />} />
                <Route
                  path="/characters/:id/print"
                  element={
                    <Suspense fallback={<p className="status-line">Готовим лист к печати…</p>}>
                      <CharacterPrintPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/characters/:id/spell-cards"
                  element={
                    <Suspense fallback={<p className="status-line">Готовим карточки…</p>}>
                      <SpellCardsPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/rooms"
                  element={
                    <RequireAuth>
                      <RoomsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/rooms/join/:code"
                  element={
                    <RequireAuth>
                      <RoomsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/rooms/:id"
                  element={
                    <RequireAuth>
                      <RoomPage />
                    </RequireAuth>
                  }
                />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route
                  path="/moderation"
                  element={
                    <RequireAuth>
                      <ModerationPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/me"
                  element={
                    <RequireAuth>
                      <MeRedirect />
                    </RequireAuth>
                  }
                />
                <Route path="/u/:nickname" element={<PublicProfilePage />} />
                <Route path="/__cw-preview" element={<CreateCharacterWizard />} />
                <Route path="/books/:id" element={<BookPage />} />
                <Route
                  path="/books/:id/read"
                  element={
                    <Suspense fallback={<p className="status-line">Раскрываем фолиант…</p>}>
                      <BookReaderPage />
                    </Suspense>
                  }
                />
                <Route path="/settings/:id" element={<SettingPage />} />
                <Route
                  path="/library"
                  element={
                    <Suspense fallback={<p className="status-line">Открываем библиотеку…</p>}>
                      <LibraryHubPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/library/:world/:id"
                  element={
                    <Suspense fallback={<p className="status-line">Снимаем книгу с полки…</p>}>
                      <NovelPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/library/:world/:id/read"
                  element={
                    <Suspense fallback={<p className="status-line">Раскрываем книгу…</p>}>
                      <NovelReaderPage />
                    </Suspense>
                  }
                />
              </Routes>
            </Suspense>
          </RouteReadyGate>
        </main>
        <DiceRoller />
        <SettingsHost />
        <TourHost />
        {app && <AppTabBar />}
      </div>
    </SearchProvider>
  )
}
