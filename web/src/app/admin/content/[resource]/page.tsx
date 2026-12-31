import { ContentList } from '@/components/admin/content'
export default async function Page({ params }: { params: Promise<{ resource: string }> }) { const { resource } = await params; return <ContentList key={resource} resource={resource} /> }
