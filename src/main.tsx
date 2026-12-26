import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { read, write } from './storage.ts'
import './style.css'

const root = createRoot(document.getElementById('root')!)
try {
  root.render(
    <App
      initial={read(localStorage)}
      persist={(before, after) => write(localStorage, before, after)}
    />,
  )
} catch {
  root.render(
    <main>
      <p role="alert">
        戦績を読み込めませんでした。データは上書きしていません。サイトの保存設定を確認してください。
      </p>
    </main>,
  )
}
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker
    .register('./sw.js')
    .catch(() => console.warn('オフライン準備に失敗しました'))
