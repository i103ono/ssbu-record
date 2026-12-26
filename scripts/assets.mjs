import { cp, readFile, writeFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'

await cp('icons', 'dist/icons', { recursive: true })
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile())
  .map((f) => f.parentPath.replaceAll('\\', '/').slice(4) + '/' + f.name)
  .sort()
const code = await readFile('scripts/offline.js', 'utf8')
const hash = createHash('sha256').update(code)
for (const file of files) hash.update(file).update(await readFile('dist' + file))
await writeFile(
  'dist/sw.js',
  'const version=' +
    JSON.stringify(hash.digest('hex').slice(0, 16)) +
    ', files=' +
    JSON.stringify(files.map((f) => '.' + f)) +
    ';\n' +
    code,
)
