'use client'
import { useRef, useState, type DragEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { BookOpen, Check, Copy, FileAudio, FileText, FileVideo, Folder, LoaderCircle, Lock, Search, Trash2, Upload, X } from 'lucide-react'
import { del, fail, post, put, reload, useApi, useCan } from '@/lib/admin'
import { sized } from '@/lib/media'
import { cn, dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Dialog, DialogContent, useConfirm } from '@/components/ui/overlay'
import { Empty, Skeleton } from '@/components/ui/display'
import { Line } from './auth'

export type MediaFile = { id: number; folder: string; filename: string; url: string; mime: string; kind: 'image' | 'audio' | 'video' | 'document'; size: number; width: number | null; height: number | null; alt: string | null; caption: string | null; is_private: boolean | number; created_at: string; usage?: { resource: string; id: number; title: string }[] }
type Library = { items: MediaFile[]; total: number; page: number; pages: number; folders: { folder: string; n: number }[]; bytes: number }
export const bytes = (n: number) => n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`
const KindIcon = ({ file, className = 'size-8' }: { file: Pick<MediaFile, 'kind'>; className?: string }) => file.kind === 'audio' ? <FileAudio className={className} /> : file.kind === 'video' ? <FileVideo className={className} /> : <FileText className={className} />
export const Thumb = ({ src, alt = '', className }: { src: string; alt?: string; className?: string }) => <img src={sized(src, 400)} alt={alt} loading="lazy" className={className} />
/** The whole front cover of a book in its own shape, or a small book where there is no picture yet. */
export const BookThumb = ({ src }: { src?: string | null }) => src ? <Thumb src={src} className="h-16 w-12 rounded-[3px] object-contain" /> : <span className="grid h-16 w-12 place-items-center rounded-[3px] border bg-(--soft) text-muted-foreground" title="No cover picture yet"><BookOpen className="size-5" aria-hidden /></span>

export async function upload(files: File[] | FileList, extra: { folder?: string; private?: boolean } = {}): Promise<MediaFile[]> {
  const f = new FormData(); for (const x of Array.from(files)) f.append('files[]', x)
  if (extra.folder) f.append('folder', extra.folder); if (extra.private) f.append('private', '1')
  const r = await post<{ items: MediaFile[]; errors: string[] }>('/admin/media', f)
  r.errors?.forEach((e) => toast.error(e)); if (r.items.length) { toast.success(r.items.length === 1 ? 'File uploaded' : `${r.items.length} files uploaded`); reload('/admin/media') }
  return r.items
}
function Drop({ onFiles, children, className }: { onFiles: (f: FileList) => void; children: ReactNode; className?: string }) {
  const [over, setOver] = useState(false)
  const stop = (e: DragEvent, v: boolean) => { if (!e.dataTransfer.types.includes('Files')) return; e.preventDefault(); setOver(v) }
  return <div className={cn('relative', className)} onDragOver={(e) => stop(e, true)} onDragLeave={(e) => stop(e, false)} onDrop={(e) => { stop(e, false); if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files) }}>{children}{over && <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-md border-2 border-dashed border-[#FE8007] bg-card/90 font-medium">Drop to upload</div>}</div>
}

export function MediaLibrary({ kind, multiple, picked, onPick, privateFiles }: { kind?: string; multiple?: boolean; picked?: MediaFile[]; onPick?: (f: MediaFile[]) => void; privateFiles?: boolean }) {
  const [q, setQ] = useState(''), [folder, setFolder] = useState(''), [type, setType] = useState(kind ?? ''), [page, setPage] = useState(1), [busy, setBusy] = useState(false), [detail, setDetail] = useState<number | null>(null)
  const input = useRef<HTMLInputElement>(null), can = useCan()
  const query = new URLSearchParams({ page: String(page), per_page: '36', ...(q && { q }), ...(folder && { folder }), ...(type && { kind: type }) })
  const { data, error } = useApi<Library>(`/admin/media?${query}`)
  const send = async (files: FileList) => { setBusy(true); try { const items = await upload(files, { folder: folder || undefined, private: privateFiles }); if (onPick && items.length) onPick(multiple ? [...(picked ?? []), ...items] : [items[0]]) } catch (e) { fail(e) } finally { setBusy(false) } }
  const toggle = (f: MediaFile) => { if (!onPick) return setDetail(f.id); const on = picked?.some((p) => p.id === f.id); onPick(on ? picked!.filter((p) => p.id !== f.id) : multiple ? [...(picked ?? []), f] : [f]) }
  return (
    <Drop onFiles={send}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative min-w-48 flex-1"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" /><Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Search files" aria-label="Search files" className="pl-9" /></label>
        {!kind && <NativeSelect aria-label="File type" className="w-auto" value={type} onChange={(e) => { setType(e.target.value); setPage(1) }}><option value="">All types</option><option value="image">Images</option><option value="audio">Audio</option><option value="video">Video</option><option value="document">Documents</option></NativeSelect>}
        <NativeSelect aria-label="Folder" className="w-auto" value={folder} onChange={(e) => { setFolder(e.target.value); setPage(1) }}><option value="">All folders</option>{data?.folders.map((f) => <option key={f.folder} value={f.folder}>{f.folder} ({f.n})</option>)}</NativeSelect>
        {can('media.edit') && <><input ref={input} type="file" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { if (e.target.files?.length) send(e.target.files); e.target.value = '' }} /><Button disabled={busy} onClick={() => input.current?.click()}>{busy ? <LoaderCircle className="animate-spin" /> : <Upload />}Upload</Button></>}
      </div>
      {error ? <Empty title={error.message} /> : !data ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="aspect-square" />)}</div> : !data.items.length ? <Empty icon={<Upload />} title={q || folder || type ? 'No files match' : 'No files yet'} text="Drag files here, or use the Upload button." /> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">{data.items.map((f) => { const on = picked?.some((p) => p.id === f.id); return (
          <li key={f.id}><button type="button" onClick={() => toggle(f)} aria-pressed={onPick ? !!on : undefined} className={cn('group block w-full cursor-pointer overflow-hidden rounded-md border bg-card text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50', on && 'ring-2 ring-[#FE8007]')}>
            <span className={cn('relative grid aspect-square place-items-center overflow-hidden', /light/.test(f.filename) && f.folder === 'brand' ? 'bg-[#00204C]' : 'bg-[repeating-conic-gradient(#eef1f5_0_25%,#fff_0_50%)] bg-[length:16px_16px]')}>{f.kind === 'image' ? <Thumb src={f.url} alt={f.alt ?? ''} className="h-full w-full object-contain" /> : <KindIcon file={f} />}{on && <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-[#FE8007] text-[#001433]"><Check className="size-4" /></span>}{!!f.is_private && <Lock className="absolute bottom-2 left-2 size-4" aria-label="Private" />}</span>
            <span className="block truncate px-2 pt-1.5 text-[13px]">{f.filename}</span><span className="block px-2 pb-1.5 text-xs text-muted-foreground">{f.width ? `${f.width} × ${f.height}, ` : ''}{bytes(f.size)}</span>
          </button></li>) })}</ul>
      )}
      {data && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"><span>{data.total} files, {bytes(data.bytes)} used</span>{data.pages > 1 && <Paging page={data.page} pages={data.pages} onPage={setPage} />}</div>}
      {detail !== null && <Detail id={detail} folders={data?.folders.map((f) => f.folder) ?? []} onClose={() => setDetail(null)} />}
    </Drop>
  )
}
export const Paging = ({ page, pages, onPage }: { page: number; pages: number; onPage: (n: number) => void }) => <nav aria-label="Pages" className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button><span className="text-sm">{page} of {pages}</span><Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button></nav>

function Detail({ id, folders, onClose }: { id: number; folders: string[]; onClose: () => void }) {
  const { data: f } = useApi<MediaFile>(`/admin/media/${id}`), can = useCan(), ask = useConfirm()
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title="File details" className="max-w-3xl">{f && f.id === id ? <DetailForm key={f.id} f={f} folders={folders} edit={can('media.edit')} onDone={onClose} onDelete={can('media.delete') ? async () => {
    if (!await ask({ title: `Delete ${f.filename}?`, text: f.usage?.length ? `It is used in: ${f.usage.map((u) => u.title).slice(0, 5).join(', ')}. Those places will show no file.` : 'This cannot be undone.' })) return
    try { await del(`/admin/media/${f.id}${f.usage?.length ? '?force=1' : ''}`); toast.success('File deleted'); reload('/admin/media'); onClose() } catch (e) { fail(e) }
  } : undefined} /> : <Skeleton className="h-72" />}</DialogContent></Dialog>
}
function DetailForm({ f, folders, edit, onDone, onDelete }: { f: MediaFile; folders: string[]; edit: boolean; onDone: () => void; onDelete?: () => void }) {
  const [v, setV] = useState({ alt: f.alt ?? '', caption: f.caption ?? '', folder: f.folder })
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div className="grid min-h-52 place-items-center rounded-md bg-muted p-3">{f.kind === 'image' ? <Thumb src={sized(f.url, 800)} alt={f.alt ?? ''} className="max-h-80 object-contain" /> : f.kind === 'audio' && !f.is_private ? <audio controls src={f.url} className="w-full" /> : <KindIcon file={f} className="size-16" />}</div>
      <form className="grid content-start gap-4" onSubmit={async (e) => { e.preventDefault(); try { await put(`/admin/media/${f.id}`, v); toast.success('Saved'); reload('/admin/media'); onDone() } catch (x) { fail(x) } }}>
        <p className="text-sm break-all text-muted-foreground">{f.filename}<br />{f.width ? `${f.width} × ${f.height}, ` : ''}{bytes(f.size)}, {dateEn(f.created_at)}</p>
        <Line label="Description for screen readers">{(id) => <Input id={id} value={v.alt} disabled={!edit} onChange={(e) => setV({ ...v, alt: e.target.value })} />}</Line>
        <Line label="Caption">{(id) => <Textarea id={id} rows={2} value={v.caption} disabled={!edit} onChange={(e) => setV({ ...v, caption: e.target.value })} />}</Line>
        <Line label="Folder">{(id) => <><Input id={id} list="folders" value={v.folder} disabled={!edit} onChange={(e) => setV({ ...v, folder: e.target.value })} /><datalist id="folders">{folders.map((x) => <option key={x} value={x} />)}</datalist></>}</Line>
        {!!f.usage?.length && <p className="text-sm"><Folder className="mr-1 inline size-4" />Used in: {f.usage.map((u) => u.title).join(', ')}</p>}
        <div className="flex flex-wrap gap-2">{edit && <Button type="submit">Save</Button>}{!f.is_private && <Button variant="outline" onClick={() => navigator.clipboard.writeText(location.origin + f.url).then(() => toast.success('Link copied'))}><Copy />Copy link</Button>}{onDelete && <Button variant="ghost" className="text-destructive" onClick={onDelete}><Trash2 />Delete</Button>}</div>
      </form>
    </div>
  )
}

export function MediaDialog({ kind, multiple, privateFiles, onClose, onChoose }: { kind?: string; multiple?: boolean; privateFiles?: boolean; onClose: () => void; onChoose: (files: MediaFile[]) => void }) {
  const [picked, setPicked] = useState<MediaFile[]>([])
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title={multiple ? 'Choose files' : 'Choose a file'} className="max-w-5xl"><MediaLibrary kind={kind} multiple={multiple} privateFiles={privateFiles} picked={picked} onPick={setPicked} /><div className="sticky -bottom-4 -mx-5 mt-4 flex items-center justify-end gap-2 border-t bg-card px-5 py-3"><span className="mr-auto text-sm text-muted-foreground">{picked.length ? `${picked.length} chosen` : ''}</span><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={!picked.length} onClick={() => { onChoose(picked); onClose() }}>Use {picked.length > 1 ? `${picked.length} files` : 'this file'}</Button></div></DialogContent></Dialog>
}
/** One picture: preview, choose, drop or clear. */
export function ImageField({ value, onChange, disabled, label, compact }: { value?: string | null; onChange: (v: string | null) => void; disabled?: boolean; label: string; compact?: boolean }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false)
  const send = async (files: FileList) => { setBusy(true); try { const [f] = await upload([files[0]]); if (f) onChange(f.url) } catch (e) { fail(e) } finally { setBusy(false) } }
  return (
    <Drop onFiles={send}>
      {value ? <div className="group relative overflow-hidden rounded-md border bg-[repeating-conic-gradient(#e6eaf0_0_25%,#f6f8fa_0_50%)] bg-[length:16px_16px]"><Thumb src={value} className={cn('mx-auto object-contain', compact ? 'max-h-32' : 'max-h-56')} />{!disabled && <div className="flex gap-1.5 border-t bg-card p-1.5"><Button size="sm" variant="outline" className="flex-1" onClick={() => setOpen(true)}>Replace</Button><Button size="icon-sm" variant="ghost" aria-label={`Remove ${label}`} onClick={() => onChange(null)}><X /></Button></div>}</div>
        : <button type="button" disabled={disabled || busy} onClick={() => setOpen(true)} className={cn('grid w-full cursor-pointer place-items-center gap-1 rounded-md border border-dashed border-input bg-card px-3 text-sm text-muted-foreground outline-none hover:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60', compact ? 'py-4' : 'py-8')}>{busy ? <LoaderCircle className="size-5 animate-spin" /> : <Upload className="size-5" />}Choose or drop an image</button>}
      {open && <MediaDialog kind="image" onClose={() => setOpen(false)} onChoose={([f]) => onChange(f.url)} />}
    </Drop>
  )
}
/** Audio, PDF or any other file, stored as its address or (for eBooks) its number. */
export function FileField({ value, onChange, disabled, kind, byId }: { value?: string | number | null; onChange: (v: string | number | null) => void; disabled?: boolean; kind?: string; byId?: boolean }) {
  const [open, setOpen] = useState(false)
  const { data } = useApi<MediaFile>(byId && value ? `/admin/media/${value}` : null)
  const name = byId ? data?.filename ?? (value ? `File ${value}` : '') : String(value ?? '').split('/').pop()
  return <div className="flex items-center gap-2">{value ? <span className="flex min-w-0 flex-1 items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-sm">{byId ? <Lock className="size-4 shrink-0" /> : <FileText className="size-4 shrink-0" />}<span className="truncate">{name}</span></span> : <span className="flex-1 text-sm text-muted-foreground">No file</span>}{!disabled && <><Button variant="outline" onClick={() => setOpen(true)}>{value ? 'Replace' : 'Choose'}</Button>{!!value && <Button size="icon" variant="ghost" aria-label="Remove file" onClick={() => onChange(null)}><X /></Button>}</>}{open && <MediaDialog kind={kind} privateFiles={byId} onClose={() => setOpen(false)} onChoose={([f]) => onChange(byId ? f.id : f.url)} />}</div>
}
