import '../src/style.css'
export const metadata = {
  title: 'スマブラ戦績記録',
  description:
    '対戦相手を選んで勝敗を記録。連勝数、キャラ別の勝率、世界戦闘力の変化を確認できます。',
  icons: { icon: '/mark.svg' },
  manifest: '/manifest.webmanifest',
}
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  )
}
