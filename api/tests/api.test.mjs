/**
 * End-to-end tests of the PHP API:  node --test tests/api.test.mjs   (run from api/, database server running)
 * Uses a separate "…_test" database and mock payment and courier servers on localhost.
 */
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mailbox } from './mailbox.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const PHP = process.env.PHP_BIN || 'php'
const PORTS = [8098, 8096]
const MOCK = 'http://127.0.0.1:8097'
const PASSWORD = 'Test-' + randomBytes(9).toString('hex') + '-9'
const RZP_SECRET = randomBytes(12).toString('hex'), HOOK_SECRET = randomBytes(12).toString('hex'), CF_SECRET = randomBytes(12).toString('hex')
const servers = []; const mockCalls = []; const cfOrders = {}
let mock, admin

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let ipCounter = 0
const newIp = () => `203.0.113.${(ipCounter++ % 250) + 1}`

async function api(method, path, body, o = {}) {
  const headers = { 'X-Forwarded-For': o.ip ?? newIp(), 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/140', ...o.headers }
  if (o.token) headers.Authorization = `Bearer ${o.token}`
  let payload
  if (body instanceof FormData) payload = body
  else if (typeof body === 'string') payload = body
  else if (body !== undefined && body !== null) { payload = JSON.stringify(body); headers['Content-Type'] = 'application/json' }
  const res = await fetch(`http://127.0.0.1:${o.port ?? PORTS[0]}/api/v1${path}`, { method, headers, body: payload, redirect: 'manual' })
  const buffer = Buffer.from(await res.arrayBuffer())
  let json = null
  try { json = JSON.parse(buffer.toString('utf8')) } catch {}
  return { status: res.status, data: json?.data, error: json?.error, fields: json?.fields, headers: res.headers, buffer, cookie: res.headers.get('set-cookie') }
}
const ok = (r, status = 200) => { assert.equal(r.status, status, `${r.error ?? r.buffer.toString('utf8').slice(0, 300)} ${JSON.stringify(r.fields ?? '')}`); return r.data }
const as = (token) => (method, path, body, o = {}) => api(method, path, body, { token, ...o })
const login = async (email = 'admin@example.test', password = PASSWORD) => ok(await api('POST', '/auth/login', { email, password }))
const ticket = async () => ok(await api('GET', '/public/form-ticket')).ticket
const php = (code) => { const r = spawnSync(PHP, ['-r', `require 'src/bootstrap.php'; ${code}`], { cwd: root, env: { ...process.env, APP_ENV_FILE: '.env.test' }, encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout + r.stderr); return r.stdout }
const sql = (q) => JSON.parse(php(`echo json_encode(App\\Core\\DB::all(${JSON.stringify(q)}));`)), run = (q) => php(`App\\Core\\DB::run(${JSON.stringify(q)});`)
// Not spawnSync: a job may call the mail server or the payment servers of this very program.
const cron = () => new Promise((done) => { const c = spawn(PHP, ['bin/cron.php'], { cwd: root, env: { ...process.env, APP_ENV_FILE: '.env.test' } }); let out = ''; c.stdout.on('data', (d) => { out += d }); c.stderr.on('data', (d) => { out += d }); c.on('exit', () => done(out)) })
const buyer = { name: 'Test Reader', email: 'reader@example.test', phone: '9000000000', address: { line1: '1 Test Street', city: 'Ranchi', state: 'Jharkhand', pincode: '834001' } }

function totp(secret, offset = 0) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''; for (const c of secret) bits += alphabet.indexOf(c).toString(2).padStart(5, '0')
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)))
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + offset))
  const h = createHmac('sha1', key).update(counter).digest(); const i = h[19] & 15
  return String((h.readUInt32BE(i) & 0x7fffffff) % 1e6).padStart(6, '0')
}

before(async () => {
  const setup = spawnSync(PHP, ['tests/setup.php', MOCK, PASSWORD], { cwd: root, encoding: 'utf8' })
  assert.match(setup.stdout, /ready/, setup.stdout + setup.stderr)
  mock = createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c
    const body = raw ? JSON.parse(raw) : null
    mockCalls.push({ method: req.method, url: req.url, body, auth: req.headers.authorization })
    const send = (o, s = 200) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)) }
    if (req.url === '/razorpay/orders') return send({ id: 'order_' + randomBytes(6).toString('hex') })
    if (/^\/razorpay\/payments\/.+\/refund$/.test(req.url)) return send({ id: 'rfnd_test' })
    if (req.url === '/cashfree/orders') { cfOrders[body.order_id] = { order_status: 'ACTIVE', order_amount: body.order_amount, cf_order_id: '77' }; return send({ payment_session_id: 'session_test', order_id: body.order_id }) }
    const m = req.url.match(/^\/cashfree\/orders\/([^/]+)$/); if (m) return send(cfOrders[decodeURIComponent(m[1])] ?? {}, cfOrders[decodeURIComponent(m[1])] ? 200 : 404)
    if (req.url === '/shiprocket/auth/login') return send({ token: 't' })
    if (req.url === '/shiprocket/orders/create/adhoc') return send({ shipment_id: 4242, awb_code: 'AWB123' })
    send({}, 404)
  }).listen(8097, '127.0.0.1')
  for (const port of PORTS) servers.push(spawn(PHP, ['-d', 'upload_max_filesize=40M', '-d', 'post_max_size=42M', '-S', `127.0.0.1:${port}`, '-t', 'public', 'public/router.php'], { cwd: root, env: { ...process.env, APP_ENV_FILE: '.env.test' }, stdio: 'ignore' }))
  for (let i = 0; i < 40; i++) { try { if ((await api('GET', '/health')).status === 200) break } catch {} await sleep(150) }
  const session = await login()
  admin = as(session.access_token)
  ok(await admin('PUT', '/admin/settings/spam', { min_seconds: 0 }))
})
after(() => { servers.forEach((s) => s.kill()); mock?.close(); mock?.closeAllConnections?.(); rmSync(join(root, '.env.test'), { force: true }); rmSync(join(root, 'storage/test-backups'), { recursive: true, force: true }) })

