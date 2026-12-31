import type { Metadata } from 'next'
import { MediaLibrary } from '@/components/admin/media'
import { PageTitle } from '@/components/admin/shell'
export const metadata: Metadata = { title: 'Media library' }
export default function Page() { return <><PageTitle title="Media library" text="Pictures, audio, PDFs and videos used on the website." /><MediaLibrary /></> }
