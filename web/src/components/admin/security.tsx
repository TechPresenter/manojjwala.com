'use client'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { Ban, CircleCheck, DatabaseBackup, Download, Eraser, Gauge, HardDriveUpload, KeyRound, ListChecks, LoaderCircle, LockKeyhole, LogIn, LogOut, MailWarning, MonitorSmartphone, Plus, RotateCcw, Search, ShieldAlert, ShieldCheck, TriangleAlert, UserX } from 'lucide-react'
import { del, download, fail, post, put, reload, useApi, useCan, useSession } from '@/lib/admin'
import { ApiError } from '@/lib/client'
import { cn, dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox, Switch } from '@/components/ui/controls'
import { Badge, Card, CardHead, Empty, Pills, Stat, Table } from '@/components/ui/display'
import { Input, NativeSelect } from '@/components/ui/input'
import { Dialog, DialogContent, useConfirm } from '@/components/ui/overlay'
import { Line, Password, Problem, useBusy } from './auth'
import { BLUE, DailyChart, ORANGE, type Day } from './charts'
import { Loading } from './content'
import { bytes, Paging } from './media'
import { GroupForm, useWarn } from './settings'
import { PageTitle } from './shell'
import { AuditScreen, BackupsScreen } from './system'
import { device } from './log'
import { Face } from './face'
import { Panes } from './panes'

const SCREENS: Record<string, { title: string; view: () => React.ReactNode }> = { '': { title: 'Security', view: () => <Overview /> }, 'two-step': { title: 'Two-step login', view: () => <TwoStep /> }, logins: { title: 'Login history', view: () => <Logins /> }, sessions: { title: 'Sessions', view: () => <Sessions /> }, ips: { title: 'IP addresses', view: () => <Addresses /> }, limits: { title: 'Rate limits', view: () => <Limits /> }, uploads: { title: 'Uploads', view: () => <Uploads /> }, backup: { title: 'Backup', view: () => <BackupsScreen /> }, reset: { title: 'Delete and reset', view: () => <Reset /> }, audit: { title: 'Audit log', view: () => <AuditScreen /> } }
export function SecurityScreens({ tab }: { tab: string }) { return SCREENS[tab]?.view() ?? <Empty title="This screen does not exist"><Button asChild variant="outline"><Link href="/admin/security">Back to security</Link></Button></Empty> }

