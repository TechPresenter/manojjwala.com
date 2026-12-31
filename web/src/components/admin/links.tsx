'use client'
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { Copy, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/overlay'

const address = (code: string) => `${window.location.origin}/go/${code}`
export const copyText = async (text: string, done = 'Copied') => { try { await navigator.clipboard.writeText(text); toast.success(done) } catch { toast.error('Copying is not allowed here. Select the text and copy it yourself.') } }
export const CopyLink = ({ code }: { code: string }) => <button type="button" onClick={() => copyText(address(code), 'Link copied')} title="Copy the link" className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-[13px] font-medium whitespace-nowrap outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">/go/{code}<Copy className="size-3.5 text-muted-foreground" aria-label="Copy" /></button>
/** The QR code of a short link, ready for print. */
export function QrDialog({ link, onClose }: { link: { code: string; title: string }; onClose: () => void }) {
  const url = address(link.code), [picture, setPicture] = useState(''), local = /localhost|127\.0\.0\.1/.test(url)
  useEffect(() => { let on = true; QRCode.toDataURL(url, { width: 1200, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#001433', light: '#ffffff' } }).then((x) => { if (on) setPicture(x) }); return () => { on = false } }, [url])
  const save = (href: string, name: string) => { const a = document.createElement('a'); a.href = href; a.download = name; a.click() }
  const svg = async () => { const text = await QRCode.toString(url, { type: 'svg', margin: 2, color: { dark: '#001433', light: '#ffffff' } }), u = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' })); save(u, `qr-${link.code}.svg`); setTimeout(() => URL.revokeObjectURL(u), 4000) }
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title={link.title}><div className="grid justify-items-center gap-4 text-center">
    {picture ? <img src={picture} alt={`QR code for ${url}`} className="size-60 rounded-xl border" /> : <span className="size-60" />}
    <p className="text-sm font-medium break-all">{url}</p>{local && <p className="rounded-[9px] bg-[#fdebc8] px-3 py-2 text-left text-sm text-[#6b3f00]">This code opens the copy on this computer. Make the one you print after the website runs on its own domain.</p>}
    <div className="flex flex-wrap justify-center gap-2"><Button variant="outline" onClick={() => copyText(url, 'Link copied')}><Copy />Copy link</Button><Button variant="outline" onClick={svg}><Download />SVG for print</Button><Button disabled={!picture} onClick={() => save(picture, `qr-${link.code}.png`)}><Download />PNG</Button></div></div></DialogContent></Dialog>
}
