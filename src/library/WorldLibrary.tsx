/** Вкладка «Библиотека» на странице мира: общая библиотека, только книги этого мира. */
import LibraryHub from './LibraryHub'

export default function WorldLibrary({ settingEn }: { settingEn: string; worldName: string }) {
  return <LibraryHub settingEn={settingEn} />
}
