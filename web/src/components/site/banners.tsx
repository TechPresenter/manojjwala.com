'use client'
import 'swiper/css'
import 'swiper/css/effect-fade'
import { Children, useEffect, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from 'react'
import { EffectFade, Keyboard } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'
import type { Swiper as Instance } from 'swiper'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Sweep, type SweepHandle } from '../fx/field'

/** Large banners that change by themselves. The line at the bottom shows how long each one stays, and its end brings the next: no clock has to run beside it. Every visitor can stop them. */
export function Banners({ children, names, light, seconds = 0, fade = true }: { children: ReactNode; names: string[]; light: boolean[]; seconds?: number; fade?: boolean }) {
  const slides = Children.toArray(children), n = slides.length, sweep = useRef<SweepHandle>(null)
  const [swiper, setSwiper] = useState<Instance | null>(null), [at, setAt] = useState(0), [stopped, setStopped] = useState(!seconds), [held, setHeld] = useState(false)
  const begin = (s: Instance) => { setSwiper(s); if (s.el.closest('.still') || matchMedia('(prefers-reduced-motion: reduce)').matches) setStopped(true) }
  // The next banner's pictures come a little ahead of time, so that it does not open with an empty frame.
  useEffect(() => {
    if (!swiper) return
    const wait = setTimeout(() => { for (const i of [at, (at + 1) % n]) swiper.slides[i]?.querySelectorAll('img').forEach((img) => { img.loading = 'eager' }) }, 1200)
    return () => clearTimeout(wait)
  }, [swiper, at, n])
  const mouse = (on: boolean) => (e: PointerEvent) => { if (e.pointerType === 'mouse') setHeld(on) }, line = (i: number) => i !== at || (!stopped && !swiper) ? { transform: 'scaleX(0)' } : stopped ? undefined : { animation: `banner-run ${seconds}s linear both ${held ? 'paused' : 'running'}` }
  const round = 'grid size-11 cursor-pointer place-items-center rounded-full border border-current/35 text-strong backdrop-blur-sm transition-colors hover:border-flame hover:bg-flame hover:text-deep'
  return (
    <div role="region" aria-roledescription="carousel" aria-label="Banners" className="relative" onFocusCapture={(e: FocusEvent<HTMLElement>) => { if (e.target.matches(':focus-visible')) setHeld(true) }} onBlurCapture={() => setHeld(false)}>
      {/* Swiper takes every "on…" for one of its own events, so the pointer is watched around it. */}
      <div onPointerEnter={mouse(true)} onPointerLeave={mouse(false)}><Swiper modules={[EffectFade, Keyboard]} onSwiper={begin} onSlideChange={(s) => { sweep.current?.run(s.activeIndex > s.previousIndex ? 1 : -1); setAt(s.activeIndex) }} onTouchStart={() => setHeld(true)} onTouchEnd={() => setHeld(false)}
        slidesPerView={1} speed={fade ? 900 : 700} rewind keyboard={{ enabled: true }} effect={fade ? 'fade' : 'slide'} fadeEffect={{ crossFade: true }}>
        {slides.map((s, i) => <SwiperSlide key={i} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${n}`} inert={i !== at} className="!flex !h-auto [&>*]:w-full">{s}</SwiperSlide>)}
      </Swiper></div><Sweep ref={sweep} />
      <div data-tone={light[at] ? 'light' : 'dark'} className="pointer-events-none absolute inset-x-0 bottom-0 z-10"><div className="wrap flex items-center justify-between gap-6 pb-5 @3xl:pb-7">
        <div role="group" aria-label="Choose a banner" className="pointer-events-auto flex items-center gap-2 text-strong">
          {names.map((name, i) => <button key={i} type="button" aria-label={`Banner ${i + 1}: ${name}`} aria-current={i === at || undefined} onClick={() => swiper?.slideTo(i)} className="group/line cursor-pointer py-3"><span className={cn('block h-1 overflow-hidden rounded-full bg-current/30 transition-[width] duration-300 group-hover/line:bg-current/55', i === at ? 'w-14 @3xl:w-20' : 'w-7 @3xl:w-9')}><span className="block h-full w-full origin-left rounded-full bg-flame" style={line(i)} onAnimationEnd={() => swiper?.slideNext()} /></span></button>)}
        </div>
        <div className="pointer-events-auto flex items-center gap-2.5 text-strong">
          <span className="mr-1.5 text-[.95em] font-semibold tabular-nums @max-xl:hidden" aria-hidden>{at + 1} <span className="opacity-60">/ {n}</span></span>
          {seconds > 0 && <button type="button" onClick={() => setStopped(!stopped)} aria-label={stopped ? 'Let the banners change' : 'Stop the banners'} className={round}>{stopped ? <Play className="size-4.5 fill-current" /> : <Pause className="size-4.5 fill-current" />}</button>}
          <button type="button" onClick={() => swiper?.slidePrev()} aria-label="Previous banner" className={cn(round, '@max-xl:hidden')}><ChevronLeft className="size-5.5" /></button>
          <button type="button" onClick={() => swiper?.slideNext()} aria-label="Next banner" className={cn(round, '@max-xl:hidden')}><ChevronRight className="size-5.5" /></button>
        </div>
      </div></div>
    </div>
  )
}
