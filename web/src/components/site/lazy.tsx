'use client'
import dynamic from 'next/dynamic'

/** Everything that slides, in files of its own: a page without a slider does not load the slider. The HTML is complete either way. */
export const Banners = dynamic(() => import('./banners').then((m) => m.Banners))
export const BookShelf = dynamic(() => import('./bookshelf').then((m) => m.BookShelf))
export const Carousel = dynamic(() => import('./carousel').then((m) => m.Carousel))
