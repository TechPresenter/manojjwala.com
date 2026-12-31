// Copies the curated font files from @fontsource into public/fonts, so the site serves its own fonts.
import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
const list = JSON.parse(readFileSync('src/lib/fonts.json', 'utf8'))
mkdirSync('public/fonts', { recursive: true })
let n = 0
for (const f of Object.values(list)) for (const w of f.weights) for (const s of ['devanagari', 'latin', 'latin-ext']) {
  const name = `${f.pkg}-${s}-${w}-normal.woff2`; const from = join('node_modules/@fontsource', f.pkg, 'files', name)
  if (existsSync(from)) { cpSync(from, join('public/fonts', name)); n++ } else console.warn('missing', name)
}
// Inter is used by the admin only.
for (const w of [400, 500, 600, 700]) for (const s of ['latin', 'latin-ext']) { const name = `inter-${s}-${w}-normal.woff2`; cpSync(join('node_modules/@fontsource/inter/files', name), join('public/fonts', name)); n++ }
console.log(`${n} font files copied`)
