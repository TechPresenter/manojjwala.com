import { fromApi } from '@/lib/internal'
import { receiptPdf, type Receipt } from '@/lib/receipt'

/** The PHP API sends what a receipt says and gets the PDF back. */
export async function POST(req: Request) {
  if (!fromApi(req)) return Response.json({ error: 'Not allowed' }, { status: 403 })
  const pdf = await receiptPdf((await req.json()) as Receipt)
  return new Response(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' } })
}
