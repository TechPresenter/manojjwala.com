import Link from 'next/link'
import { Nib } from '@/components/site/art'
import { LogMissing } from '@/components/site/extras'
export default function NotFound() {
  return <div className="wrap grid justify-items-start gap-5 py-24"><LogMissing /><Nib className="h-14 w-9 text-flame" /><h1 className="t-1">This page is not here</h1><p className="t-lead max-w-[48ch]">The address may have changed. Try the search, or start from one of these.</p><div className="flex flex-wrap gap-3"><Link className="btn btn-navy" href="/">Home</Link><Link className="btn btn-outline" href="/articles">Articles</Link><Link className="btn btn-outline" href="/books">Books</Link></div></div>
}
