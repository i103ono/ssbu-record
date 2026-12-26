const paths = {
  ホーム: 'M3 10 12 3l9 7v10H15v-7H9v7H3z',
  対戦: 'M3 3h4l12 12-4 4L3 7z M14 20l6-6m-3 3 4 4 M14 6l3-3h4v4l-4 4 M7 13l-4 4m1-3 6 6m-3-3-4 4',
  分析: 'M4 4v16h17M9 15v-5m5 5V4m5 11V8',
  履歴: 'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l3 2',
  設定: 'M5 3v5m0 4v9M12 3v10m0 4v4M19 3v3m0 4v11M3 8h4v4H3zM10 13h4v4h-4zM17 6h4v4h-4z',
}
export type Tab = keyof typeof paths
export type Page = Tab | '結果'

export function Navigation({ page, go }: { page: Page; go: (p: Page) => void }) {
  const tab = page === '結果' ? '対戦' : page
  return (
    <nav aria-label="メイン">
      {(Object.keys(paths) as Tab[]).map((item) => (
        <button
          key={item}
          aria-current={tab === item ? 'page' : undefined}
          onClick={() => go(item)}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d={paths[item]} />
          </svg>
          {item}
        </button>
      ))}
    </nav>
  )
}
