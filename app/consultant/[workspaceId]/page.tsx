import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/app/actions/auth'
import type { Database } from '@/types/database'

type Workspace = Database['public']['Tables']['workspaces']['Row']
type ResearchFile = Database['public']['Tables']['research_files']['Row']
type Persona = Database['public']['Tables']['personas']['Row'] & {
  persona_elements: Database['public']['Tables']['persona_elements']['Row'][]
}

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
    .select('*')
    .eq('id', workspaceId)
    .single()

  if (!workspace) redirect('/')
  const ws = workspace as Workspace

  const { data: personaRaw } = await supabase
    .from('personas')
    .select('*, persona_elements(*)')
    .eq('workspace_id', workspaceId)
    .maybeSingle()
  const persona = personaRaw as Persona | null

  const { data: filesRaw } = await supabase
    .from('research_files')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('uploaded_at', { ascending: false })
  const files = (filesRaw ?? []) as ResearchFile[]

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">{ws.name}</h1>
          <p className="text-xs text-indigo-600 font-medium uppercase tracking-wide mt-0.5">Consultant</p>
        </div>
        <form action={signOut}>
          <button type="submit" className="text-sm text-gray-500 hover:text-gray-700 transition-colors">
            Sign out
          </button>
        </form>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3">Domain context</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            {ws.domain_context || <span className="text-gray-400 italic">No domain context set.</span>}
          </p>
        </section>

        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Research files</h2>
            <span className="text-xs text-gray-400">{files.length} file{files.length !== 1 ? 's' : ''}</span>
          </div>
          {files.length > 0 ? (
            <ul className="divide-y divide-gray-100">
              {files.map((file) => (
                <li key={file.id} className="py-3 flex items-center justify-between">
                  <span className="text-sm text-gray-800">{file.filename}</span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    file.status === 'ready' ? 'bg-green-100 text-green-700' :
                    file.status === 'failed' ? 'bg-red-100 text-red-700' :
                    'bg-yellow-100 text-yellow-700'
                  }`}>
                    {file.status}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-400 italic">No research files uploaded yet.</p>
          )}
        </section>

        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Persona</h2>
            {persona && (
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                persona.status === 'published' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
              }`}>
                {persona.status}
              </span>
            )}
          </div>
          {persona ? (
            <div className="space-y-3">
              <p className="font-medium text-gray-900">{persona.name}</p>
              {persona.description && (
                <p className="text-sm text-gray-600">{persona.description}</p>
              )}
              <p className="text-xs text-gray-400">
                {persona.persona_elements.length} element{persona.persona_elements.length !== 1 ? 's' : ''}
              </p>
            </div>
          ) : (
            <p className="text-sm text-gray-400 italic">No persona synthesised yet. Upload research files to get started.</p>
          )}
        </section>
      </main>
    </div>
  )
}
