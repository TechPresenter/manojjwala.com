'use client'
import Link from 'next/link'
import { useState } from 'react'
import { BookOpen, ChartLine, Download, IndianRupee, MapPin, Megaphone, Receipt, RotateCcw, ShoppingBag, TicketPercent, UsersRound, WalletCards } from 'lucide-react'
import { download, fail, useApi, useCan } from '@/lib/admin'
import { showPhone } from '@/lib/countries'
import { cn, dateEn, money } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHead, Empty, Pills, Skeleton, Stat, Table } from '@/components/ui/display'
import { BLUE, change, DailyChart, ORANGE, Ranked } from './charts'
import { Loading } from './content'
import { CountLine, FilterCard, useFilters, usePeriod } from './filters'
import { Paging } from './media'
import { METHODS } from './shop'
import { PageTitle } from './shell'

type Sum = { orders: number; sales: number; discount: number; shipping: number; customers: number; average: number; placed: number; refunds: number; books: number }
type By = { label: string; orders: number; sales: number }[]
type Report = { from: string; to: string; days: number; totals: Sum; previous: Sum; series: { day: string; sales: number; orders: number }[]; books: { label: string; format: string; qty: number; sales: number }[]; formats: By; methods: By; states: By; sources: By; coupons: By }
const FORMAT: Record<string, string> = { print: 'Printed book', ebook: 'eBook' }, num = (n: number) => new Intl.NumberFormat('en-IN').format(n)
export function SalesScreen() {
  const p = usePeriod(), { data: d, isValidating } = useApi<Report>(`/admin/sales?${p.query()}`), can = useCan(), [show, setShow] = useState('sales')
  if (!d) return <Loading />
  const t = d.totals, b = d.previous, lists: [string, By, typeof MapPin, (s: string) => string][] = [['Printed or eBook', d.formats, BookOpen, (s) => FORMAT[s] ?? s], ['Payment method', d.methods, WalletCards, (s) => METHODS[s] ?? s], ['State', d.states, MapPin, (s) => s], ['Where buyers came from', d.sources, Megaphone, (s) => s], ['Coupons used', d.coupons, TicketPercent, (s) => s]]
  return (<>
    <PageTitle title="Sales report" text={`${dateEn(d.from)} to ${dateEn(d.to)}. Only paid orders are counted.`}>{can('orders.export') && <Button variant="outline" onClick={() => download(`/admin/sales?${p.query()}&export=csv`, `sales-${d.from}-to-${d.to}.csv`).catch(fail)}><Download />Export CSV</Button>}</PageTitle>
    <div className="mb-4">{p.bar}</div>
    <div className={cn('transition-opacity', isValidating && 'opacity-60')}>
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-3.5 xl:grid-cols-3 min-[1700px]:grid-cols-6"><Stat hue="green" icon={IndianRupee} label="Sales" value={money(t.sales)} note={change(t.sales, b.sales)} /><Stat hue="orange" icon={ShoppingBag} label="Paid orders" value={num(t.orders)} note={`${num(t.placed)} placed`} /><Stat hue="navy" icon={Receipt} label="Average order" value={money(t.average)} note={change(t.average, b.average)} /><Stat hue="blue" icon={BookOpen} label="Books sold" value={num(t.books)} note={change(t.books, b.books)} /><Stat hue="violet" icon={TicketPercent} label="Discounts given" value={money(t.discount)} note={`${money(t.shipping)} shipping charged`} /><Stat hue="pink" icon={RotateCcw} label="Refunded" value={money(t.refunds)} note={`${num(t.customers)} customers`} /></div>
      <Card className="mb-5"><CardHead icon={ChartLine} title="Per day" action={<Pills label="Show" value={show} onChange={setShow} items={[{ key: 'sales', label: 'Sales in ₹' }, { key: 'orders', label: 'Orders' }]} />} />{!t.orders ? <Empty icon={<ChartLine />} title="No paid orders in this period" text="Choose a longer period, or wait for the first sale." /> : <div className="p-5"><DailyChart data={d.series} series={show === 'sales' ? [{ key: 'sales', label: 'Sales in ₹', color: BLUE }] : [{ key: 'orders', label: 'Orders', color: ORANGE }]} label={show === 'sales' ? 'Sales per day in rupees' : 'Orders per day'} /></div>}</Card>
      {t.orders > 0 && <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card className="xl:row-span-2"><CardHead icon={BookOpen} tone="orange" title="Best sellers" /><Table><thead><tr><th>Book</th><th>Format</th><th className="text-right">Copies</th><th className="text-right">Sales</th></tr></thead><tbody>{d.books.map((x) => <tr key={x.label + x.format}><td className="font-medium">{x.label}</td><td><Badge tone={x.format === 'ebook' ? 'info' : 'neutral'}>{FORMAT[x.format]}</Badge></td><td className="text-right tabular-nums">{x.qty}</td><td className="text-right tabular-nums">{money(x.sales)}</td></tr>)}</tbody></Table></Card>
        {lists.map(([title, rows, I, name]) => <Card key={title}><CardHead icon={I} title={title} /><Ranked rows={rows.map((r) => ({ label: r.label, views: r.sales }))} empty="None in this period." name={name} show={(n) => money(n)} /></Card>)}</div>}
    </div>
  </>)
}

