import * as Dialog from '@radix-ui/react-dialog'
import { Bone } from '../fx/handoff'
/** The empty shape of the lines, while the prices are on their way. */
export const CartBones = () => <div className="divide-y divide-line" aria-hidden>{[0, 1].map((i) => <div key={i} className="grid grid-cols-[4.2rem_1fr] gap-4 py-5"><Bone className="aspect-[2/3] w-full" /><div className="space-y-3 pt-1"><Bone className="h-5 w-4/5" /><Bone className="h-4 w-2/5" /><Bone className="mt-4 h-10 w-36" /></div></div>)}</div>
/** Stands in the drawer until its code has arrived. */
export const CartWait = () => <div className="px-5 py-4"><Dialog.Title className="t-3 border-b border-line pb-4">Your cart</Dialog.Title><CartBones /></div>