type Block = { id: number; ip: string; reason: string; hits: number; expires_at: string | null; created_by: string; created_at: string }
type Event = { id: number; user_name: string | null; action: string; summary: string; ip: string | null; user_agent: string | null; created_at: string }
type Guard = { score: number; your_ip: string; last_backup: string | null; checks: { label: string; ok: boolean; text: string; href: string }[]; series: Day[]; stats: { signins: number; failed: number; locked: number; blocked: number; spam: number }; events: Event[]; attackers: { ip: string; tries: number; last_at: string }[]; blocks: Block[] }
const ago = (at: string) => { const n = Math.round((new Date(new Date().toDateString()).getTime() - new Date(at.slice(0, 10) + 'T00:00').getTime()) / 864e5); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : `${n} days ago` }
const bad = (a: string) => /failed|locked|blocked|2fa_off/.test(a)
const EventRows = ({ items }: { items: Event[] }) => <Table><thead><tr><th>What</th><th>From</th><th>When</th></tr></thead><tbody>{items.map((e) => <tr key={e.id} className="align-top"><td><span className="flex items-start gap-2">{bad(e.action) ? <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[#a64c00]" aria-label="Look at this" /> : <CircleCheck className="mt-0.5 size-4 shrink-0 text-[#0c6e46]" aria-label="In order" />}<span>{e.summary}{e.user_name && <span className="block text-[13px] text-muted-foreground">{e.user_name}</span>}</span></span></td><td>{e.ip ?? '–'}<span className="block text-[13px] text-muted-foreground">{e.user_agent ? device(e.user_agent) : ''}</span></td><td className="whitespace-nowrap">{dateEn(e.created_at, true)}</td></tr>)}</tbody></Table>

/* ---------- Overview ---------- */
function Overview() {
  const { data: d } = useApi<Guard>('/admin/security', { refreshInterval: 60_000 }), can = useCan()
  if (!d) return <Loading />
  const open = d.checks.filter((c) => !c.ok)
  return (<>
    <PageTitle title="Security" text="Is the website safe, and who has been trying to get in?">{can('security.edit') && <Button asChild variant="outline"><Link href="/admin/security/ips"><Ban />Block an address</Link></Button>}</PageTitle>
    <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-3 xl:grid-cols-6"><Stat hue="green" icon={LogIn} label="Sign-ins, 7 days" value={d.stats.signins} href="/admin/security/logins" /><Stat hue="orange" icon={TriangleAlert} label="Failed, 7 days" value={d.stats.failed} href="/admin/security/logins?kind=bad" /><Stat hue="navy" icon={LockKeyhole} label="Locked accounts" value={d.stats.locked} href="/admin/users" /><Stat hue="pink" icon={Ban} label="Blocked addresses" value={d.stats.blocked} href="/admin/security/ips" /><Stat hue="violet" icon={MailWarning} label="Spam, 7 days" value={d.stats.spam} href="/admin/messages?status=spam" /><Stat hue="blue" icon={DatabaseBackup} label="Last backup" value={d.last_backup ? ago(d.last_backup) : 'None'} href="/admin/security/backup" /></div>
    <Panes name="security" cols={[1.1, 1]}>
      <Card><CardHead icon={ListChecks} title="Checklist" text={open.length ? `${open.length} ${open.length === 1 ? 'point' : 'points'} to improve` : 'Everything on this list is in order.'} /><div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b p-5"><span className={cn('grid size-14 place-items-center rounded-2xl', d.score >= 80 ? 'bg-[#ddf5e9] text-[#0c6e46]' : 'bg-[#fdebd6] text-[#a64c00]')}>{d.score >= 80 ? <ShieldCheck className="size-7" aria-hidden /> : <ShieldAlert className="size-7" aria-hidden />}</span><div className="min-w-48 flex-1"><p><span className="text-2xl font-bold">{d.score}</span> <span className="text-muted-foreground">of 100</span></p><div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`Score ${d.score} of 100`}><div className="h-full rounded-full" style={{ width: `${d.score}%`, background: d.score >= 80 ? '#0c6e46' : '#D26A00' }} /></div></div></div>
        <ul className="divide-y">{[...open, ...d.checks.filter((c) => c.ok)].map((c) => <li key={c.label} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">{c.ok ? <CircleCheck className="size-5 text-[#0c6e46]" aria-label="In order" /> : <TriangleAlert className="size-5 text-[#a64c00]" aria-label="To improve" />}<span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{c.label}</span><span className="text-[13.5px] text-muted-foreground">{c.text}</span></span>{!c.ok && <Button asChild size="sm" variant="outline"><Link href={c.href}>Open</Link></Button>}</li>)}</ul></Card>
      <div className="grid min-w-0 gap-5"><Card><CardHead icon={LogIn} title="Sign-ins in the last 14 days" /><div className="p-5"><DailyChart data={d.series} series={[{ key: 'ok', label: 'Signed in', color: BLUE }, { key: 'bad', label: 'Failed', color: ORANGE }]} height={210} label="Successful and failed sign-ins per day" /></div></Card>
        <Card><CardHead icon={KeyRound} title="Latest events" action={<Button asChild size="sm" variant="outline"><Link href="/admin/security/logins">All</Link></Button>} />{d.events.length ? <EventRows items={d.events.slice(0, 8)} /> : <Empty title="Nothing yet" />}</Card></div>
    </Panes>
  </>)
}

/* ---------- Two-step login ---------- */
type Two = { code: boolean; mail: boolean; all: boolean; roles: { id: number; name: string; users: number; on: boolean }[]; users: { id: number; name: string; avatar: string | null; email: string; role: string; enabled: boolean; codes: number; needed: boolean; last_login_at: string | null }[] }
function TwoStep() {
  const { data: d, mutate } = useApi<Two>('/admin/security/two-step'), { user } = useSession(), can = useCan(), edit = can('security.edit'), [busy, setBusy] = useState(false)
  if (!d) return <Loading />
  const save = async (v: { require_2fa?: boolean; twofa_roles?: number[]; code_login?: boolean }) => { setBusy(true); try { await put('/admin/settings/security', v); await mutate(); reload('/admin/security', '/admin/settings'); toast.success('Saved') } catch (e) { fail(e) } finally { setBusy(false) } }
  const without = d.users.filter((u) => !u.enabled).length
  return (<>
    <PageTitle title="Two-step login" text="After the password, a six-digit code from an app on the phone. A stolen password alone then opens nothing.">{user && !user.totp_enabled && <Button asChild><Link href="/admin/account/security"><KeyRound />Set it up for yourself</Link></Button>}</PageTitle>
    <Panes name="security-2" cols={[1, 1.5]}>
      <div className="grid gap-5"><Card><CardHead icon={LogIn} title="Ways to log in" text="Both are offered on the login page. Two-step login comes after either of them." /><div className="divide-y"><p className="flex items-center justify-between gap-4 px-5 py-4 text-sm font-medium">Email and password<Badge tone="good">Always on</Badge></p><label className="flex items-center justify-between gap-4 px-5 py-4 text-sm font-medium"><span>OTP by email<span className="block text-[13px] font-normal text-muted-foreground">{d.mail ? 'A six-digit code, valid once and for ten minutes.' : 'Works as soon as the website can send emails.'}</span></span><Switch checked={d.code} disabled={!edit || busy} onCheckedChange={(v) => save({ code_login: v })} /></label>{!d.mail && can('settings.view') && <p className="px-5 py-3"><Button asChild size="sm" variant="outline"><Link href="/admin/settings/email">Enter the mail server</Link></Button></p>}</div></Card>
      <Card><CardHead icon={ShieldCheck} title="Who must use it" text="Whoever has not set it up is asked to at the next sign-in." /><div className="divide-y"><label className="flex items-center justify-between gap-4 px-5 py-4 text-sm font-medium">Everyone<Switch checked={d.all} disabled={!edit || busy} onCheckedChange={(v) => save({ require_2fa: v })} /></label>{d.roles.map((r) => <label key={r.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm"><span>{r.name}<span className="block text-[13px] text-muted-foreground">{r.users} {r.users === 1 ? 'user' : 'users'}</span></span><Switch checked={d.all || r.on} disabled={!edit || busy || d.all} onCheckedChange={(v) => save({ twofa_roles: d.roles.filter((x) => x.id === r.id ? v : x.on).map((x) => x.id) })} /></label>)}</div></Card></div>
      <Card><CardHead icon={KeyRound} title="Users" text={without ? `${without} without two-step login` : 'Everybody uses it'} action={can('users.view') && <Button asChild size="sm" variant="outline"><Link href="/admin/users">Users & roles</Link></Button>} /><Table><thead><tr><th>User</th><th>Role</th><th>Two-step login</th><th>Recovery codes</th></tr></thead><tbody>{d.users.map((u) => <tr key={u.id}><td><span className="flex items-center gap-3"><Face user={u} className="size-9" /><span className="font-medium">{u.name}{u.id === user?.id && <Badge className="ml-2">You</Badge>}<span className="block text-[13px] font-normal text-muted-foreground">{u.email}</span></span></span></td><td>{u.role}</td><td>{u.enabled ? <Badge tone="good">On</Badge> : <Badge tone={u.needed ? 'bad' : 'warn'}>{u.needed ? 'Required, not set up' : 'Off'}</Badge>}</td><td>{u.enabled ? <span className={cn(u.codes < 3 && 'font-medium text-[#a64c00]')}>{u.codes} left</span> : '–'}</td></tr>)}</tbody></Table></Card>
    </Panes>
  </>)
}

/* ---------- Login history ---------- */
function Logins() {
  const [f, setF] = useState(() => ({ kind: typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('kind') ?? '', q: '', from: '', to: '' })), [page, setPage] = useState(1), can = useCan()
  const query = Object.fromEntries(Object.entries(f).filter(([, v]) => v)), { data } = useApi<{ items: Event[]; total: number; page: number; pages: number }>(`/admin/security/logins?${new URLSearchParams({ page: String(page), ...query })}`, { keepPreviousData: true })
  const set = (k: string, v: string) => { setF({ ...f, [k]: v }); setPage(1) }
  return (<>
    <PageTitle title="Login history" text="Every sign-in, every wrong password, and from where.">{can('audit.export') && <Button variant="outline" onClick={() => download(`/admin/security/logins?${new URLSearchParams({ export: 'csv', ...query })}`, 'login-history.csv').catch(fail)}><Download />Export CSV</Button>}</PageTitle>
    <Card><div className="flex flex-wrap items-center gap-3 border-b p-3"><Pills label="Kind" value={f.kind} onChange={(v) => set('kind', v)} items={[{ key: '', label: 'Everything' }, { key: 'ok', label: 'Signed in', dot: '#0c6e46' }, { key: 'bad', label: 'Failed', dot: '#D26A00' }, { key: 'account', label: 'Password and codes' }]} /><label className="relative min-w-48 flex-1"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" /><Input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Name, address or browser" aria-label="Search the history" className="pl-9" /></label><Input type="date" aria-label="From" className="w-auto" value={f.from} max={f.to || undefined} onChange={(e) => set('from', e.target.value)} /><Input type="date" aria-label="To" className="w-auto" value={f.to} min={f.from || undefined} onChange={(e) => set('to', e.target.value)} /></div>
      {!data ? <Loading /> : !data.items.length ? <Empty title="Nothing matches" /> : <EventRows items={data.items} />}{data && data.pages > 1 && <div className="flex items-center justify-between border-t p-3 text-sm text-muted-foreground"><span>{data.total} entries</span><Paging page={data.page} pages={data.pages} onPage={setPage} /></div>}</Card>
  </>)
}

/* ---------- Sessions ---------- */
type Sess = { items: { current: boolean; family: string; name: string; email: string; user_agent: string; ip: string; last_used_at: string; started_at: string; expires_at: string }[] }
function Sessions() {
  const { data: d, mutate } = useApi<Sess>('/admin/security/sessions', { refreshInterval: 60_000 }), can = useCan(), edit = can('security.edit'), ask = useConfirm()
  if (!d) return <Loading />
  const run = async (work: () => Promise<Sess>, note: string) => { try { mutate(await work(), { revalidate: false }); toast.success(note) } catch (e) { fail(e) } }, others = d.items.filter((s) => !s.current).length
  return (<>
    <PageTitle title="Sessions" text="Everyone who can open the admin right now.">{edit && others > 0 && <Button variant="outline" onClick={async () => { if (await ask({ title: `Sign out ${others} other ${others === 1 ? 'device' : 'devices'}?`, text: 'Everybody except you on this device signs in again.', action: 'Sign out' })) run(() => post<Sess>('/admin/security/sessions/end-others'), 'All other devices are signed out') }}><LogOut />Sign out all others</Button>}</PageTitle>
    <Panes name="security-3" cols={[1.8, 1]} at={60}>
      <Card><CardHead icon={MonitorSmartphone} title="Signed-in devices" /><Table><thead><tr><th>User</th><th>Device</th><th>Signed in</th><th>Last used</th><th /></tr></thead><tbody>{d.items.map((s) => <tr key={s.family}><td className="font-medium">{s.name}<span className="block text-[13px] font-normal text-muted-foreground">{s.email}</span></td><td>{device(s.user_agent)}<span className="block text-[13px] text-muted-foreground">{s.ip}</span></td><td className="whitespace-nowrap">{dateEn(s.started_at, true)}</td><td className="whitespace-nowrap">{dateEn(s.last_used_at, true)}</td><td className="text-right">{s.current ? <Badge tone="good">This device</Badge> : edit && <Button size="sm" variant="outline" onClick={async () => { if (await ask({ title: `Sign ${s.name} out of this device?`, text: 'They have to sign in again.', action: 'Sign out' })) run(() => del<Sess>(`/admin/security/sessions/${s.family}`), 'Signed out') }}>Sign out</Button>}</td></tr>)}</tbody></Table></Card>
      <GroupForm group="security" only={['session_days', 'idle_hours', 'max_attempts', 'lock_minutes', 'password_min', 'alert_new_device']} title="Rules for signing in" />
    </Panes>
  </>)
}

/* ---------- IP addresses ---------- */
type Ips = Pick<Guard, 'blocks' | 'attackers' | 'your_ip'>
function Addresses() {
  const { data: d, mutate } = useApi<Ips>('/admin/security/ips'), can = useCan(), edit = can('security.edit'), [block, setBlock] = useState<string | null>(null)
  if (!d) return <Loading />
  const run = async (work: () => Promise<Ips>, note: string) => { try { mutate(await work(), { revalidate: false }); reload('/admin/alerts', '/admin/security'); toast.success(note) } catch (e) { fail(e) } }
  return (<>
    <PageTitle title="IP addresses" text={<>Your own address is <strong className="font-semibold text-foreground">{d.your_ip}</strong>.</>}>{edit && <Button onClick={() => setBlock('')}><Ban />Block an address</Button>}</PageTitle>
    <Panes name="security-4" cols={[1.5, 1]}>
      <div className="grid min-w-0 gap-5"><Card><CardHead icon={Ban} tone="pink" title="Blocked addresses" text="They can read the website, but cannot sign in, order, donate or send forms." action={edit && <Button size="sm" variant="outline" onClick={() => setBlock('')}><Plus />Add</Button>} />{!d.blocks.length ? <Empty icon={<ShieldCheck />} title="Nobody is blocked" /> : <Table><thead><tr><th>Address</th><th>Reason</th><th className="text-right">Turned away</th><th>Until</th><th /></tr></thead><tbody>{d.blocks.map((b) => <tr key={b.id}><td className="font-medium">{b.ip}</td><td>{b.reason}<span className="block text-[13px] text-muted-foreground">{b.created_by}</span></td><td className="text-right tabular-nums">{b.hits}</td><td className="whitespace-nowrap">{b.expires_at ? dateEn(b.expires_at, true) : 'Always'}</td><td className="text-right">{edit && <Button size="sm" variant="outline" onClick={() => run(() => del<Ips>(`/admin/security/blocks/${b.id}`), `${b.ip} may use the website again`)}>Unblock</Button>}</td></tr>)}</tbody></Table>}</Card>
        <Card><CardHead icon={UserX} tone="orange" title="Most failed sign-ins" text="Last 30 days" />{!d.attackers.length ? <Empty icon={<ShieldCheck />} title="No failed sign-ins" /> : <Table><tbody>{d.attackers.map((a) => <tr key={a.ip}><td className="font-medium">{a.ip}{a.ip === d.your_ip && <Badge className="ml-2">You</Badge>}<span className="block text-[13px] font-normal text-muted-foreground">{a.tries} tries, last {dateEn(a.last_at)}</span></td><td className="text-right">{edit && a.ip !== d.your_ip && !d.blocks.some((b) => b.ip === a.ip) && <Button size="sm" variant="outline" onClick={() => setBlock(a.ip)}>Block</Button>}</td></tr>)}</tbody></Table>}</Card></div>
      <div className="grid min-w-0 gap-5"><GroupForm group="security" only={['auto_block', 'auto_block_after', 'auto_block_hours']} title="Automatic blocking" /><GroupForm group="security" only={['admin_ip_allowlist']} title="Only these may sign in" text="Leave it empty if you sign in from changing places." /></div>
    </Panes>
    {block !== null && <BlockDialog ip={block} onClose={() => setBlock(null)} onDone={(r) => { mutate(r, { revalidate: false }); reload('/admin/alerts'); setBlock(null) }} />}
  </>)
}

/* ---------- Rate limits ---------- */
type Limit = { name: string; group: string; label: string; max: number; minutes: number; per: string; default: { max: number; minutes: number }; refused: number }
function Limits() {
  const { data: d, mutate } = useApi<{ items: Limit[]; waiting: number }>('/admin/security/limits'), can = useCan(), edit = can('security.edit'), [draft, setDraft] = useState<Record<string, { max: number; minutes: number }> | null>(null), [busy, setBusy] = useState(false)
  useWarn(!!draft)
  if (!d) return <Loading />
  const now = (l: Limit) => draft?.[l.name] ?? { max: l.max, minutes: l.minutes }, set = (l: Limit, k: 'max' | 'minutes', v: number) => setDraft({ ...(draft ?? {}), [l.name]: { ...now(l), [k]: v } }), groups = [...new Set(d.items.map((l) => l.group))]
  const save = async () => { setBusy(true); try { await put('/admin/settings/limits', { values: Object.fromEntries(d.items.map((l) => [l.name, now(l)])) }); await mutate(); setDraft(null); toast.success('Saved') } catch (e) { fail(e) } finally { setBusy(false) } }
  return (<>
    <PageTitle title="Rate limits" text="How often one person may do something before the website says “please wait”.">{edit && <Button variant="outline" disabled={!d.waiting} title="Sets all counters to zero" onClick={async () => { try { mutate(await del('/admin/security/limits'), { revalidate: false }); toast.success('Everybody may try again') } catch (e) { fail(e) } }}><RotateCcw />Clear the counters</Button>}</PageTitle>
    <form onSubmit={(e) => { e.preventDefault(); save() }}><Card>{groups.map((g) => <div key={g} className="border-b last:border-b-0"><h2 className="flex items-center gap-2 px-5 pt-4 pb-2 text-sm font-semibold"><Gauge className="size-4 text-muted-foreground" aria-hidden />{g}</h2><ul className="divide-y">{d.items.filter((l) => l.group === g).map((l) => { const v = now(l), own = v.max !== l.default.max || v.minutes !== l.default.minutes; return <li key={l.name} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 text-sm"><span className="min-w-52 flex-1 font-medium">{l.label}<span className="block text-[13px] font-normal text-muted-foreground">counted per {l.per}{l.refused > 0 && <span className="text-[#a64c00]"> · turned away {l.refused} times in 14 days</span>}</span></span><span className="flex items-center gap-2"><Input type="number" min={1} max={100000} aria-label={`${l.label}: how many`} className="w-20" disabled={!edit} value={v.max} onChange={(e) => set(l, 'max', Number(e.target.value))} />times in<Input type="number" min={1} max={1440} aria-label={`${l.label}: minutes`} className="w-20" disabled={!edit} value={v.minutes} onChange={(e) => set(l, 'minutes', Number(e.target.value))} />minutes</span><span className="w-24 text-right">{own && edit && <Button size="sm" variant="ghost" onClick={() => setDraft({ ...(draft ?? {}), [l.name]: l.default })}>Standard</Button>}</span></li> })}</ul></div>)}{edit && <div className="sticky bottom-0 flex items-center justify-end gap-3 rounded-b-[14px] border-t bg-card px-5 py-3">{draft && <span className="text-sm text-muted-foreground">Unsaved changes</span>}<Button type="submit" disabled={!draft || busy}>{busy && <LoaderCircle className="animate-spin" />}Save</Button></div>}</Card></form>
  </>)
}

/* ---------- Uploads ---------- */
type Up = { kinds: { kind: string; files: number; bytes: number }[]; free: number; server_limit: number; backups: number; largest: { id: number; filename: string; url: string; kind: string; size: number; created_at: string }[] }
const KIND: Record<string, [string, string]> = { image: ['Pictures', '#1D5FC4'], audio: ['Audio', '#D26A00'], video: ['Video', '#6525d9'], document: ['PDF, EPUB, fonts', '#0c6e46'] }
function Uploads() {
  const { data: d } = useApi<Up>('/admin/security/uploads')
  if (!d) return <Loading />
  const all = d.kinds.reduce((n, k) => n + k.bytes, 0)
  return (<>
    <PageTitle title="Uploads" text="What may be uploaded, how pictures are stored and how much room they take."><Button asChild variant="outline"><Link href="/admin/media">Media library</Link></Button></PageTitle>
    <Panes name="security-5" cols={[1, 1]}><GroupForm group="uploads" title="Rules" text={`The server itself accepts files up to ${bytes(d.server_limit)}.`} />
      <div className="grid min-w-0 gap-5"><Card><CardHead icon={HardDriveUpload} title="Storage" text={`${bytes(all)} in use, ${bytes(d.free)} free on the disk`} /><div className="p-5"><div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-muted" role="img" aria-label="Storage by kind of file">{d.kinds.filter((k) => k.bytes > 0).map((k) => <span key={k.kind} style={{ width: `${Math.max(1, 100 * k.bytes / (all || 1))}%`, background: KIND[k.kind]?.[1] }} />)}</div><ul className="mt-4 divide-y text-sm">{d.kinds.map((k) => <li key={k.kind} className="flex items-center gap-2.5 py-2"><span className="size-2.5 rounded-full" style={{ background: KIND[k.kind]?.[1] }} aria-hidden /><span className="flex-1">{KIND[k.kind]?.[0] ?? k.kind}</span><span className="text-muted-foreground">{k.files} {k.files === 1 ? 'file' : 'files'}</span><span className="w-20 text-right font-medium tabular-nums">{bytes(k.bytes)}</span></li>)}<li className="flex items-center gap-2.5 py-2"><DatabaseBackup className="size-3.5 text-muted-foreground" aria-hidden /><span className="flex-1">Backups</span><span className="w-20 text-right font-medium tabular-nums">{bytes(d.backups)}</span></li></ul></div></Card>
        <Card><CardHead title="Largest files" />{d.largest.length ? <Table><tbody>{d.largest.map((m) => <tr key={m.id}><td className="max-w-0 w-full"><span className="block truncate font-medium">{m.filename}</span><span className="text-[13px] text-muted-foreground">{KIND[m.kind]?.[0]}, {dateEn(m.created_at)}</span></td><td className="text-right whitespace-nowrap tabular-nums">{bytes(m.size)}</td></tr>)}</tbody></Table> : <Empty title="No files yet" />}</Card></div></Panes>
  </>)
}

/* ---------- Delete and reset ---------- */
type ResetRow = { key: string; title: string; text: string; count: number; careful: boolean }
function Reset() {
  const can = useCan(), { data: d, mutate } = useApi<ResetRow[]>(can('security.reset') ? '/admin/security/reset' : null), [chosen, setChosen] = useState<string[]>([]), [open, setOpen] = useState(false)
  if (!can('security.reset')) return <Empty icon={<LockKeyhole />} title="Your role cannot delete data" text="An administrator can allow it under Users & roles." />
  if (!d) return <Loading />
  const picked = d.filter((r) => chosen.includes(r.key)), total = picked.reduce((n, r) => n + r.count, 0)
  return (<>
    <PageTitle title="Delete and reset" text="Clear data you no longer need. A backup of the database is made first, every time." />
    <Card className="max-w-4xl"><ul className="divide-y">{d.map((r) => <li key={r.key}><label className={cn('flex items-start gap-4 px-5 py-3.5', r.count ? 'cursor-pointer hover:bg-accent' : 'opacity-60')}><Checkbox className="mt-1" disabled={!r.count} checked={chosen.includes(r.key)} onCheckedChange={(v) => setChosen(v ? [...chosen, r.key] : chosen.filter((k) => k !== r.key))} /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 text-sm font-semibold">{r.title}{r.careful && <Badge tone="warn">Real people’s data</Badge>}</span><span className="block text-[13.5px] text-muted-foreground">{r.text}</span></span><span className="text-sm font-medium tabular-nums">{r.count.toLocaleString('en-IN')}</span></label></li>)}</ul><div className="flex flex-wrap items-center justify-end gap-3 rounded-b-[14px] border-t px-5 py-3"><span className="text-sm text-muted-foreground">{picked.length ? `${total.toLocaleString('en-IN')} entries in ${picked.length} ${picked.length === 1 ? 'group' : 'groups'}` : 'Choose what to delete'}</span><Button variant="destructive" disabled={!picked.length} onClick={() => setOpen(true)}><Eraser />Delete…</Button></div></Card>
    {open && <ResetDialog rows={picked} total={total} onClose={() => setOpen(false)} onDone={(items) => { mutate(items, { revalidate: false }); setChosen([]); setOpen(false); reload('/admin/') }} />}
  </>)
}
function ResetDialog({ rows, total, onClose, onDone }: { rows: ResetRow[]; total: number; onClose: () => void; onDone: (r: ResetRow[]) => void }) {
  const [password, setPassword] = useState(''), f = useBusy()
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title={`Delete ${total.toLocaleString('en-IN')} entries for good?`} description="Afterwards only the backup, made just before, still has them."><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); f.run(async () => { const r = await post<{ items: ResetRow[]; backup: string }>('/admin/security/reset', { groups: rows.map((x) => x.key), password }); toast.success('Deleted', { description: `Backup: ${r.backup}` }); onDone(r.items) }) }}><ul className="max-h-52 overflow-y-auto rounded-md border text-sm">{rows.map((r) => <li key={r.key} className="flex justify-between gap-4 border-b px-3 py-2 last:border-0"><span>{r.title}</span><span className="tabular-nums">{r.count.toLocaleString('en-IN')}</span></li>)}</ul><Line label="Your password" error={f.fields.password}>{(id) => <Password id={id} value={password} onChange={setPassword} />}</Line>{!f.fields.password && <Problem text={f.error} />}<div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" variant="destructive" disabled={!password || f.busy}>{f.busy && <LoaderCircle className="animate-spin" />}Delete for good</Button></div></form></DialogContent></Dialog>
}
function BlockDialog({ ip, onClose, onDone }: { ip: string; onClose: () => void; onDone: (d: Ips) => void }) {
  const [v, setV] = useState({ ip, reason: '', hours: '24' }), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title="Block an address" description="The website stays readable. Signing in, ordering and forms stop working from there."><form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(''); try { onDone(await post<Ips>('/admin/security/blocks', { ...v, hours: Number(v.hours) })); toast.success(`${v.ip} is blocked`) } catch (x) { setError((x as ApiError).fields?.ip ?? (x as ApiError).message) } finally { setBusy(false) } }}>
    <Line label="IP address" error={error}>{(id) => <Input id={id} value={v.ip} onChange={(e) => setV({ ...v, ip: e.target.value.trim() })} placeholder="203.0.113.7" required autoFocus />}</Line><Line label="Reason">{(id) => <Input id={id} value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} />}</Line><Line label="For how long">{(id) => <NativeSelect id={id} value={v.hours} onChange={(e) => setV({ ...v, hours: e.target.value })}><option value="1">1 hour</option><option value="24">1 day</option><option value="168">1 week</option><option value="720">30 days</option><option value="0">Always</option></NativeSelect>}</Line><div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Block</Button></div></form></DialogContent></Dialog>
}
