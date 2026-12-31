'use client'
import { useDeferredValue, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { AtSign, BellRing, CircleCheck, Copy, CreditCard, Download, FileText, Globe, LoaderCircle, Mail, RefreshCw, Send, Server, TriangleAlert } from 'lucide-react'
import useSWR from 'swr'
import { fail, file, get, post, put, reload, useApi, useCan, type FieldDef } from '@/lib/admin'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Badge, Card, CardHead, Empty, Skeleton } from '@/components/ui/display'
import { Input } from '@/components/ui/input'
import { useBusy } from './auth'
import { Loading } from './content'
import { Field, Row } from './fields'
import { MailFrame } from './emails/frame'
import { PageTitle } from './shell'
import { Panes } from './panes'

type Values = Record<string, unknown>
export type SettingsGroup = { name: string; label: string; screen: boolean; fields: Record<string, FieldDef>; values: Values; can_edit: boolean }
export const useWarn = (on: boolean) => useEffect(() => { if (!on) return; const w = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener('beforeunload', w); return () => window.removeEventListener('beforeunload', w) }, [on])

/** One group of settings with its own copy, unsaved warning and saving. */
export function useSettings(group: string) {
  const { data } = useApi<SettingsGroup[]>('/admin/settings'), g = data?.find((x) => x.name === group), [draft, setDraft] = useState<Values | null>(null), f = useBusy()
  useWarn(!!draft)
  const v = draft ?? g?.values ?? {}
  const save = () => f.run(async () => { try { await put(`/admin/settings/${group}`, v); await reload('/admin/settings', '/admin/dashboard', '/admin/security', '/public/bootstrap'); setDraft(null); toast.success('Saved') } catch (e) { fail(e); throw e } })
  return { g, v, loading: !data, set: (k: string, x: unknown) => setDraft((o) => ({ ...(o ?? g?.values ?? {}), [k]: x })), dirty: !!draft, busy: f.busy, errors: f.fields, save }
}
export const SaveBar = ({ s, children }: { s: Pick<ReturnType<typeof useSettings>, 'dirty' | 'busy' | 'g'>; children?: ReactNode }) => s.g?.can_edit ? <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-3 rounded-b-[14px] border-t bg-card px-5 py-3">{s.dirty && <span className="text-sm text-muted-foreground">Unsaved changes</span>}{children}<Button type="submit" disabled={!s.dirty || s.busy}>{s.busy && <LoaderCircle className="animate-spin" />}Save</Button></div> : null

