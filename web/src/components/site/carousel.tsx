'use client'
import 'swiper/css'
import 'swiper/css/pagination'
import 'swiper/css/effect-fade'
import { Children, useState, type ReactNode } from 'react'
import { A11y, Autoplay, EffectFade, Keyboard, Pagination } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'
import type { Swiper as Instance } from 'swiper'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Slides keep a CSS width, so the page does not jump when the script starts. */
export function Carousel({ children, slide, gap = 28, fade, autoplay, label, className }: { children: ReactNode; slide?: string; gap?: number; fade?: boolean; autoplay?: number; label: string; className?: string }) {
  const [swiper, setSwiper] = useState<Instance | null>(null)
  const [state, setState] = useState({ start: true, end: false, locked: false })
  const sync = (s: Instance) => setState({ start: s.isBeginning, end: s.isEnd, locked: s.isLocked })
  const arrow = 'grid size-12 cursor-pointer place-items-center rounded-full border border-line text-strong transition-colors hover:border-flame hover:bg-flame hover:text-deep disabled:pointer-events-none disabled:opacity-35'
  return (
    <div role="region" aria-roledescription="carousel" aria-label={label} className={cn('relative', className)}>
      <Swiper modules={[A11y, Keyboard, Pagination, EffectFade, Autoplay]} onSwiper={(s) => { setSwiper(s); sync(s) }} onSlideChange={sync} onResize={sync} onLock={sync} onUnlock={sync}
        slidesPerView={slide ? 'auto' : 1} spaceBetween={gap} keyboard={{ enabled: true }} watchOverflow effect={fade ? 'fade' : 'slide'} fadeEffect={{ crossFade: true }} autoHeight={!slide && !fade}
        autoplay={autoplay ? { delay: autoplay * 1000, pauseOnMouseEnter: true, disableOnInteraction: true } : false} className={slide ? '!overflow-visible' : ''}>
        {Children.map(children, (child) => <SwiperSlide className={cn('!h-auto', slide)}>{child}</SwiperSlide>)}
      </Swiper>
      {!state.locked && <div className="mt-8 flex gap-3"><button type="button" className={arrow} aria-label="Previous" disabled={state.start} onClick={() => swiper?.slidePrev()}><ArrowLeft className="size-5" /></button><button type="button" className={arrow} aria-label="Next" disabled={state.end} onClick={() => swiper?.slideNext()}><ArrowRight className="size-5" /></button></div>}
    </div>
  )
}
