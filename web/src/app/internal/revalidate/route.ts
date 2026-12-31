import { revalidateTag } from 'next/cache'
import { fromApi } from '@/lib/internal'
/** Called by the PHP API after an editor saves, so the website shows the change at once. */
export async function POST(req: Request) {
  if (!fromApi(req)) return Response.json({ error: 'Not allowed' }, { status: 403 })
  revalidateTag('cms', { expire: 0 })
  return Response.json({ ok: true })
}