/** A card with the fields of a settings group, or only some of them. */
export function GroupForm({ group, only, title, text, action, foot }: { group: string; only?: string[]; title?: string; text?: string; action?: ReactNode; foot?: ReactNode }) {
  const s = useSettings(group)
  if (s.loading) return <Card className="p-5"><Skeleton className="h-52" /></Card>
  if (!s.g) return null
  const fields = Object.entries(s.g.fields).filter(([k]) => !only || only.includes(k))
  return <Card><CardHead title={title ?? s.g.label} text={text} action={action} /><form onSubmit={(e) => { e.preventDefault(); s.save() }}><div className="grid gap-5 p-5">{fields.map(([k, d]) => <Field key={k} def={d} value={s.v[k]} error={s.errors[k]} disabled={!s.g!.can_edit} compact onChange={(x) => s.set(k, x)} />)}{foot}</div><SaveBar s={s} /></form></Card>
}
const ABOUT: Record<string, string> = { site: 'The name of the website, its last line and the maintenance page.', contact: 'Shown on the contact page, in the footer and in emails.', social: 'Empty ones do not appear on the website.', shop: 'Rules for orders and downloads. Books, prices and stock are under Bookshop.', payments: 'Money goes straight to your own account at the payment provider.', shipping: 'Creates parcels and follows them. Prices for delivery are under Bookshop, Delivery.', donate: 'Amounts, purposes, UPI and bank details on the donation page.', receipt: 'The PDF a donor gets by email and can download once the contribution has been received.', spam: 'Keeps machines out of your forms. How many messages one person may send is under Security, Rate limits.', labels: 'Words on buttons and labels everywhere on the website.' }
export function SettingsPage({ group }: { group: string }) {
  const { data } = useApi<SettingsGroup[]>('/admin/settings'), g = data?.find((x) => x.name === group)
  if (!data) return <Loading />
  if (!g) return <Empty title="Nothing here" text="These settings do not exist, or your role cannot open them." />
  if (group === 'receipt') return <ReceiptScreen />
  return <><PageTitle title={g.label} text={ABOUT[group]} /><div className="max-w-3xl"><GroupForm key={group} group={group} />{group === 'payments' && <Cashfree g={g} />}</div></>
}
/** The donation receipt: its words on the left, the PDF as it will be on the right. */
function ReceiptScreen() {
  const s = useSettings('receipt'), values = useDeferredValue(JSON.stringify(s.v)), [shot, setShot] = useState<{ url: string } | null>(null), [bad, setBad] = useState(''), ready = !!s.g
  useEffect(() => {
    if (!ready) return
    let off = false
    const t = setTimeout(() => { file('/admin/receipt-sample', JSON.parse(values)).then((b) => { if (!off) { setShot({ url: URL.createObjectURL(b) }); setBad('') } }).catch((e: Error) => { if (!off) setBad(e.message) }) }, 500)
    return () => { off = true; clearTimeout(t) }
  }, [values, ready])
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url) }, [shot])
  if (!s.g) return s.loading ? <Loading /> : <Empty title="Your role cannot open this" />
  return <><PageTitle title="Donation receipt" text={ABOUT.receipt}>{shot && <Button asChild variant="outline"><a href={shot.url} download="receipt-sample.pdf"><Download />Download the sample</a></Button>}</PageTitle>
    <Panes name="settings" cols={[1, 1.1]}>
      <Card><form onSubmit={(e) => { e.preventDefault(); s.save() }}><div className="grid gap-5 p-5">{Object.entries(s.g.fields).map(([k, d]) => <Field key={k} def={d} value={s.v[k]} error={s.errors[k]} disabled={!s.g!.can_edit} compact onChange={(x) => s.set(k, x)} />)}</div><SaveBar s={s} /></form></Card>
      <Card className="overflow-hidden @min-[52rem]/panes:sticky @min-[52rem]/panes:top-20"><CardHead icon={FileText} title="Preview" text="With a made-up donor. Logo and colours come from the design of the website, the address from Contact details." />{bad ? <p className="p-5 text-sm text-destructive" role="alert">{bad}</p> : shot ? <iframe title="Sample receipt" src={`${shot.url}#toolbar=0&navpanes=0&view=FitH`} className="h-[74vh] w-full bg-muted" /> : <div className="p-5"><Skeleton className="h-96" /></div>}</Card>
    </Panes></>
}
/** What to do at Cashfree, and whether the saved keys work. */
function Cashfree({ g }: { g: SettingsGroup }) {
  const [busy, setBusy] = useState(false), hook = `${typeof location === 'undefined' ? '' : location.origin}/api/v1/webhooks/cashfree`, set = !!g.values.cashfree_app_id && !!g.values.cashfree_secret
  const check = async () => { setBusy(true); try { const r = await post<{ mode: string }>('/admin/test-cashfree'); toast.success(r.mode === 'production' ? 'Cashfree accepts the live keys' : 'Cashfree accepts the test keys') } catch (e) { fail(e) } finally { setBusy(false) } }
  return <Card className="mt-5"><CardHead icon={CreditCard} title="Connect Cashfree" text="Four steps, about ten minutes once your Cashfree account is active" action={<Badge tone={set && g.values.cashfree_enabled ? 'good' : 'warn'}>{!set ? 'Keys missing' : !g.values.cashfree_enabled ? 'Switched off' : g.values.cashfree_mode === 'production' ? 'Live' : 'Sandbox'}</Badge>} />
    <ol className="list-decimal space-y-3 p-5 pl-10 text-sm marker:font-semibold"><li>In the Cashfree dashboard open Developers, API keys, and make a key pair. Start with test keys.</li><li>Enter the app ID and the secret key above, choose the mode that fits, switch Cashfree on and save.</li><li>At Cashfree add this address under Developers, Webhooks, for payment events. Without it a payment is missed when the buyer closes the window too early.<span className="mt-1.5 flex flex-wrap items-center gap-2"><code className="rounded bg-muted px-2 py-1 text-[13px] break-all">{hook}</code><Button type="button" size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(hook).then(() => toast.success('Copied'), () => toast.error('Please copy it by hand'))}><Copy />Copy</Button></span></li><li>Place a test order in the shop. When it works, replace the keys with the live ones and choose Live.</li></ol>
    {g.can_edit && <div className="flex justify-end border-t px-5 py-3"><Button type="button" variant="outline" disabled={busy || !set} onClick={check}>{busy ? <LoaderCircle className="animate-spin" /> : <CircleCheck />}Check the saved keys</Button></div>}</Card>
}

