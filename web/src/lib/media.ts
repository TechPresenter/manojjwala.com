/** Uploaded images carry their size in the name: /media/2026/12/name-1a2b3c_1600x1067.webp, with -400 / -800 / … variants. */
const WIDTHS = [400, 800, 1200, 1600]
export function imageSize(url?: string | null): { width: number; height: number } | null {
  const m = url?.match(/_(\d+)x(\d+)\.webp$/)
  return m ? { width: +m[1], height: +m[2] } : null
}
export function srcSet(url: string): string | undefined {
  const size = imageSize(url)
  if (!size) return undefined
  const base = url.slice(0, -5)
  const sets = WIDTHS.filter((w) => w < size.width).map((w) => `${base}-${w}.webp ${w}w`)
  return sets.length ? [...sets, `${url} ${size.width}w`].join(', ') : undefined
}
export function sized(url: string, want: number): string {
  const size = imageSize(url)
  if (!size) return url
  const w = WIDTHS.find((x) => x >= want && x < size.width)
  return w ? `${url.slice(0, -5)}-${w}.webp` : url
}
export function youtubeId(url?: string | null): string | null {
  return url?.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/)?.[1] ?? null
}
/** Address of a privacy-friendly player for the links editors paste. */
export function embedUrl(url?: string | null, autoplay = false): string | null {
  if (!url) return null
  const yt = youtubeId(url)
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt}?rel=0${autoplay ? '&autoplay=1' : ''}`
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1]
  if (vimeo) return `https://player.vimeo.com/video/${vimeo}${autoplay ? '?autoplay=1' : ''}`
  const spotify = url.match(/open\.spotify\.com\/(episode|show|playlist)\/(\w+)/)
  return spotify ? `https://open.spotify.com/embed/${spotify[1]}/${spotify[2]}` : null
}
export const thumbnail = (item: { cover?: string | null; clipping?: string | null; embed_url?: string | null }) => {
  if (item.cover || item.clipping) return (item.cover || item.clipping)!
  const yt = youtubeId(item.embed_url)
  return yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null
}
