import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/app/actions/auth'
import type { Database } from '@/types/database'

type Workspace = Database['public']['Tables']['workspaces']['Row']
type PersonaElement = Database['public']['Tables']['persona_elements']['Row']
type Persona = Database['public']['Tables']['personas']['Row'] & {
  persona_elements: PersonaElement[]
}
type Validation = Database['public']['Tables']['validations']['Row'] & {
  validation_responses: Database['public']['Tables']['validation_responses']['Row'][]
}

interface Props {
  params: Promise<{ workspaceId: string }>
}

export default async function TeamDashboard({ params }: Props) {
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

  if (!membership) redirect('/')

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
    .eq('status', 'published')
    .maybeSingle()
  const persona = personaRaw as Persona | null

  const { data: validationsRaw } = await supabase
    .from('validations')
    .select('*, validation_responses(*)')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
  const validations = (validationsRaw ?? []) as Validation[]

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">{ws.name}</h1>
          <p className="text-xs text-purple-600 font-medium uppercase tracking-wide mt-0.5">Team</p>
        </div>
        <form action={signOut}>
          <button type="submit" className="text-sm text-gray-500 hover:text-gray-700 transition-colors">
            Sign out
          </button>
        </form>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Persona</h2>
          {persona ? (
            <div className="space-y-4">
              <p className="text-lg font-semibold text-gray-900">{persona.name}</p>
              {persona.description && (
                <p className="text-sm text-gray-600 leading-relaxed">{persona.description}</p>
              )}
              <div className="flex gap-4 pt-2">
                {(['high', 'medium', 'low'] as const).map((level) => {
                  const count = persona.persona_elements.filter((el) => el.confidence === level).length
                  return (
                    <div key={level} className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${
                        level === 'high' ? 'bg-green-500' :
                        level === 'medium' ? 'bg-yellow-500' : 'bg-red-400'
                      }`} />
                      <span className="text-xs text-gray-500 capitalize">{level}: {count}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-400 italic">
              No published persona yet. Your consultant is still building it.
            </p>
          )}
        </section>

        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Validations</h2>
            <span className="text-xs text-gray-400">{validations.length} saved</span>
          </div>
          {validations.length > 0 ? (
            <ul className="divide-y divide-gray-100">
              {validations.map((v) => (
                <li key={v.id} className="py-3">
                  <p className="text-sm text-gray-800 font-medium">{v.statement}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {new Date(v.created_at).toLocaleDateString()} ·{' '}
                    {v.validation_responses.length} response{v.validation_responses.length !== 1 ? 's' : ''}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-400 italic">No validations yet. Enter a problem statement to get started.</p>
          )}
        </section>
      </main>
    </div>
  )
}
