import type { ReactNode } from 'react'
import { SectionHead } from './frame'
/** Simple page body used by the cart, checkout, orders and other working pages. */
export const Plain = ({ title, kicker, text, children }: { title: string; kicker?: string; text?: string; children: ReactNode }) => <section className="@container"><div className="wrap py-12 @3xl:py-16"><SectionHead as="h1" title={title} kicker={kicker} text={text} />{children}</div></section>
