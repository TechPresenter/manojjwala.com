'use client'
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div className="wrap grid justify-items-start gap-5 py-24"><h1 className="t-1">This page could not load</h1><p className="t-lead max-w-[48ch]">Please try again in a moment.</p><button type="button" className="btn btn-navy" onClick={reset}>Try again</button></div>
}