test('website: bootstrap has menus and theme, and no private settings', async () => {
  const b = ok(await api('GET', '/public/bootstrap'))
  assert.ok(b.menus.main.length >= 6); assert.match(b.theme.colors.navy, /^#[0-9A-F]{6}$/i); assert.ok(b.theme.logo_light.startsWith('/media/'))
  for (const secret of ['payments', 'email', 'security', 'shipping', 'search_console', 'backup']) assert.equal(b[secret], undefined, secret)
  assert.deepEqual(Object.keys(b.spam), ['turnstile_site_key'])
})

test('website: every page and content list loads', async () => {
  for (const slug of ['home', 'about', 'biography', 'books', 'articles', 'news', 'podcasts', 'videos', 'interviews', 'gallery', 'events', 'activities', 'donate', 'contact', 'privacy']) assert.ok(ok(await api('GET', `/public/page?slug=${slug}`)).blocks.length, slug)
  const draft = ok(await admin('POST', '/admin/pages', { title: 'Hidden draft' })); assert.equal((await api('GET', `/public/page?slug=${draft.slug}`)).status, 404, 'drafts are hidden'); ok(await admin('DELETE', `/admin/pages/${draft.id}`))
  for (const [r, n] of [['books', 6], ['articles', 4], ['news', 2], ['events', 1], ['activities', 1], ['photos', 17], ['timeline', 9], ['testimonials', 3], ['faqs', 36], ['videos', 0], ['podcasts', 0], ['interviews', 0]]) assert.equal(ok(await api('GET', `/public/content/${r}`)).total, n, r)
  for (const hidden of ['coupons', 'popups', 'forms', 'redirects', 'campaigns', 'shipping_zones', 'nothing']) assert.equal((await api('GET', `/public/content/${hidden}`)).status, 404, hidden)
})

test('website: filters, search, facets, detail and sitemap', async () => {
  assert.equal(ok(await api('GET', '/public/content/articles?category=itihas')).total, 2)
  assert.equal(ok(await api('GET', '/public/content/events?when=upcoming')).total, 0)
  assert.equal(ok(await api('GET', '/public/content/events?when=past&year=2025')).total, 1)
  const page2 = ok(await api('GET', '/public/content/photos?per_page=10&page=2')); assert.equal(page2.items.length, 7); assert.equal(page2.pages, 2)
  assert.ok(ok(await api('GET', `/public/search?q=${encodeURIComponent('महात्मा')}`)).total >= 2)
  assert.ok(ok(await api('GET', '/public/search?q=secularitis')).total >= 1)
  assert.deepEqual(ok(await api('GET', '/public/facets/articles')).years, [2019])
  const book = ok(await api('GET', '/public/content/books/secularitis-gujarat-se-dilli-tak')).item
  assert.equal(book.price, 500); assert.equal(book.in_stock, true)
  for (const k of ['stock', 'low_stock', 'ebook_media_id', 'deleted_at']) assert.equal(book[k], undefined, k)
  const map = ok(await api('GET', '/public/sitemap')); assert.ok(map.some((u) => u.url === '/')); assert.ok(map.some((u) => u.url.startsWith('/books/')))
  assert.equal((await api('GET', `/public/content/articles?q=${encodeURIComponent("' OR 1=1 --")}`)).status, 200)
})

test('sign-in: wrong password, lockout, refresh rotation and stolen-token detection', async () => {
  const user = ok(await admin('POST', '/admin/users', { name: 'Lock Me', email: 'lock@example.test', role_id: 3, password: 'A-long-passw0rd-1' })).at(-1)
  for (let i = 0; i < 5; i++) assert.equal((await api('POST', '/auth/login', { email: 'lock@example.test', password: 'wrong' })).status, 401)
  assert.equal((await api('POST', '/auth/login', { email: 'lock@example.test', password: 'A-long-passw0rd-1' })).status, 423)
  ok(await admin('POST', `/admin/users/${user.id}/action`, { action: 'unlock' }))
  const first = await api('POST', '/auth/login', { email: 'lock@example.test', password: 'A-long-passw0rd-1' }); ok(first)
  assert.match(first.cookie, /HttpOnly/i); assert.match(first.cookie, /SameSite=Strict/i)
  const cookie = first.cookie.split(';')[0]
  assert.equal((await api('POST', '/auth/refresh', null, { headers: { Cookie: cookie } })).status, 400, 'needs the custom header')
  const X = { 'X-Requested-With': 'mj-admin' }
  const second = await api('POST', '/auth/refresh', null, { headers: { Cookie: cookie, ...X } }); ok(second)
  assert.notEqual(second.cookie.split(';')[0], cookie)
  assert.equal((await api('GET', '/admin/dashboard')).status, 401)
  assert.equal((await api('GET', '/admin/dashboard', null, { token: 'x.y.z' })).status, 401)
  ok(await api('POST', '/auth/logout', null, { headers: { Cookie: second.cookie.split(';')[0], ...X } }))
  assert.equal((await api('GET', '/auth/me', null, { token: second.data.access_token })).status, 401, 'signed-out session is dead at once')
  assert.equal((await api('POST', '/auth/refresh', null, { headers: { Cookie: cookie, ...X } })).status, 401)
})

test('two-factor login: setup, code, replay and recovery code', async () => {
  ok(await admin('POST', '/admin/users', { name: 'Two Factor', email: 'two@example.test', role_id: 2, password: 'A-long-passw0rd-2' }))
  const s = await login('two@example.test', 'A-long-passw0rd-2'); const me = as(s.access_token)
  const { secret, uri } = ok(await me('POST', '/auth/2fa/setup')); assert.match(uri, /^otpauth:\/\/totp\//)
  assert.equal((await me('POST', '/auth/2fa/enable', { code: '000000' })).status, 422)
  const codes = ok(await me('POST', '/auth/2fa/enable', { code: totp(secret, -1) })).recovery_codes; assert.equal(codes.length, 8)
  const step1 = await login('two@example.test', 'A-long-passw0rd-2'); assert.equal(step1.mfa_required, true); assert.equal(step1.access_token, undefined)
  const code = totp(secret)
  ok(await api('POST', '/auth/2fa', { mfa_token: step1.mfa_token, code }))
  assert.equal((await api('POST', '/auth/2fa', { mfa_token: step1.mfa_token, code })).status, 401, 'a code works once')
  ok(await api('POST', '/auth/2fa', { mfa_token: step1.mfa_token, code: codes[0] }))
  assert.equal((await api('POST', '/auth/2fa', { mfa_token: step1.mfa_token, code: codes[0] })).status, 401, 'a recovery code works once')
})

test('roles: authors draft, editors publish, nobody exceeds their role', async () => {
  ok(await admin('POST', '/admin/users', { name: 'Author', email: 'author@example.test', role_id: 3, password: 'A-long-passw0rd-3' }))
  const author = as((await login('author@example.test', 'A-long-passw0rd-3')).access_token)
  const draft = ok(await author('POST', '/admin/content/articles', { title: 'लेखक का मसौदा' })); assert.equal(draft.status, 'draft')
  assert.equal((await author('PUT', `/admin/content/articles/${draft.id}`, { status: 'published' })).status, 403)
  for (const [m, p] of [['DELETE', `/admin/content/articles/${draft.id}`], ['GET', '/admin/orders'], ['GET', '/admin/users'], ['GET', '/admin/settings/payments'], ['PUT', '/admin/settings/theme'], ['GET', '/admin/backups'], ['GET', '/admin/audit'], ['POST', '/admin/pages']]) assert.equal((await author(m, p, m === 'GET' ? null : {})).status, 403, `${m} ${p}`)
  assert.ok(!('books' in ok(await author('GET', '/admin/schema'))))
  const roles = ok(await admin('POST', '/admin/roles', { name: 'People manager', permissions: ['users.view', 'users.edit', 'made.up'] })).roles; const role = roles.at(-1)
  assert.deepEqual(role.permissions, ['users.view', 'users.edit'])
  ok(await admin('POST', '/admin/users', { name: 'People', email: 'people@example.test', role_id: role.id, password: 'A-long-passw0rd-4' }))
  const people = as((await login('people@example.test', 'A-long-passw0rd-4')).access_token)
  assert.equal((await people('POST', '/admin/users', { name: 'Evil', email: 'evil@example.test', role_id: 1, password: 'A-long-passw0rd-5' })).status, 403, 'cannot create an administrator')
  assert.equal((await people('PUT', '/admin/users/1', { password: 'Taken-over-1234' })).status, 403, 'cannot take over an administrator')
})

test('content: create, publish, edit, versions, trash, purge', async () => {
  assert.ok((await admin('POST', '/admin/content/articles', {})).fields.title)
  const a = ok(await admin('POST', '/admin/content/articles', { title: 'परीक्षण लेख', content: '<p onclick="x()">पाठ</p><script>alert(1)</script><a href="javascript:alert(1)">x</a><img src="/media/a.webp" onerror="x()">' }))
  assert.match(a.slug, /^[a-z0-9-]+$/, 'Hindi titles get a readable address'); assert.doesNotMatch(a.content, /script|onclick|onerror|javascript/i)
  assert.equal((await api('GET', `/public/content/articles/${a.slug}`)).status, 404)
  const preview = ok(await admin('GET', `/admin/content/articles/${a.id}`))._preview
  ok(await api('GET', `/public/content${preview}`))
  assert.equal((await api('GET', `/public/content/articles/${a.slug}?preview=forged`)).status, 404)
  ok(await admin('PUT', `/admin/content/articles/${a.id}`, { status: 'published', title: 'दूसरा शीर्षक' }))
  ok(await api('GET', `/public/content/articles/${a.slug}`))
  ok(await admin('PUT', `/admin/content/articles/${a.id}`, { published_at: '2099-01-01T09:00' })); assert.equal((await api('GET', `/public/content/articles/${a.slug}`)).status, 404, 'scheduled items stay hidden')
  const revisions = ok(await admin('GET', `/admin/content/articles/${a.id}/revisions`)); assert.equal(revisions.length, 2)
  assert.equal(ok(await admin('POST', `/admin/content/articles/${a.id}/revisions/${revisions.at(-1).id}`)).title, 'परीक्षण लेख')
  const copy = ok(await admin('POST', `/admin/content/articles/${a.id}/duplicate`)); assert.notEqual(copy.slug, a.slug); assert.equal(copy.status, 'draft')
  assert.equal((await admin('DELETE', `/admin/content/articles/${a.id}?forever=1`)).status, 409)
  ok(await admin('DELETE', `/admin/content/articles/${a.id}`)); ok(await admin('POST', `/admin/content/articles/${a.id}/restore`))
  assert.equal(ok(await admin('POST', '/admin/content/articles/bulk', { ids: [a.id, copy.id], action: 'delete' })).done, 2)
  assert.equal(ok(await admin('GET', '/admin/content/articles?trash=1')).total, 2)
  assert.equal(ok(await admin('POST', '/admin/content/articles/bulk', { ids: [a.id, copy.id], action: 'purge' })).done, 2)
  assert.equal((await admin('GET', `/admin/content/articles/${a.id}`)).status, 404)
})

test('content: tables, fonts, colours and films from the editor are kept, foreign looks are not', async () => {
  const rich = '<p class="rt-lead" style="text-align:center">क <span class="rt-f-tiro rt-s-24" style="color:#b42318;background-color:rgb(255,243,176)">रंग</span></p><table class="rt-t rt-t-grid"><tbody><tr><td colspan="2" style="background-color:#dbe7fb"><p>१</p></td></tr></tbody></table><figure class="rt-figure rt-left" style="width:45%"><img src="/media/a.webp" alt="चित्र"><figcaption>क</figcaption></figure><figure class="rt-video" data-video="https://youtu.be/dQw4w9WgXcQ"><a href="https://youtu.be/dQw4w9WgXcQ" class="rt-play">v</a></figure><details class="rt-more"><summary>क</summary><div class="rt-more-body"><p>ख</p></div></details>'
  const a = ok(await admin('POST', '/admin/content/articles', { title: 'समृद्ध पाठ', content: rich })); assert.equal(a.content.replace(/\s*([:;,])\s*/g, '$1'), rich)
  const bad = ok(await admin('PUT', `/admin/content/articles/${a.id}`, { content: '<p class="fixed rt-small" style="position:fixed;color:url(x);width:50%">x</p><video src="https://evil.example/a.mp4" controls></video><figure data-video="javascript:x()"><figcaption>y</figcaption></figure>' })); assert.equal(bad.content, '<p class="rt-small">x</p><figure><figcaption>y</figcaption></figure>')
  // A comment inside a value must not come out as tags, and what the editor uses for its handles must not reach the website.
  const sly = ok(await admin('PUT', `/admin/content/articles/${a.id}`, { content: '<h2 id="<!--x><img src=1 onerror=alert(1)>-->">T</h2><p><img src="/media/a.webp" alt="<!--><script>x()</script>-->"><span class="rt-grip" style="width:9999px">x</span></p><figure class="rt-figure"><img src="data:image/png;base64,AA" alt=""><figcaption></figcaption></figure>' }))
  assert.doesNotMatch(sly.content, /<!--|<script|<img src="?1|rt-grip|9999|<figure/); assert.match(sly.content, /src="\/media\/a\.webp"/)
  ok(await admin('DELETE', `/admin/content/articles/${a.id}`)); ok(await admin('POST', '/admin/content/articles/bulk', { ids: [a.id], action: 'purge' }))
})
test('content: every type can be created, listed and removed', async () => {
  const made = { news: { title: 'n' }, videos: { title: 'v', embed_url: 'https://www.youtube.com/watch?v=abcdefghijk' }, podcasts: { title: 'p', episode: 1 }, interviews: { title: 'i' }, events: { title: 'e', starts_at: '2027-01-05T10:00' }, activities: { title: 'a' }, photos: { title: 'ph', image: '/media/x.webp' }, timeline: { period: '2000', title: 't' }, testimonials: { name: 'x', quote: 'q', book_id: 1 }, faqs: { question: 'q', answer: 'a' }, categories: { name: 'श्रेणी', type: 'article' }, books: { title: 'पुस्तक', title_roman: 'Pustak' }, coupons: { code: 'temp1', type: 'percent', value: 5 }, shipping_zones: { name: 'z', base_rate: 40 }, popups: { name: 'p', type: 'modal' }, forms: { name: 'f', fields: [{ name: 'a', label: 'A', type: 'text' }] }, campaigns: { subject: 's', content: '<p>c</p>' }, redirects: { from_path: '/old', to_url: '/new', code: 301 }, announcements: { text: 'a' }, banners: { name: 'b', place: 'slider', title: 'b' }, short_links: { title: 's', to_url: '/books' }, book_reviews: { name: 'r', book_id: 1, rating: '5', body: 'Good' } }
  const schema = ok(await admin('GET', '/admin/schema')); assert.deepEqual(Object.keys(made).concat('articles').sort(), Object.keys(schema).sort())
  for (const [type, body] of Object.entries(made)) {
    const row = ok(await admin('POST', `/admin/content/${type}`, body)); assert.ok(ok(await admin('GET', `/admin/content/${type}`)).total >= 1, type)
    ok(await admin('PUT', `/admin/content/${type}/${row.id}`, body)); ok(await admin('DELETE', `/admin/content/${type}/${row.id}`))
  }
  const link = ok(await admin('POST', '/admin/content/short_links', { title: 'Poster', to_url: '/books', code: '' })); assert.match(link.code, /^[a-z2-9]{5}$/); assert.notEqual(ok(await admin('POST', `/admin/content/short_links/${link.id}/duplicate`)).code, link.code)
  assert.equal((await admin('POST', '/admin/content/redirects', { from_path: '/a', to_url: '/a' })).status, 422)
  assert.equal((await admin('POST', '/admin/content/videos', { title: 'x', embed_url: 'javascript:alert(1)' })).status, 422)
  assert.equal((await admin('POST', '/admin/content/books', { title: 'x', availability: 'available' })).status, 422, 'a book needs a price to be sold')
})

test('media: images get sizes, scripts are refused, files in use are protected', async () => {
  const form = new FormData(); form.append('files[]', new Blob([readFileSync(join(root, 'database/seed/assets/cover-secularitis.jpg'))]), 'shell.php.jpg'); form.append('folder', 'tests')
  const { items: [file] } = ok(await admin('POST', '/admin/media', form)); assert.match(file.url, /_\d+x\d+\.webp$/)
  assert.equal((await fetch(`http://127.0.0.1:${PORTS[0]}${file.url}`)).headers.get('content-type'), 'image/webp')
  const bad = new FormData(); bad.append('files[]', new Blob(['<?php echo 1;']), 'x.jpg'); assert.equal((await admin('POST', '/admin/media', bad)).status, 422)
  const svg = new FormData(); svg.append('files[]', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>']), 'x.svg'); assert.equal((await admin('POST', '/admin/media', svg)).status, 422)
  const news = ok(await admin('POST', '/admin/content/news', { title: 'uses the file', cover: file.url }))
  assert.equal((await admin('DELETE', `/admin/media/${file.id}`)).status, 409)
  ok(await admin('DELETE', `/admin/content/news/${news.id}`)); ok(await admin('DELETE', `/admin/content/news/${news.id}?forever=1`))
  assert.equal(ok(await admin('PUT', `/admin/media/${file.id}`, { alt: 'नया' })).alt, 'नया')
  ok(await admin('DELETE', `/admin/media/${file.id}`)); assert.equal((await fetch(`http://127.0.0.1:${PORTS[0]}${file.url}`)).status, 404)
})

test('pages: draft, preview, publish, version history, reserved addresses', async () => {
  const p = ok(await admin('POST', '/admin/pages', { title: 'Test page' }))
  assert.equal((await admin('POST', '/admin/pages', { title: 'x', slug: 'checkout' })).status, 422)
  const blocks = [{ id: 'b1', type: 'richText', props: { html: '<p>one</p><script>1</script>' }, style: {} }]
  const saved = ok(await admin('PUT', `/admin/pages/${p.id}`, { blocks })); assert.equal(saved.draft_blocks[0].props.html, '<p>one</p>')
  assert.equal((await api('GET', '/public/page?slug=test-page')).status, 404)
  const token = saved._preview.split('preview=')[1]
  assert.equal(ok(await api('GET', `/public/page?slug=test-page&preview=${token}`)).blocks.length, 1)
  ok(await admin('PUT', `/admin/pages/${p.id}`, { publish: true })); assert.equal(ok(await api('GET', '/public/page?slug=test-page')).blocks[0].props.html, '<p>one</p>')
  blocks[0].props.html = '<p>two</p>'
  const second = ok(await admin('PUT', `/admin/pages/${p.id}`, { blocks, publish: true })); assert.equal(second.revisions.length, 2)
  const old = ok(await admin('POST', `/admin/pages/${p.id}/revisions/${second.revisions[0].id}`)); assert.equal(old.draft_blocks[0].props.html, '<p>one</p>')
  assert.equal(ok(await api('GET', '/public/page?slug=test-page')).blocks[0].props.html, '<p>two</p>', 'restoring does not publish')
  assert.equal(ok(await admin('POST', `/admin/pages/${p.id}/discard`)).draft_blocks, null)
  ok(await admin('DELETE', `/admin/pages/${p.id}`))
  const home = ok(await admin('GET', '/admin/pages')).find((x) => x.slug === 'home'); assert.equal((await admin('DELETE', `/admin/pages/${home.id}`)).status, 409)
})

test('design: theme, menus and settings save; secrets stay on the server', async () => {
  const { navy } = ok(await api('GET', '/public/bootstrap')).theme.colors; ok(await admin('PUT', '/admin/settings/theme', { base_size: 18 })); const b = ok(await api('GET', '/public/bootstrap')); assert.equal(b.theme.base_size, 18); assert.equal(b.theme.colors.navy, navy, 'other values are kept')
  const menu = ok(await admin('GET', '/admin/menus')).find((m) => m.location === 'main')
  ok(await admin('PUT', `/admin/menus/${menu.id}`, { items: [...menu.items, { id: 'x', label: 'New', url: 'javascript:1' }] }))
  assert.equal(ok(await api('GET', '/public/bootstrap')).menus.main.at(-1).url, '')
  ok(await admin('PUT', `/admin/menus/${menu.id}`, { items: menu.items }))
  const saved = ok(await admin('PUT', '/admin/settings/payments', { razorpay_enabled: true, razorpay_key_id: 'rzp_test_x', razorpay_key_secret: RZP_SECRET, razorpay_webhook_secret: HOOK_SECRET, cashfree_enabled: true, cashfree_app_id: 'cf', cashfree_secret: CF_SECRET, cod_enabled: true, cod_fee: 30 }))
  assert.ok(!JSON.stringify(saved).includes(RZP_SECRET)); assert.ok(!JSON.stringify(ok(await admin('GET', '/admin/settings'))).includes(CF_SECRET))
  assert.ok(!JSON.stringify(ok(await admin('GET', '/admin/audit'))).includes(RZP_SECRET), 'nor in the activity log')
})

let secularitis, ebookBook
test('shop: totals, coupons, shipping and stock come from the database', async () => {
  secularitis = ok(await admin('GET', '/admin/content/books?q=secularitis')).items[0]
  ok(await admin('PUT', `/admin/content/books/${secularitis.id}`, { track_stock: true, stock: 3 }))
  ok(await admin('POST', '/admin/content/shipping_zones', { name: 'Jharkhand', states: ['Jharkhand'], base_rate: 40, per_extra_item: 10, free_over: 1400, active: true, cod_allowed: true }))
  ok(await admin('POST', '/admin/content/coupons', { code: 'ten', type: 'percent', value: 10, max_discount: 60, usage_limit: 1, active: true }))
  const q = (items, more = {}) => api('POST', '/public/cart/quote', { items, state: 'Jharkhand', pincode: '834001', ...more })
  const line = { book_id: secularitis.id, format: 'print', qty: 2, unit_price: 1 }
  let quote = ok(await q([line])); assert.equal(quote.subtotal, 1000); assert.equal(quote.shipping, 50); assert.equal(quote.total, 1050)
  quote = ok(await q([line], { coupon: 'TEN' })); assert.equal(quote.discount, 60)
  quote = ok(await q([{ ...line, qty: 9 }])); assert.equal(quote.lines[0].qty, 3); assert.ok(quote.notes.length); assert.equal(quote.shipping, 0, 'free above the limit')
  quote = ok(await q([line], { coupon: 'NOPE' })); assert.ok(quote.coupon_error)
  assert.equal(ok(await q([{ ...line, qty: -4 }])).lines.length, 0)
  assert.equal(ok(await q([{ book_id: 1, qty: 1 }])).lines.length, 0, 'enquiry-only books cannot be bought')
})

test('shop: order without online payment, admin processing, cancel returns stock', async () => {
  const items = [{ book_id: secularitis.id, format: 'print', qty: 1 }]
  const bad = await api('POST', '/public/checkout', { items, method: 'manual', name: 'x', email: 'no', phone: '1' }); assert.equal(bad.status, 422); assert.ok(bad.fields.email && bad.fields.phone)
  assert.equal((await api('POST', '/public/checkout', { ...buyer, items, method: 'manual', expected_total: 1 })).status, 409)
  const placed = ok(await api('POST', '/public/checkout', { ...buyer, items, method: 'manual', coupon: 'TEN', expected_total: 490 })); assert.equal(placed.total, 490)
  assert.equal((await api('POST', '/public/checkout', { ...buyer, items, method: 'manual', coupon: 'TEN' })).status, 422, 'coupon used up')
  assert.equal((await api('GET', `/public/orders/${placed.number}?token=wrong`)).status, 404)
  const view = ok(await api('GET', `/public/orders/${placed.number}?token=${placed.token}`)); assert.equal(view.admin_note, undefined); assert.ok(view.instructions)
  assert.equal(ok(await api('POST', '/public/orders/track', { number: placed.number, email: buyer.email })).token, placed.token)
  const stock = async () => ok(await admin('GET', '/admin/inventory')).books.find((b) => b.id == secularitis.id).stock
  assert.equal(await stock(), 2)
  const order = ok(await admin('GET', `/admin/orders?q=${placed.number}`)).items[0]
  ok(await admin('PUT', `/admin/orders/${order.id}`, { mark_paid: true, payment_reference: 'NEFT 1' }))
  ok(await admin('PUT', '/admin/settings/shipping', { shiprocket_enabled: true, shiprocket_email: 'a@example.test', shiprocket_password: 'p' }))
  assert.equal(ok(await admin('POST', `/admin/orders/${order.id}/ship`)).tracking_number, 'AWB123')
  assert.equal(ok(await admin('PUT', `/admin/orders/${order.id}`, { status: 'shipped' })).status, 'shipped')
  ok(await admin('PUT', `/admin/orders/${order.id}`, { status: 'cancelled' })); assert.equal(await stock(), 3)
  const cod = ok(await api('POST', '/public/checkout', { ...buyer, items, method: 'cod' })); assert.equal(cod.total, 570)
  const codOrder = ok(await admin('GET', `/admin/orders?q=${cod.number}`)).items[0]; ok(await admin('PUT', `/admin/orders/${codOrder.id}`, { status: 'cancelled' }))
})

test('shop: two people cannot buy the last copy', async () => {
  ok(await admin('PUT', `/admin/content/books/${secularitis.id}`, { stock: 1 }))
  const items = [{ book_id: secularitis.id, format: 'print', qty: 1 }]
  const results = await Promise.all(PORTS.map((port) => api('POST', '/public/checkout', { ...buyer, items, method: 'manual' }, { port })))
  assert.equal(results.filter((r) => r.status === 200).length, 1); assert.match(results.find((r) => r.status !== 200).error, /out of stock/)
  assert.equal(ok(await admin('GET', '/admin/inventory')).books.find((b) => b.id == secularitis.id).stock, 0)
  ok(await admin('POST', `/admin/inventory/${secularitis.id}`, { delta: 20, reason: 'Reprint' })); assert.equal((await admin('POST', `/admin/inventory/${secularitis.id}`, { delta: -500 })).status, 422)
})

test('shop: Razorpay payment, forged signature, webhook, refund and eBook download', async () => {
  const pdf = new FormData(); pdf.append('files[]', new Blob(['%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF']), 'test-ebook.pdf'); pdf.append('private', '1')
  const { items: [file] } = ok(await admin('POST', '/admin/media', pdf)); assert.match(file.url, /^private:/)
  ebookBook = ok(await admin('PUT', `/admin/content/books/${secularitis.id}`, { has_ebook: true, ebook_price: 199, ebook_media_id: file.id }))
  const items = [{ book_id: secularitis.id, format: 'ebook', qty: 1 }]
  const placed = ok(await api('POST', '/public/checkout', { ...buyer, address: null, items, method: 'razorpay' })); assert.equal(placed.payment.amount, 19900); assert.ok(!JSON.stringify(placed).includes(RZP_SECRET))
  const id = placed.payment.order_id, pay = 'pay_test1'
  const verify = (signature) => api('POST', '/public/payments/verify', { gateway: 'razorpay', gateway_order_id: id, payment_id: pay, signature })
  assert.equal((await verify('f'.repeat(64))).status, 400)
  const order = async () => ok(await api('GET', `/public/orders/${placed.number}?token=${placed.token}`))
  assert.equal((await order()).payment_status, 'unpaid')
  assert.equal(ok(await verify(createHmac('sha256', RZP_SECRET).update(`${id}|${pay}`).digest('hex'))).status, 'paid')
  const paid = await order(); assert.equal(paid.payment_status, 'paid'); assert.equal(paid.downloads.length, 1)
  const link = `/public/download/${paid.downloads[0].token}`
  for (let i = 0; i < paid.downloads[0].max_uses; i++) assert.match((await api('GET', link)).buffer.toString(), /^%PDF/)
  assert.equal((await api('GET', link)).status, 410, 'the link stops after its limit')
  const row = ok(await admin('GET', `/admin/orders?q=${placed.number}`)).items[0]
  ok(await admin('POST', `/admin/orders/${row.id}/downloads`)); assert.equal((await api('GET', link)).status, 200)
  assert.equal(ok(await admin('POST', `/admin/orders/${row.id}/refund`)).payment_status, 'refunded'); assert.equal((await api('GET', link)).status, 404)
  const second = ok(await api('POST', '/public/checkout', { ...buyer, address: null, items, method: 'razorpay' }))
  const hook = (body, secret = HOOK_SECRET) => { const raw = JSON.stringify(body); return api('POST', '/webhooks/razorpay', raw, { headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': createHmac('sha256', secret).update(raw).digest('hex') } }) }
  const event = (amount) => ({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_hook', order_id: second.payment.order_id, amount } } } })
  assert.equal((await hook(event(19900), 'wrong')).status, 400)
  const status2 = async () => ok(await api('GET', `/public/orders/${second.number}?token=${second.token}`)).payment_status
  ok(await hook(event(100))); assert.equal(await status2(), 'unpaid', 'wrong amount is ignored')
  ok(await hook(event(19900))); ok(await hook(event(19900))); assert.equal(await status2(), 'paid')
  const events = ok(await api('GET', `/public/orders/${second.number}?token=${second.token}`)).events.filter((e) => e.type === 'payment'); assert.equal(events.length, 1, 'a repeated webhook changes nothing')
  ok(await admin('PUT', `/admin/content/books/${secularitis.id}`, { has_ebook: false, ebook_media_id: null })); await admin('DELETE', `/admin/media/${file.id}?force=1`)
})

test('shop: Cashfree payment is checked with the gateway', async () => {
  const placed = ok(await api('POST', '/public/checkout', { ...buyer, items: [{ book_id: secularitis.id, format: 'print', qty: 1 }], method: 'cashfree' })); assert.equal(placed.payment.payment_session_id, 'session_test')
  const id = placed.payment.order_id; const verify = () => api('POST', '/public/payments/verify', { gateway: 'cashfree', gateway_order_id: id })
  assert.equal(ok(await verify()).status, 'active'); cfOrders[id].order_status = 'PAID'; assert.equal(ok(await verify()).status, 'paid')
  const raw = JSON.stringify({ data: { order: { order_id: id, order_amount: 540 }, payment: { payment_status: 'SUCCESS', cf_payment_id: 1 } } }); const ts = String(Date.now())
  const send = (secret) => api('POST', '/webhooks/cashfree', raw, { headers: { 'Content-Type': 'application/json', 'X-Webhook-Timestamp': ts, 'X-Webhook-Signature': createHmac('sha256', secret).update(ts + raw).digest('base64') } })
  assert.equal((await send('wrong')).status, 400); ok(await send(CF_SECRET))
})

test('donations: UPI, pledge and Razorpay', async () => {
  ok(await admin('PUT', '/admin/settings/donate', { upi_id: 'test@upi', upi_name: 'Test', bank_account: '000111', bank_ifsc: 'TEST0000001' }))
  assert.deepEqual(ok(await api('GET', '/public/donate')).methods.map((m) => m.id), ['razorpay', 'cashfree', 'upi', 'bank', 'pledge'])
  const give = async (body) => api('POST', '/public/donate', { name: 'Donor', email: 'donor@example.test', ticket: await ticket(), ...body })
  assert.ok((await give({ amount: 1, method: 'upi' })).fields.amount); assert.equal((await give({ amount: 501, method: 'cash' })).status, 422)
  assert.equal((await api('POST', '/public/donate', { name: 'x', email: 'd@example.test', amount: 501, method: 'upi' })).status, 422, 'needs a form ticket')
  const upi = ok(await give({ amount: 501, method: 'upi', reference: 'UTR1', purpose: 'Book publishing' }))
  const see = async (d) => ok(await api('GET', `/public/donations/${d.number}?token=${d.token}`)); assert.equal((await see(upi)).status, 'awaiting_verification')
  const list = ok(await admin('GET', '/admin/donations')); ok(await admin('PUT', `/admin/donations/${list.items[0].id}`, { status: 'received' })); assert.equal((await see(upi)).status, 'received')
  const card = ok(await give({ amount: 1100, method: 'razorpay' })); const sig = createHmac('sha256', RZP_SECRET).update(`${card.payment.order_id}|pay_d`).digest('hex')
  ok(await api('POST', '/public/payments/verify', { gateway: 'razorpay', gateway_order_id: card.payment.order_id, payment_id: 'pay_d', signature: sig })); assert.equal((await see(card)).status, 'received')
  assert.equal((await api('GET', `/public/donations/${upi.number}?token=x`)).status, 404)
  assert.equal(ok(await admin('GET', '/admin/donations')).received_total, 1601)
})

// ---- What a review of the code found once must never come back.

test('shop: the storefront list hides stock figures, and an unpaid order can be paid again', async () => {
  const front = ok(await api('GET', '/public/shop')); assert.equal(front.books.length, 6)
  for (const b of front.books) for (const k of ['stock', 'ebook_media_id', 'low_stock']) assert.equal(b[k], undefined, k)
  const o = await online(); const again = ok(await api('POST', `/public/orders/${o.number}/pay`, { token: o.token })); assert.equal(again.payment.amount, o.payment.amount)
  ok(await admin('PUT', `/admin/orders/${await idOf(o)}`, { status: 'confirmed' }))
  ok(await api('POST', `/public/orders/${o.number}/pay`, { token: o.token })) // confirmed by hand, still unpaid
  assert.equal((await api('POST', `/public/orders/${o.number}/pay`, { token: 'x' })).status, 404)
})
const online = async (format = 'print') => ok(await api('POST', '/public/checkout', { ...buyer, items: [{ book_id: secularitis.id, format, qty: 1 }], method: 'razorpay' }))
const idOf = async (o) => ok(await admin('GET', `/admin/orders?q=${o.number}`)).items[0].id
const payNow = (payment, id) => api('POST', '/public/payments/verify', { gateway: 'razorpay', gateway_order_id: payment.order_id, payment_id: id, signature: createHmac('sha256', RZP_SECRET).update(`${payment.order_id}|${id}`).digest('hex') })
const stockNow = async () => ok(await admin('GET', '/admin/inventory')).books.find((b) => b.id == secularitis.id).stock

test('shop: a second payment is noticed and sent back alone', async () => {
  const o = await online(), id = await idOf(o), second = ok(await api('POST', `/public/orders/${o.number}/pay`, { token: o.token })).payment
  ok(await payNow(o.payment, 'pay_a')); ok(await payNow(second, 'pay_b')); const before = await stockNow()
  const seen = ok(await admin('GET', `/admin/orders/${id}`)); assert.deepEqual(seen.payments.map((p) => [p.gateway_payment_id, p.extra, p.status]), [['pay_b', true, 'paid'], ['pay_a', false, 'paid']]); assert.equal(seen.payments[0].payload, null)
  assert.equal((await admin('POST', `/admin/orders/${id}/refund`, { payment: seen.payments[1].id })).status, 409, 'the first payment belongs to the order')
  mockCalls.length = 0; const after = ok(await admin('POST', `/admin/orders/${id}/refund`, { payment: seen.payments[0].id }))
  assert.equal(after.payment_status, 'paid'); assert.equal(after.status, 'confirmed'); assert.equal(await stockNow(), before, 'the book stays sold'); assert.deepEqual(mockCalls.map((c) => c.url), ['/razorpay/payments/pay_b/refund'])
  assert.equal((await admin('POST', `/admin/orders/${id}/refund`, { payment: seen.payments[0].id })).status, 409, 'only once')
  mockCalls.length = 0; assert.equal(ok(await admin('POST', `/admin/orders/${id}/refund`)).status, 'refunded'); assert.deepEqual(mockCalls.map((c) => c.url), ['/razorpay/payments/pay_a/refund']); assert.equal(await stockNow(), before + 1)
})

test('shop: money that arrives after the order was cancelled for not being paid', async () => {
  const old = (o) => run(`UPDATE orders SET created_at=DATE_SUB(NOW(), INTERVAL 7 HOUR) WHERE number='${o.number}'`) || run(`UPDATE payments SET created_at=DATE_SUB(NOW(), INTERVAL 7 HOUR) WHERE gateway_order_id='${o.payment.order_id}'`)
  const back = await online(), stock = await stockNow(); old(back); await cron(); const id = await idOf(back)
  assert.equal(ok(await admin('GET', `/admin/orders/${id}`)).status, 'cancelled'); assert.equal(await stockNow(), stock + 1)
  ok(await payNow(back.payment, 'pay_late')); const now = ok(await admin('GET', `/admin/orders/${id}`)); assert.equal(now.status, 'confirmed'); assert.equal(now.payment_status, 'paid'); assert.equal(await stockNow(), stock)
  const gone = await online(); old(gone); await cron(); run(`UPDATE books SET stock=0 WHERE id=${secularitis.id}`); ok(await payNow(gone.payment, 'pay_later'))
  const left = ok(await admin('GET', `/admin/orders/${await idOf(gone)}`)); assert.equal(left.status, 'cancelled', 'no copy is left'); assert.equal(left.payment_status, 'paid'); assert.equal(left.downloads.length, 0)
  assert.equal(ok(await admin('POST', `/admin/orders/${left.id}/refund`)).payment_status, 'refunded'); run(`UPDATE books SET stock=20 WHERE id=${secularitis.id}`)
})

test('roles: what is on the website is changed only by those who may publish', async () => {
  const author = as((await login('author@example.test', 'A-long-passw0rd-3')).access_token)
  const live = ok(await admin('POST', '/admin/content/articles', { title: 'Live one', status: 'published' })), draft = ok(await author('POST', '/admin/content/articles', { title: 'Draft one' }))
  assert.equal((await author('PUT', `/admin/content/articles/${live.id}`, { title: 'Changed' })).status, 403)
  ok(await admin('POST', '/admin/content/articles/bulk', { ids: [live.id, draft.id], action: 'delete' }))
  assert.equal((await author('POST', '/admin/content/articles/bulk', { ids: [draft.id, live.id], action: 'restore' })).status, 403)
  assert.equal(ok(await admin('GET', '/admin/content/articles?trash=1')).total, 2, 'nothing is restored by halves')
  ok(await admin('POST', '/admin/content/articles/bulk', { ids: [live.id, draft.id], action: 'purge' }))
  assert.equal((await author('GET', '/admin/options/coupons')).status, 403)
  // Two-step login that a role has to use opens nothing before it is switched on.
  ok(await admin('PUT', '/admin/settings/security', { twofa_roles: [3] })); const r = await author('GET', '/admin/dashboard'); assert.equal(r.status, 403); assert.ok(r.fields.two_step)
  assert.equal(ok(await author('GET', '/auth/me')).must_setup_2fa, true); ok(await admin('PUT', '/admin/settings/security', { twofa_roles: [] })); ok(await author('GET', '/admin/dashboard'))
})

test('previews and popups: a link opens only its own entry, scripts are taken out', async () => {
  const a = ok(await admin('POST', '/admin/content/articles', { title: 'Secret draft' })), token = ok(await admin('GET', `/admin/content/articles/${a.id}`))._preview.split('preview=')[1]
  const p = ok(await admin('POST', '/admin/pages', { title: 'Hidden page' })); assert.equal((await api('GET', `/public/page?slug=${p.slug}&preview=${token}`)).status, 404)
  ok(await admin('DELETE', `/admin/pages/${p.id}`)); ok(await admin('DELETE', `/admin/content/articles/${a.id}`)); ok(await admin('DELETE', `/admin/content/articles/${a.id}?forever=1`))
  run("INSERT INTO popups (name,title,body,status) VALUES ('x','x','<p>Hello</p><img src=x onerror=alert(1)><script>1</script>','published')")
  const pop = ok(await api('GET', '/public/bootstrap')).popups.find((x) => x.title === 'x'); assert.match(pop.body, /Hello/); assert.doesNotMatch(pop.body, /onerror|script/); run("DELETE FROM popups WHERE name='x'")
})

test('pages: two people at once, and redirects that stand in the way', async () => {
  const p = ok(await admin('POST', '/admin/pages', { title: 'Shared page' })), blocks = (t) => [{ id: 'b1', type: 'richText', props: { html: `<p>${t}</p>` }, style: {} }]
  await sleep(1100); const mine = ok(await admin('PUT', `/admin/pages/${p.id}`, { blocks: blocks('one'), seen: p.updated_at }))
  for (const [m, path, body] of [['PUT', '', { blocks: blocks('two') }], ['POST', '/discard', {}]]) { const r = await admin(m, `/admin/pages/${p.id}${path}`, { ...body, seen: p.updated_at }); assert.equal(r.status, 409); assert.ok(r.fields.seen) }
  ok(await admin('POST', '/admin/content/redirects', { from_path: '/shared-page', to_url: '/about', code: 301, active: true })); const has = async (path) => ok(await api('GET', '/public/redirects')).some((x) => x.from_path === path)
  assert.equal(await has('/shared-page'), true); ok(await admin('PUT', `/admin/pages/${p.id}`, { publish: true, seen: mine.updated_at })); assert.equal(await has('/shared-page'), false); ok(await admin('DELETE', `/admin/pages/${p.id}`))
  // An article that is planned leaves the redirect alone until its time has come.
  const hop = (from) => admin('POST', '/admin/content/redirects', { from_path: from, to_url: '/about', code: 301, active: true }); ok(await hop('/articles/planned')); const soon = new Date(Date.now() + 2 * 86400e3).toISOString().slice(0, 16)
  const a = ok(await admin('POST', '/admin/content/articles', { title: 'Planned', slug: 'planned', status: 'scheduled', publish_at: soon })); assert.equal(await has('/articles/planned'), true)
  run(`UPDATE redirects SET updated_at=DATE_SUB(NOW(), INTERVAL 1 HOUR) WHERE from_path='/articles/planned'`); run(`UPDATE articles SET publish_at=DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE id=${a.id}`); assert.equal(await has('/articles/planned'), false)
  ok(await hop('/articles/planned')); ok(await admin('PUT', `/admin/content/articles/${a.id}`, { excerpt: 'A small correction' })); assert.equal(await has('/articles/planned'), true, 'a redirect set by hand stays')
  run("DELETE FROM redirects WHERE from_path='/articles/planned'"); ok(await admin('DELETE', `/admin/content/articles/${a.id}`)); ok(await admin('DELETE', `/admin/content/articles/${a.id}?forever=1`))
})

test('newsletter and flows: nobody is skipped or written to twice when the mail server is away', async () => {
  const people = Array.from({ length: 12 }, (_, i) => `n${String(i).padStart(2, '0')}@example.test`), mail = (o) => admin('PUT', '/admin/settings/email', { smtp_host: '127.0.0.1', smtp_port: 2599, smtp_security: 'none', smtp_user: '', from_email: 'shop@example.test', ...o })
  run(`INSERT INTO subscribers (email,status,token) VALUES ${people.map((e) => `('${e}','active','${e.replace(/\W/g, '')}')`).join(',')}`); ok(await mail({}))
  const c = ok(await admin('POST', '/admin/content/campaigns', { subject: 'Hello', content: '<p>Hi</p>' })), send = () => admin('POST', `/admin/campaigns/${c.id}/send`), state = () => sql(`SELECT status,sent_count,failed_count FROM campaigns WHERE id=${c.id}`)[0]
  assert.equal((await send()).status, 502, 'no server'); assert.deepEqual(state(), { status: 'sending', sent_count: 0, failed_count: 0 })
  // It takes four emails, then puts everybody off: the usual daily limit.
  let box = await mailbox(2599, { limit: 4 }); assert.equal((await send()).status, 502); assert.deepEqual(state(), { status: 'sending', sent_count: 4, failed_count: 0 }); box.close(); const first = box.got.map((m) => m.to)
  box = await mailbox(2599, { refuse: /n07/ }); const both = await Promise.all(PORTS.map((port) => admin('POST', `/admin/campaigns/${c.id}/send`, null, { port }))); both.forEach((r) => ok(r)); if (state().status !== 'sent') ok(await send())
  assert.deepEqual([...first, ...box.got.map((m) => m.to)].sort(), people.filter((e) => !e.startsWith('n07'))); assert.deepEqual(state(), { status: 'sent', sent_count: 11, failed_count: 1 })
  // A reminder that could not be sent is not sent any more once the order is paid.
  box.close(); const flow = ok(await admin('GET', '/admin/flows')).items.find((f) => f.trigger_key === 'order_placed'); ok(await admin('POST', `/admin/flows/${flow.id}/status`, { active: true }))
  const o = await online(), due = async () => { run("UPDATE email_runs SET next_at=NOW() WHERE status='waiting'"); await cron() }, step = () => sql(`SELECT r.status,r.note,r.sent FROM email_runs r JOIN orders o ON r.subject_key=CONCAT('order:',o.id) WHERE o.number='${o.number}'`)[0]
  await due(); assert.equal(step().status, 'waiting'); assert.match(step().note, /Trying again/)
  box = await mailbox(2599); ok(await payNow(o.payment, 'pay_flow')); box.got.length = 0; await due(); assert.equal(step().status, 'done'); assert.equal(step().sent, 0); assert.equal(box.got.length, 0)
  box.close(); ok(await admin('POST', `/admin/flows/${flow.id}/status`, { active: false })); ok(await mail({ smtp_host: '' })); run('DELETE FROM subscribers'); run('DELETE FROM email_runs')
})

test('forms and newsletter: validation, spam traps, inbox, unsubscribe', async () => {
  const data = { name: 'A', email: 'a@example.test', topic: 'General question', message: 'नमस्ते' }
  const send = async (more = {}) => api('POST', '/public/forms/contact', { data, ticket: await ticket(), ...more })
  assert.ok((await send({ data: {} })).fields.email); assert.equal((await send({ website_url: 'http://spam' })).status, 422); assert.equal((await send({ ticket: 'x' })).status, 422)
  ok(await send()); ok(await send({ data: { ...data, message: 'http://a http://b http://c http://d http://e' } }))
  const inbox = ok(await admin('GET', '/admin/submissions')); assert.equal(inbox.total, 1); assert.equal(ok(await admin('GET', '/admin/submissions?status=spam')).total, 1)
  ok(await admin('PUT', `/admin/submissions/${inbox.items[0].id}`, { status: 'replied' }))
  ok(await admin('PUT', '/admin/settings/spam', { min_seconds: 3 })); assert.equal((await send()).status, 422, 'too fast'); ok(await admin('PUT', '/admin/settings/spam', { min_seconds: 0 }))
  ok(await api('POST', '/public/subscribe', { email: 'sub@example.test', ticket: await ticket() })); ok(await api('POST', '/public/subscribe', { email: 'sub@example.test', ticket: await ticket() }))
  assert.equal(ok(await admin('GET', '/admin/subscribers')).total, 1)
  const csv = await admin('GET', '/admin/subscribers?export=csv'); assert.match(csv.headers.get('content-type'), /csv/); assert.match(csv.buffer.toString(), /sub@example\.test/)
  assert.equal(ok(await api('POST', '/public/unsubscribe', { token: 'nope' })).changed, false)
})

test('limits: too many requests are refused', async () => {
  assert.ok(ok(await admin('GET', '/admin/security/limits')).items.length >= 17)
  let last; for (let i = 0; i < 13; i++) last = await api('POST', '/public/orders/track', { number: 'X', email: 'x@example.test' }, { ip: '198.51.100.9' })
  assert.equal(last.status, 429)
})

test('insight: page views, dashboard, SEO checks, redirects and activity log', async () => {
  ok(await api('POST', '/public/collect', { path: '/books/secularitis-gujarat-se-dilli-tak', referrer: 'https://www.google.com/', title: 'x' }))
  ok(await api('POST', '/public/collect', { path: '/about' }, { headers: { 'User-Agent': 'Googlebot' } }))
  const a = ok(await admin('GET', '/admin/analytics?days=7')); assert.equal(a.totals.views, 1); assert.equal(a.bots, 1); assert.match(a.referrers[0].label, /google/i); assert.equal(a.series.length, 7)
  const d = ok(await admin('GET', '/admin/dashboard')); assert.ok(d.cards.length >= 6); assert.equal(d.traffic.length, 30)
  const seo = ok(await admin('GET', '/admin/seo/meta')); assert.ok(seo.items.length > 20); assert.ok(seo.score > 50); assert.ok(ok(await admin('GET', '/admin/seo')).score > 0)
  ok(await api('POST', '/public/not-found', { path: '/missing' })); ok(await api('POST', '/public/not-found', { path: '/wp-login.php' })); assert.deepEqual(ok(await admin('GET', '/admin/seo/not-found')).items.map((x) => x.path), ['/missing'])
  ok(await admin('POST', '/admin/content/redirects', { from_path: '/missing', to_url: '/about', code: 301, active: true })); assert.equal(ok(await api('GET', '/public/redirects')).length, 1)
  assert.ok(ok(await admin('GET', '/admin/audit')).total > 40)
})

test('website: cart style, policies and the shelf stand in the bootstrap', async () => {
  const b = ok(await api('GET', '/public/bootstrap')); assert.deepEqual(b.cart, { style: 'drawer', side: 'right', on_add: true, coupon: true, note: '' }); assert.ok(b.shelf.length > 0); assert.ok(b.policies.some((p) => p.slug === 'terms'))
  ok(await admin('PUT', '/admin/settings/cart', { ...b.cart, style: 'page' })); assert.equal(ok(await api('GET', '/public/bootstrap')).cart.style, 'page'); ok(await admin('PUT', '/admin/settings/cart', b.cart))
})

test('shop: an order is found by mobile number or email, and by nothing else', async () => {
  const o = ok(await api('POST', '/public/checkout', { ...buyer, items: [{ book_id: secularitis.id, format: 'print', qty: 1 }], method: 'manual' })), find = (contact, number = o.number) => api('POST', '/public/orders/track', { number, contact })
  for (const c of ['READER@example.test', '+91 90000 00000', '9000000000', '०90000-00000']) assert.equal((await find(c)).status, 200, c)
  for (const c of ['other@example.test', '9000000001', '000', '']) assert.notEqual((await find(c)).status, 200, c)
})

// The PDF itself is drawn by the website, which does not run here, so the answer is "try again" and never a broken file.
test('donations: a receipt only for money that arrived and only with the link', async () => {
  const d = ok(await api('POST', '/public/donate', { name: 'दान दाता', email: 'donor2@example.test', ticket: await ticket(), amount: 750, method: 'upi', reference: 'UTR2' })), path = `/public/donations/${d.number}/receipt?token=`
  assert.notEqual((await api('GET', path + d.token)).status, 200)
  const row = ok(await admin('GET', '/admin/donations?q=' + d.number)).items[0]; ok(await admin('PUT', `/admin/donations/${row.id}`, { status: 'received', received_at: '2026-12-30' }))
  assert.equal((await api('GET', path + d.token)).status, 503); assert.equal((await api('GET', path + 'x')).status, 404)
})

test('my account: choices, activity, own data, other devices', async () => {
  const me = as((await login()).access_token), other = await login()
  const p = ok(await me('PUT', '/auth/me', { prefs: { accent: 'violet', start: '/admin/orders', evil: 'x' } })).user.prefs; assert.equal(p.accent, 'violet'); assert.equal(p.evil, undefined)
  assert.notEqual(ok(await me('PUT', '/auth/me', { prefs: { start: 'https://evil.test' } })).user.prefs.start, 'https://evil.test')
  assert.equal((await me('PUT', '/auth/me', { avatar: 'https://evil.test/x.png' })).status, 422)
  assert.ok(ok(await me('GET', '/auth/activity?kind=sign')).items.every((x) => x.action.startsWith('auth.'))); assert.equal(ok(await me('GET', '/auth/month')).days.length, 30)
  assert.doesNotMatch(JSON.stringify(ok(await me('POST', '/auth/copy', {}))), /password_hash|totp_secret|token_hash/)
  assert.ok(ok(await me('GET', '/auth/sessions')).length > 1); assert.equal(ok(await me('POST', '/auth/sessions/end-others', {})).length, 1); assert.ok(other.access_token)
  assert.equal((await admin('GET', '/auth/me')).status, 401, 'the other devices are signed out'); admin = as((await login()).access_token)
})

test('sign-in by a code sent by email', async () => {
  const user = (method, path, body) => api(method, path, body, { ip: '198.51.100.77' }); assert.deepEqual(ok(await user('GET', '/auth/ways')), { code: true, mail: false }); assert.equal((await user('POST', '/auth/code', { email: 'admin@example.test' })).status, 409)
  const box = await mailbox(2598, { user: 'u', pass: 'p' }), code = async () => { for (let i = 0; i < 80 && !box.got.length; i++) await sleep(100); const raw = box.got.pop().raw, text = [...raw.matchAll(/base64\r\n(?:[^\r\n]+\r\n)*\r\n([A-Za-z0-9+\/=\r\n]+)/g)].map((m) => Buffer.from(m[1].replace(/\s/g, ''), 'base64').toString()).join('\n') || raw; return text.match(/\b(\d{6})\b/)[1] }
  ok(await admin('PUT', '/admin/settings/email', { smtp_host: '127.0.0.1', smtp_port: 2598, smtp_security: 'none', smtp_user: 'u', smtp_pass: 'p', from_email: 'web@example.test' }))
  try {
    const { key } = ok(await user('POST', '/auth/code', { email: 'admin@example.test' })), c = await code()
    assert.equal((await user('POST', '/auth/code/use', { key, code: c === '111111' ? '222222' : '111111' })).status, 401); assert.equal(ok(await user('POST', '/auth/code/use', { key, code: c })).user.email, 'admin@example.test'); assert.equal((await user('POST', '/auth/code/use', { key, code: c })).status, 401)
    ok(await user('POST', '/auth/code', { email: 'nobody@example.test' })); await sleep(600); assert.equal(box.got.length, 0)
    ok(await admin('PUT', '/admin/settings/security', { code_login: false })); assert.equal((await user('POST', '/auth/code', { email: 'admin@example.test' })).status, 403); ok(await admin('PUT', '/admin/settings/security', { code_login: true }))
  } finally { box.close(); ok(await admin('PUT', '/admin/settings/email', { smtp_host: '', smtp_user: '', smtp_pass: '', from_email: '' })) }
})

test('SEO: search texts, author profile, picture texts, sharing pictures, and who may change them', async () => {
  const site = async (path) => ok(await api('GET', path)), meta = async () => ok(await admin('GET', '/admin/seo/meta')).items
  const role = ok(await admin('POST', '/admin/roles', { name: 'Search helper', permissions: ['seo.view', 'seo.edit', 'books.view', 'books.edit', 'pages.view', 'pages.edit', 'media.view'] })).roles.at(-1)
  ok(await admin('POST', '/admin/users', { name: 'Helper', email: 'helper@example.test', role_id: role.id, password: 'A-long-passw0rd-7' }))
  const helper = as((await login('helper@example.test', 'A-long-passw0rd-7')).access_token)
  // Search texts: words alone leave the date of the entry, a new title is public at once.
  const book = (await meta()).find((x) => x.url === '/books/secularitis-gujarat-se-dilli-tak'), date = () => sql(`SELECT updated_at FROM books WHERE id=${book.id}`)[0].updated_at
  run(`UPDATE books SET updated_at='2026-01-02 03:04:05' WHERE id=${book.id}`)
  ok(await admin('PUT', '/admin/seo', { items: [{ type: 'books', id: book.id, focus: 'test word', keywords: 'one, two' }] })); assert.equal(date(), '2026-01-02 03:04:05')
  ok(await admin('PUT', '/admin/seo', { items: [{ type: 'books', id: book.id, title: '<b>New</b>  title' }] })); assert.notEqual(date(), '2026-01-02 03:04:05')
  const seo = (await site('/public/content/books/secularitis-gujarat-se-dilli-tak')).item.seo; assert.equal(seo.title, 'New title'); assert.equal(seo.focus, 'test word')
  for (const x of [{ type: 'books', id: book.id }, { type: 'pages', id: 1 }]) assert.equal((await helper('PUT', '/admin/seo', { items: [{ ...x, title: 'Mine' }] })).status, 403, 'what is on the website needs the right to publish')
  assert.ok(ok(await helper('GET', '/admin/seo/meta')).items.every((x) => x.may === false)); assert.ok((await meta()).every((x) => x.may === true))
  // Author profile
  assert.ok((await admin('PUT', '/admin/seo/author', { values: { person_links: 'not an address' } })).fields.person_links); assert.ok((await admin('PUT', '/admin/seo/author', { values: { person_since: '19' } })).fields.person_since)
  assert.ok((await admin('PUT', '/admin/seo/author', { values: { person_page: '/nowhere' } })).fields.person_page)
  ok(await admin('PUT', '/admin/seo/author', { values: { person_topics: 'History, Politics' }, social: { youtube: 'https://www.youtube.com/@example-test' } }))
  const b = await site('/public/bootstrap'); assert.equal(b.seo.person_topics, 'History, Politics'); assert.ok(JSON.stringify(b).includes('youtube.com/@example-test'))
  assert.equal((await helper('PUT', '/admin/seo/author', { social: { youtube: '' } })).status, 403)
  // Picture texts
  const alt = ok(await admin('GET', '/admin/seo/alt?q=secularitis')).items[0]; assert.equal(ok(await admin('PUT', '/admin/seo/alt', { items: [{ id: alt.id, alt: 'The <i>cover</i>', caption: '' }] })).saved, 1)
  assert.equal(sql(`SELECT alt FROM media WHERE id=${alt.id}`)[0].alt, 'The cover'); assert.equal((await helper('PUT', '/admin/seo/alt', { items: [] })).status, 403)
  // Sharing pictures: a book stands whole on a wide background, a photo is cut at the chosen place, and the place goes with the photo.
  const all = ok(await admin('GET', '/admin/seo/discover')).items, own = all.find((x) => x.type === 'books' && x.id === book.id), news = all.find((x) => x.type === 'news' && x.cuts)
  assert.equal(own.whole, true); const cut = (await site('/public/content/books/secularitis-gujarat-se-dilli-tak')).item.share; assert.ok(cut.wide.width >= 1200); assert.ok(Math.abs(cut.wide.width / cut.wide.height - 16 / 9) < 0.02)
  ok(await admin('PUT', '/admin/seo/discover', { type: 'news', id: news.id, share_focus: { x: 10, y: 20 } })); const kept = () => JSON.parse(sql(`SELECT seo FROM news WHERE id=${news.id}`)[0].seo).share_focus
  assert.deepEqual([kept().x, kept().y], [10, 20]); assert.equal((await helper('PUT', '/admin/seo/discover', { type: 'books', id: book.id, og_image: '' })).status, 403)
  assert.equal((await admin('PUT', '/admin/seo/discover', { type: 'news', id: news.id, og_image: 'https://elsewhere.example/x.jpg' })).status, 422)
  ok(await admin('PUT', `/admin/content/news/${news.id}`, { cover: alt.url })); assert.equal(kept(), undefined)
  // Structured data check
  const [good] = ok(await admin('POST', '/admin/seo/check-ld', { code: '{"@context":"https://schema.org","@type":"Person","name":"A"}' })); assert.equal(good.broken.length, 0); assert.ok(good.types.includes('Person'))
  const [bad] = ok(await admin('POST', '/admin/seo/check-ld', { code: '{"@context":"https://schema.org","@type":"Person",}' })); assert.ok(bad.broken.length)
  assert.match((await admin('GET', '/admin/seo/report')).buffer.toString('utf8'), /secularitis-gujarat-se-dilli-tak/)
})

test('backups: create, download, restore', async () => {
  const [b] = ok(await admin('POST', '/admin/backups', { type: 'database' })); assert.ok(b.size > 1000)
  const file = await admin('GET', `/admin/backups/${b.name}`); assert.equal(file.buffer.length, b.size)
  const faq = ok(await admin('POST', '/admin/content/faqs', { question: 'after the backup', answer: 'x' }))
  assert.equal((await admin('POST', `/admin/backups/${b.name}/restore`, {})).status, 422); assert.equal((await admin('GET', '/admin/backups/..%2F..%2F.env')).status, 404)
  const { safety } = ok(await admin('POST', `/admin/backups/${b.name}/restore`, { confirm: 'RESTORE' }))
  const again = as((await login()).access_token)
  assert.equal((await again('GET', `/admin/content/faqs/${faq.id}`)).status, 404); assert.equal(ok(await api('GET', '/public/content/books')).total, 6)
  const dir = join(root, 'storage/test-backups'), odd = 'mj-before-delete-20200101-101010-abcdef.sql.gz'; writeFileSync(join(dir, odd), 'x'); writeFileSync(join(dir, odd + '.part'), 'x')
  assert.ok(ok(await again('GET', '/admin/backups')).some((x) => x.name === odd)); assert.ok(!ok(await again('GET', '/admin/backups')).some((x) => x.name.endsWith('.part'))); rmSync(join(dir, odd + '.part'))
  for (const name of [b.name, safety, odd]) ok(await again('DELETE', `/admin/backups/${name}`))
})
