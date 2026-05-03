import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/app/actions/auth'
import UploadArea from './_components/UploadArea'
import type { Database } from '@/types/database'

type ResearchFile = Database['public']['Tables']['research_files']['Row']

interface Props {
  params: Promise<{ workspaceId: string }>
}

export default async function ConsultantDashboard({ params }: Props) {
  const { workspaceId } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: membership } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user.id)
    .single()

  if (!membership || membership.role !== 'consultant') redirect('/')

  const { data: workspace } = await supabase
    .from('workspaces')
    .select('name, domain_context')
    .eq('id', workspaceId)
    .single()

  if (!workspace) redirect('/')

  const { data: filesRaw } = await supabase
    .from('research_files')
    .select('id, filename, status')
    .eq('workspace_id', workspaceId)
    .order('uploaded_at', { ascending: false })

  const files = (filesRaw ?? []) as Pick<ResearchFile, 'id' | 'filename' | 'status'>[]

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">{workspace.name}</h1>
          <p className="text-xs text-indigo-600 font-medium uppercase tracking-wide mt-0.5">Consultant</p>
        </div>
        <form action={signOut}>
          <button type="submit" className="text-sm text-gray-500 hover:text-gray-700 transition-colors">
            Sign out
          </button>
        </form>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8 space-y-6">
        {workspace.domain_context && (
          <section className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Domain context</h2>
            <p className="text-sm text-gray-700 leading-relaxed">{workspace.domain_context}</p>
          </section>
        )}

        <section className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-800 mb-4">Research files</h2>
          <UploadArea workspaceId={workspaceId} initialFiles={files} />
        </section>
      </main>
    </div>
  )
}
