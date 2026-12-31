import { absolute, cms } from '@/lib/api'
import type { Item } from '@/lib/types'
import { clip, stripHtml, toDate } from '@/lib/utils'
const esc = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d+/g, '')
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const resource = new URL(req.url).searchParams.get('type') === 'activities' ? 'activities' : 'events'
  const found = await cms<{ item: Item }>(`/public/content/${resource}/${encodeURIComponent((await params).slug)}`)
  const e = found?.item
  if (!e?.starts_at) return new Response('Not found', { status: 404 })
  const start = toDate(e.starts_at), end = e.ends_at ? toDate(e.ends_at) : new Date(+start + 2 * 3600_000)
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Manoj Jwala//Website//HI', 'BEGIN:VEVENT', `UID:${resource}-${e.id}@manojjwala`, `DTSTAMP:${stamp(toDate(e.updated_at))}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${esc(e.title)}`, `LOCATION:${esc([e.venue, e.city].filter(Boolean).join(', '))}`, `DESCRIPTION:${esc(clip(stripHtml(e.excerpt || e.content), 400))}`, `URL:${absolute(`/${resource}/${e.slug}`)}`, 'END:VEVENT', 'END:VCALENDAR']
  return new Response(lines.join('\r\n') + '\r\n', { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${resource}-${e.id}.ics"` } })
}
