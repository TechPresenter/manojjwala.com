'use client'
import dynamic from 'next/dynamic'
import { Loading } from '../content'
import { Overview } from './overview'

const SCREENS: Record<string, React.ComponentType> = {
  live: dynamic(() => import('./live').then((m) => m.Live), { loading: Loading }), sources: dynamic(() => import('./lists').then((m) => m.Sources), { loading: Loading }), pages: dynamic(() => import('./lists').then((m) => m.PagesReport), { loading: Loading }), audience: dynamic(() => import('./lists').then((m) => m.Audience), { loading: Loading }),
  behaviour: dynamic(() => import('./behaviour').then((m) => m.Behaviour), { loading: Loading }), conversions: dynamic(() => import('./conversions').then((m) => m.Conversions), { loading: Loading }), heatmaps: dynamic(() => import('./heatmaps').then((m) => m.Heatmaps), { loading: Loading }), recordings: dynamic(() => import('./recordings').then((m) => m.Recordings), { loading: Loading }),
  reports: dynamic(() => import('./reports').then((m) => m.Reports), { loading: Loading }), counting: dynamic(() => import('./counting').then((m) => m.Counting), { loading: Loading }),
}
const Player = dynamic(() => import('./player').then((m) => m.Player), { loading: Loading })
export const TABS = Object.keys(SCREENS)
export function Analytics({ tab, id }: { tab?: string; id?: string }) {
  if (tab === 'recordings' && id) return <Player id={id} />
  const Tab = tab ? SCREENS[tab] : Overview
  return <Tab />
}
