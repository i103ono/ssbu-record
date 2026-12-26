// Package both original icons in one self-contained SVG without resampling either PNG.
import { readFileSync, writeFileSync } from 'node:fs'
function portrait(name, offset) {
  const png = readFileSync('icons/' + name + '.png').toString('base64')
  return (
    '<image x="' +
    offset +
    '" y="' +
    offset +
    '" width="40" height="40" href="data:image/png;base64,' +
    png +
    '"/>'
  )
}
writeFileSync(
  'icons/homura_hikari.svg',
  [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">',
    '<title>ホムラ&amp;ヒカリ</title>',
    portrait('homura', 0),
    portrait('hikari', 24),
    '</svg>',
  ].join('\n'),
)