/* ---------- Email alerts ---------- */
const KINDS: { title: string; items: [string, string, string][] }[] = [
  { title: 'Bookshop and donations', items: [['order_new', 'New order', 'Each order, with its books and address'], ['order_paid', 'Payment for an order', 'When the money has arrived'], ['donation', 'New donation', 'Each donation, with its purpose'], ['stock', 'Book running out', 'When an order brings the stock to the limit set on the book']] },
  { title: 'Readers', items: [['form', 'Message from a form', 'Answering the email answers the sender'], ['review', 'Review waiting', 'A reader has written about a book'], ['subscriber', 'New subscriber', 'Somebody joined the newsletter']] },
  { title: 'Safety', items: [['security', 'Attacks', 'A locked account or a blocked address'], ['backup', 'Failed backup', 'The automatic copy could not be made']] },
]
export function AlertsScreen() {
  const s = useSettings('alerts'), [kind, setKind] = useState('order_new'), { data: look } = useSWR(['alert', kind], () => post<{ subject: string; html: string; to: string[]; connected: boolean }>('/admin/alert-look', { kind }), { revalidateOnFocus: false, keepPreviousData: true }), can = useCan()
  if (!s.g) return s.loading ? <Loading /> : <Empty title="Your role cannot open this" />
  const off = !s.g.can_edit, one = (k: string, title: string, text: string) => <li key={k} className={cn('flex items-center gap-3 px-5 py-3', kind === k && 'bg-accent')}><button type="button" onClick={() => setKind(k)} aria-pressed={kind === k} className="min-w-0 flex-1 cursor-pointer text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="block text-sm font-medium">{title}</span><span className="block text-[13px] text-muted-foreground">{text}</span></button><Switch aria-label={title} disabled={off} checked={!!s.v[k]} onCheckedChange={(v) => { s.set(k, v); setKind(k) }} /></li>
  return (<>
    <PageTitle title="Email alerts" text="What you and your team hear about by email. Click a line to see the email.">{can('emails.view') && <Button asChild variant="outline"><Link href="/admin/emails"><Mail />Change the wording</Link></Button>}</PageTitle>
    {look && !look.connected && <NoMail />}
    <Panes name="settings-2" cols={[1, 1.15]}>
      <Card><form onSubmit={(e) => { e.preventDefault(); s.save() }}><div className="border-b p-5"><Field def={{ ...s.g.fields.addresses, help: 'One per line or separated by commas. When empty, alerts go to the address under Domain & email, or else to the one under Contact.' }} value={s.v.addresses} error={s.errors.addresses} disabled={off} onChange={(x) => s.set('addresses', x)} /></div>
        {KINDS.map((g) => <div key={g.title} className="border-b"><h2 className="px-5 pt-4 pb-1 text-[13px] font-semibold text-muted-foreground">{g.title}</h2><ul className="divide-y">{g.items.map((i) => one(...i))}</ul></div>)}
        <div className={cn('grid gap-4 p-5 sm:grid-cols-2', kind === 'summary' && 'bg-accent')} onFocus={() => setKind('summary')}><Field def={s.g.fields.summary} value={s.v.summary} disabled={off} onChange={(x) => { s.set('summary', x); setKind('summary') }} />{s.v.summary !== 'off' && <Field def={{ ...s.g.fields.summary_hour, help: 'In India time. Needs the cron job.' }} value={s.v.summary_hour} disabled={off} onChange={(x) => s.set('summary_hour', x)} />}<button type="button" onClick={() => setKind('summary')} className="w-fit cursor-pointer text-[13px] text-[#1D5FC4] hover:underline">See the summary</button></div>
        <SaveBar s={s} /></form></Card>
      <Card className="@min-[52rem]/panes:sticky @min-[52rem]/panes:top-20"><CardHead icon={BellRing} title="Preview" text={look ? `To: ${look.to.join(', ') || 'nobody yet'}` : undefined} />{look ? <><p className="border-b px-5 py-2.5 text-sm"><span className="text-muted-foreground">Subject: </span><strong className="font-semibold">{look.subject}</strong></p><MailFrame html={look.html} className="max-h-[70vh]" /></> : <div className="p-5"><Skeleton className="h-96" /></div>}</Card>
    </Panes>
  </>)
}
/** Shown wherever something depends on a mail server that is not there yet. */
export const NoMail = ({ children }: { children?: ReactNode }) => <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[14px] border border-[#f0d5a8] bg-[#fff6e6] px-5 py-3.5 text-sm text-[#6b3f00]" role="status"><TriangleAlert className="size-5 shrink-0" aria-hidden /><p className="min-w-56 flex-1">{children ?? 'No mail server is connected yet, so no email leaves the website. You can already prepare everything.'}</p><Button asChild size="sm" variant="outline"><Link href="/admin/settings/email">Connect the mail server</Link></Button></div>

/* ---------- Domain and email ---------- */
const PRESETS: { name: string; host: string; port: number; security: string; user: string; help: string }[] = [
  { name: 'Hostinger', host: 'smtp.hostinger.com', port: 465, security: 'ssl', user: '', help: 'User: the full email address. Password: the one of that mailbox.' },
  { name: 'Google Workspace, Gmail', host: 'smtp.gmail.com', port: 587, security: 'tls', user: '', help: 'Needs two-step login at Google and an app password. The normal password does not work.' },
  { name: 'Zoho Mail (India)', host: 'smtp.zoho.in', port: 465, security: 'ssl', user: '', help: 'With two-step login at Zoho you need an app password.' },
  { name: 'Microsoft 365', host: 'smtp.office365.com', port: 587, security: 'tls', user: '', help: 'The administrator must allow “Authenticated SMTP” for the mailbox.' },
  { name: 'Brevo', host: 'smtp-relay.brevo.com', port: 587, security: 'tls', user: '', help: 'User and SMTP key are under “SMTP & API” at Brevo.' },
  { name: 'Amazon SES (Mumbai)', host: 'email-smtp.ap-south-1.amazonaws.com', port: 587, security: 'tls', user: '', help: 'Use SMTP credentials made in the SES console, not the access key.' },
]
type Check = { key: string; label: string; ok: boolean; found: string; help: string }
export function DomainScreen() {
  const s = useSettings('email'), [chosen, setChosen] = useState<string | null>(null), [test, setTest] = useState(false)
  if (!s.g) return s.loading ? <Loading /> : <Empty title="Your role cannot open this" />
  const preset = PRESETS.find((p) => p.name === chosen) ?? PRESETS.find((p) => p.host === s.v.smtp_host), rest = Object.entries(s.g.fields)
  return (<>
    <PageTitle title="Domain & email" text="The mail server that sends for the website, and whether your domain is ready for it." />
    <Panes name="settings-3" cols={[1.1, 1]}>
      <Card><CardHead icon={Server} title="Mail server (SMTP)" action={<Badge tone={s.v.smtp_host ? 'good' : 'warn'}>{s.v.smtp_host ? 'Entered' : 'Not connected'}</Badge>} />
        <form onSubmit={(e) => { e.preventDefault(); s.save() }}><div className="grid gap-5 p-5">
          {s.g.can_edit && <div><p className="mb-1.5 text-sm font-medium">Your email provider</p><div className="flex flex-wrap gap-1.5">{PRESETS.map((p) => <button key={p.name} type="button" aria-pressed={preset === p} onClick={() => { setChosen(p.name); s.set('smtp_host', p.host); s.set('smtp_port', p.port); s.set('smtp_security', p.security) }} className={cn('cursor-pointer rounded-full border px-3 py-1.5 text-[13.5px] outline-none focus-visible:ring-2 focus-visible:ring-ring', preset === p ? 'border-[#FE8007] bg-[#fff4e8] font-medium' : 'hover:bg-accent')}>{p.name}</button>)}</div>{preset && <p className="mt-2 text-[13px] text-muted-foreground">{preset.help}</p>}</div>}
          {rest.map(([k, d]) => <Field key={k} def={d} value={s.v[k]} error={s.errors[k]} disabled={!s.g!.can_edit} compact onChange={(x) => s.set(k, x)} />)}</div>
          <SaveBar s={s}><Button variant="outline" disabled={s.dirty || test || !s.v.smtp_host} title={s.dirty ? 'Save first' : undefined} onClick={async () => { setTest(true); try { const r = await post<{ to: string }>('/admin/test-email'); toast.success(`Test email sent to ${r.to}`) } catch (e) { fail(e) } finally { setTest(false) } }}>{test ? <LoaderCircle className="animate-spin" /> : <Send />}Send a test email</Button></SaveBar></form></Card>
      <DomainCheck from={String(s.v.from_email ?? '')} />
    </Panes>
  </>)
}
function DomainCheck({ from }: { from: string }) {
  const [domain, setDomain] = useState<string | null>(null), [selector, setSelector] = useState(''), name = useDeferredValue((domain ?? from.split('@')[1] ?? '').trim()), [asked, setAsked] = useState<string | null>(null)
  const { data, error, isLoading } = useSWR(asked === null ? null : ['dns', asked], () => get<{ domain: string; checks: Check[] }>(`/admin/email-domain?${new URLSearchParams({ domain: asked!.split('|')[0], selector: asked!.split('|')[1] })}`), { revalidateOnFocus: false, shouldRetryOnError: false })
  return <Card><CardHead icon={Globe} title="Will emails reach the inbox?" text="Looks up the records of your domain" />
    <form className="grid gap-4 border-b p-5" onSubmit={(e) => { e.preventDefault(); setAsked(`${name}|${selector}`) }}><div className="grid gap-4 sm:grid-cols-2"><Row label="Domain">{(id) => <Input id={id} value={domain ?? from.split('@')[1] ?? ''} placeholder="example.com" onChange={(e) => setDomain(e.target.value)} required />}</Row><Row label="DKIM selector" help="Only if your provider names one.">{(id) => <Input id={id} value={selector} onChange={(e) => setSelector(e.target.value)} />}</Row></div><Button type="submit" className="w-fit" disabled={isLoading}>{isLoading ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}Check the domain</Button></form>
    {error ? <p className="p-5 text-sm text-destructive" role="alert">{(error as Error).message}</p> : !data ? <Empty icon={<AtSign />} title="Not checked yet" text="Four records decide whether mail servers trust your emails." /> : <ul className="divide-y">{data.checks.map((c) => <li key={c.key} className="flex gap-3 px-5 py-4">{c.ok ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-[#0c6e46]" aria-label="Found" /> : <TriangleAlert className="mt-0.5 size-5 shrink-0 text-[#a64c00]" aria-label="Missing" />}<div className="min-w-0"><p className="text-sm font-semibold">{c.label}</p>{c.ok ? <p className="mt-0.5 font-mono text-[12.5px] break-all text-muted-foreground">{c.found}</p> : <p className="mt-0.5 text-[13.5px] text-muted-foreground">{c.help}</p>}</div></li>)}</ul>}
  </Card>
}
