// Makes the three files for Hostinger (or another hosting with a panel) from this computer's website.
//   node deploy/pack.mjs [--domain=manojjwala.com] [--api=api.manojjwala.com] [--php=C:/xampp/php/php.exe]
// The files hold secret keys. They are for the owner's own hosting only.
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('='))), root = path.resolve(import.meta.dirname, '..'), out = path.join(import.meta.dirname, 'out'), tmp = path.join(out, 'tmp')
const domain = opt.domain || 'manojjwala.com', apiHost = opt.api || `api.${domain}`, php = opt.php || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php')
const run = (cmd, args, cwd) => { const r = spawnSync(cmd, args, { cwd, encoding: 'utf8' }); if (r.status) throw new Error(`${cmd}: ${r.stderr || r.stdout || r.error}`); return r.stdout.trim() }
const read = (file) => Object.fromEntries(readFileSync(file, 'utf8').split(/\r?\n/).map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]))
const fill = (file, values) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n').replace(/^([A-Z_]+)=(.*)$/gm, (all, k) => k in values ? `${k}=${values[k]}` : all)
const zip = (name, dir) => run(process.platform === 'win32' ? 'C:/Windows/System32/tar.exe' : 'bsdtar', ['-a', '-c', '-f', path.join(out, name), ...readdirSync(dir)], dir)

rmSync(out, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true })
// Kept beside this file, so a later package still fits the server that is already running.
const kept = path.join(import.meta.dirname, 'keys.json')
if (!existsSync(kept)) writeFileSync(kept, JSON.stringify({ REVALIDATE_SECRET: randomBytes(24).toString('hex'), JWT_SECRET: randomBytes(32).toString('hex') }))
const keys = JSON.parse(readFileSync(kept, 'utf8')), secret = keys.REVALIDATE_SECRET

// 1. The API: everything outside the open folder, and api/public as public_html.
const api = path.join(root, 'api'), a = path.join(tmp, 'api'); mkdirSync(a)
const seed = path.join(api, 'database/seed/assets') // only a first installation needs them; the pictures themselves are in public/media
for (const d of ['bin', 'config', 'database', 'src']) cpSync(path.join(api, d), path.join(a, d), { recursive: true, filter: (f) => path.resolve(f) !== seed })
for (const d of ['backups', 'geo', 'logs', 'mail', 'private']) { mkdirSync(path.join(a, 'storage', d), { recursive: true }); writeFileSync(path.join(a, 'storage', d, '.keep'), '') }
if (existsSync(path.join(api, 'storage/private'))) cpSync(path.join(api, 'storage/private'), path.join(a, 'storage/private'), { recursive: true })
const cache = [path.join(api, 'public/media/email'), path.join(api, 'public/media/share'), path.join(api, 'public/router.php')] // share and email pictures are made again on the server
cpSync(path.join(api, 'public'), path.join(a, 'public_html'), { recursive: true, filter: (f) => !cache.includes(path.resolve(f)) })
writeFileSync(path.join(a, 'public_html/.user.ini'), 'upload_max_filesize=40M\npost_max_size=42M\nmemory_limit=512M\nmax_execution_time=300\ndisplay_errors=Off\n')
// APP_KEY stays: stored keys of payment and mail services were locked with it. The other two are the server's own.
writeFileSync(path.join(a, '.env'), fill(path.join(api, '.env.example'), { APP_ENV: 'production', APP_DEBUG: '0', WEB_URL: `https://${domain}`, WEB_INTERNAL_URL: `https://${domain}`, DB_HOST: 'localhost', DB_NAME: 'WRITE_HERE', DB_USER: 'WRITE_HERE', DB_PASS: 'WRITE_HERE', APP_KEY: read(path.join(api, '.env')).APP_KEY, JWT_SECRET: keys.JWT_SECRET, REVALIDATE_SECRET: secret, COOKIE_SECURE: '1' }))
// The pictures go in parts of under 9 MB, because file managers in the browser refuse or lose large uploads.
const media = path.join(a, 'public_html/media'), files = readdirSync(media, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name))
let part = 0, size = Infinity
for (const f of files) {
  const n = statSync(f).size; if (size + n > 9e6) { part++; size = 0 }
  size += n; const to = path.join(tmp, `media-${part}`, path.relative(a, f)); mkdirSync(path.dirname(to), { recursive: true }); copyFileSync(f, to)
}
rmSync(media, { recursive: true }); mkdirSync(media)
zip('1-api.zip', a)
for (let i = 1; i <= part; i++) zip(`1-media-${i}.zip`, path.join(tmp, `media-${i}`))

// 2. The content as it is on this computer now.
const file = run(php, ['-r', "require 'src/bootstrap.php'; echo App\\Services\\Backup::path(App\\Services\\Backup::database('move'));"], api).split('\n').pop().trim()
copyFileSync(file, path.join(out, '2-database.sql.gz')); rmSync(file)

// 3. The website, without what "npm install" and the build make again.
const web = path.join(root, 'web'), w = path.join(tmp, 'web'), skip = ['node_modules', '.env.example', '.env.local', 'tsconfig.tsbuildinfo', 'next-env.d.ts']
mkdirSync(w); for (const f of readdirSync(web)) if (!skip.includes(f) && !/^\.next/.test(f)) cpSync(path.join(web, f), path.join(w, f), { recursive: true })
writeFileSync(path.join(w, '.env.production'), `SITE_URL=https://${domain}\nAPI_INTERNAL_URL=https://${apiHost}\nREVALIDATE_SECRET=${secret}\nNEXT_OUTPUT=standalone\n`)
zip('3-website.zip', w)
rmSync(tmp, { recursive: true })
for (const f of readdirSync(out)) console.log(f, (statSync(path.join(out, f)).size / 1048576).toFixed(1) + ' MB')
