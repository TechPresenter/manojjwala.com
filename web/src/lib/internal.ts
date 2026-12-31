import 'server-only'
import { timingSafeEqual } from 'node:crypto'

/** Whether a request really comes from the PHP API, which knows the shared secret. */
export function fromApi(req: Request) {
  const want = Buffer.from(process.env.REVALIDATE_SECRET ?? ''), got = Buffer.from(req.headers.get('x-revalidate-secret') ?? '')
  return want.length > 0 && want.length === got.length && timingSafeEqual(want, got)
}
