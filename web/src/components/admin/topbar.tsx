'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useState } from 'react'
import { Bell, Check, ChevronDown, CircleCheck, CornerDownLeft, Globe, History, KeyRound, LogOut, Mail, Search, SlidersHorizontal, UserRound } from 'lucide-react'
import { adopt, signOut, useApi, useCan, usePrefs, useSession } from '@/lib/admin'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, Popover, PopoverContent, PopoverTrigger } from '@/components/ui/overlay'
import { Face } from './face'
import { HOME, Mark, useAlerts, useNav, type Entry } from './nav'

/** The colours of the admin, and whether it may move. */
export function useAccent() {
  const [prefs, choose] = usePrefs(), { user } = useSession(), accent = prefs.accent ?? 'navy', calm = !!prefs.calm, id = user?.id
  useEffect(() => { if (id) adopt() }, [id])
  useEffect(() => { const d = document.documentElement.dataset; d.accent = accent; if (calm) d.calm = '1'; else delete d.calm }, [accent, calm])
  return [accent, (v: 'navy' | 'violet') => choose({ accent: v === 'navy' ? null : v })] as const
}

type Hit = { group: string; title: string; text: string; href: string; icon?: Entry['icon'] }
/** Finds screens, entries, pages and orders from anywhere. Opens with Ctrl K. */
function Finder({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState(''), [find, setFind] = useState(''), [at, setAt] = useState(0), nav = useNav(), router = useRouter(), id = useId()
  useEffect(() => { const t = setTimeout(() => setFind(q.trim()), 220); return () => clearTimeout(t) }, [q])
  const { data, isLoading } = useApi<Hit[]>(find.length > 1 ? `/admin/search?q=${encodeURIComponent(find)}` : null)
  const word = q.trim().toLowerCase()
  const screens = [HOME, ...nav.flatMap((g) => g.entries)].filter((e) => !word || `${e.label} ${e.text}`.toLowerCase().includes(word)).slice(0, word ? 6 : 8).map((e): Hit => ({ group: 'Screens', title: e.label, text: e.text, href: e.href, icon: e.icon }))
  const hits = [...screens, ...(find.length > 1 && word ? data ?? [] : [])], on = Math.min(at, hits.length - 1)
  const open = (h?: Hit) => { if (h) { onClose(); router.push(h.href) } }
  return <DialogContent title="Search the admin" hideTitle className="top-[12dvh] max-w-xl translate-y-0 [&>div:last-child]:p-0">
    <label className="flex items-center gap-3 border-b px-4"><Search className="size-5 text-muted-foreground" /><input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0) }} onKeyDown={(e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); setAt((on + d + hits.length) % Math.max(1, hits.length)) } else if (e.key === 'Enter') { e.preventDefault(); open(hits[on]) } }} placeholder="Search books, orders, articles, screens…" aria-label="Search" role="combobox" aria-expanded aria-controls={id} aria-activedescendant={hits[on] ? `${id}-${on}` : undefined} className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground" /></label>
    <ul id={id} role="listbox" aria-label="Results" className="max-h-[56dvh] overflow-y-auto p-2">
      {hits.map((h, i) => <li key={h.group + h.href} id={`${id}-${i}`} role="option" aria-selected={i === on} onMouseMove={() => setAt(i)} onClick={() => open(h)} className={cn('flex cursor-pointer items-center gap-3 rounded-[9px] px-3 py-2', i === on && 'bg-accent')}>
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-(--soft) text-(--soft-ink)">{h.icon ? <Mark icon={h.icon} className="size-4" /> : <Search className="size-4" />}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{h.title}</span><span className="block truncate text-[13px] text-muted-foreground">{h.group}{h.text && `, ${h.text}`}</span></span>{i === on && <CornerDownLeft className="size-4 text-muted-foreground" aria-hidden />}</li>)}
      {!hits.length && <li className="px-3 py-10 text-center text-sm text-muted-foreground">{isLoading || find !== q.trim() ? 'Searching…' : `Nothing found for “${q}”`}</li>}
    </ul></DialogContent>
}
const round = 'relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] text-[#44506a] outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[19px]'
const Count = ({ n }: { n: number }) => n > 0 ? <span className="absolute top-0.5 right-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#c5271a] px-1 text-[11px] font-bold text-white">{n > 99 ? '99+' : n}</span> : null

export function Tools() {
  const { user } = useSession(), router = useRouter(), can = useCan(), alerts = useAlerts(), [find, setFind] = useState(false), [bell, setBell] = useState(false), [accent, setAccent] = useAccent()
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFind(true) } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [])
  const others = alerts.filter((a) => a.key !== 'messages'), unread = alerts.find((a) => a.key === 'messages')?.count ?? 0
  return (<>
    <button type="button" onClick={() => setFind(true)} className="flex h-10 cursor-pointer items-center gap-2.5 rounded-[10px] text-sm text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:w-10 max-md:justify-center max-md:text-[#44506a] md:w-64 md:border md:border-input md:bg-[#fafbfe] md:px-3 md:hover:bg-accent xl:w-72"><Search className="size-[18px]" /><span className="flex-1 text-left max-md:sr-only">Search</span><kbd className="rounded-md border bg-card px-1.5 text-[11px] font-medium max-md:hidden">Ctrl K</kbd></button>
    {find && <Dialog open onOpenChange={setFind}><Finder onClose={() => setFind(false)} /></Dialog>}
    <Popover open={bell} onOpenChange={setBell}><PopoverTrigger className={round} aria-label={others.length ? `${others.length} things to do` : 'Nothing to do'}><Bell /><Count n={others.reduce((n, a) => n + a.count, 0)} /></PopoverTrigger><PopoverContent align="end" className="w-80 p-0"><p className="border-b px-4 py-3 font-semibold">Waiting for you</p>{!others.length ? <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground"><CircleCheck className="size-5 text-[#0c6e46]" />All done. Nothing is waiting.</p> : <ul className="p-1.5">{others.map((a) => <li key={a.key}><Link href={a.href} onClick={() => setBell(false)} className="block rounded-lg px-3 py-2.5 text-sm hover:bg-accent">{a.text}</Link></li>)}</ul>}</PopoverContent></Popover>
    {can('submissions.view') && <Link href="/admin/messages" className={round} aria-label={unread ? `${unread} unread messages` : 'Messages'}><Mail /><Count n={unread} /></Link>}
    <a href="/" target="_blank" rel="noopener" className={cn(round, 'max-sm:hidden')} aria-label="Open the website" title="Open the website"><Globe /></a>
    <Menu><MenuTrigger className="ml-1 flex cursor-pointer items-center gap-2.5 rounded-[10px] py-1 pr-2 pl-1 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring" aria-label="Your account">{user && <Face user={user} className="size-9" />}<span className="text-left leading-tight max-lg:hidden"><span className="block max-w-36 truncate text-sm font-semibold">{user?.name}</span><span className="block text-[12.5px] text-muted-foreground">{user?.role}</span></span><ChevronDown className="size-4 text-muted-foreground max-sm:hidden" /></MenuTrigger>
      <MenuContent className="w-60"><p className="truncate px-2.5 py-1.5 text-[13px] text-muted-foreground">{user?.email}</p><MenuSeparator /><MenuItem onSelect={() => router.push('/admin/account')}><UserRound />My account</MenuItem><MenuItem onSelect={() => router.push('/admin/account/preferences')}><SlidersHorizontal />Preferences</MenuItem><MenuItem onSelect={() => router.push('/admin/account/activity')}><History />My activity</MenuItem><MenuItem onSelect={() => router.push('/admin/account/security')}><KeyRound />Password and two-step</MenuItem><MenuItem onSelect={() => window.open('/', '_blank', 'noopener')}><Globe />Open the website</MenuItem><MenuSeparator />
        <p className="px-2.5 py-1 text-[13px] text-muted-foreground">Colours of this admin</p>{([['navy', 'Navy and orange', '#00204c', '#fe8007'], ['violet', 'Violet', '#201a58', '#6525d9']] as const).map(([k, l, a, b]) => <MenuItem key={k} role="menuitemradio" aria-checked={accent === k} onSelect={(e) => { e.preventDefault(); setAccent(k) }}><span className="flex overflow-hidden rounded-full"><span className="h-4 w-2" style={{ background: a }} /><span className="h-4 w-2" style={{ background: b }} /></span>{l}{accent === k && <Check className="ml-auto" />}</MenuItem>)}
        <MenuSeparator /><MenuItem onSelect={() => signOut()}><LogOut />Sign out</MenuItem></MenuContent></Menu>
  </>)
}