type Customer = { email: string; name: string; phone: string | null; orders: number; spent: number; first_order: string; last_order: string; city: string | null; state: string | null }
export function CustomersScreen() {
  const f = useFilters(), { data } = useApi<{ items: Customer[]; total: number; page: number; pages: number }>(`/admin/customers?${f.query()}`), can = useCan()
  return (<>
    <PageTitle title="Customers" text="One line for each email address that ordered">{can('orders.export') && <Button variant="outline" onClick={() => download(`/admin/customers?${f.query({ export: 'csv' })}`, 'customers.csv').catch(fail)}><Download />Export CSV</Button>}</PageTitle>
    <FilterCard f={f} placeholder="Name, email or phone" choices={[{ key: 'kind', label: 'Show', any: 'Everyone', options: [['repeat', 'Ordered more than once'], ['paid', 'Paid at least once'], ['unpaid', 'Never paid']] }]} sorts={[['', 'Latest order'], ['spent', 'Spent the most'], ['orders', 'Most orders'], ['name', 'Name']]} />
    <Card>{!data ? <div className="p-4"><Skeleton className="h-64" /></div> : !data.items.length ? <Empty icon={<UsersRound />} title={f.v.q || f.v.kind ? 'Nobody matches' : 'No customers yet'} text={f.v.q || f.v.kind ? undefined : 'People appear here after their first order.'} /> : <><CountLine total={data.total} page={data.page} per={25} one="customer" many="customers" /><Table><thead><tr><th>Customer</th><th>Phone</th><th>Place</th><th className="text-right">Orders</th><th className="text-right">Paid in total</th><th>Latest order</th><th /></tr></thead><tbody>{data.items.map((c) => <tr key={c.email}><td className="font-medium">{c.name}<span className="block text-[13px] font-normal text-muted-foreground">{c.email}</span></td><td className="whitespace-nowrap">{c.phone ? showPhone(c.phone) : '–'}</td><td>{[c.city, c.state].filter(Boolean).join(', ') || '–'}</td><td className="text-right tabular-nums">{c.orders}</td><td className="text-right tabular-nums">{money(c.spent)}</td><td className="whitespace-nowrap">{dateEn(c.last_order)}</td><td className="text-right"><Button asChild size="sm" variant="outline"><Link href={`/admin/orders?q=${encodeURIComponent(c.email)}`}>Orders</Link></Button></td></tr>)}</tbody></Table></>}
      {data && data.pages > 1 && <div className="flex justify-end border-t p-3"><Paging page={data.page} pages={data.pages} onPage={f.setPage} /></div>}</Card>
  </>)
}
