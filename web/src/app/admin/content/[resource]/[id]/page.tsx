import { ContentForm } from '@/components/admin/content'
export default async function Page({ params }: { params: Promise<{ resource: string; id: string }> }) { const { resource, id } = await params; return <ContentForm resource={resource} id={id} /> }
