'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function OnboardingPage() {
  const router = useRouter()
  const [workspaceName, setWorkspaceName] = useState('')
  const [domainContext, setDomainContext] = useState('')
  const [role, setRole] = useState<'consultant' | 'member'>('consultant')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push('/auth/login')
      return
    }

    // Create workspace
    const { data: workspace, error: wsError } = await supabase
      .from('workspaces')
      .insert({ name: workspaceName, domain_context: domainContext, created_by: user.id })
      .select()
      .single()

    if (wsError || !workspace) {
      setError(wsError?.message ?? 'Failed to create workspace')
      setLoading(false)
      return
    }

    // Add creator as a member
    const { error: memberError } = await supabase
      .from('workspace_members')
      .insert({ workspace_id: workspace.id, user_id: user.id, role })

    if (memberError) {
      setError(memberError.message)
      setLoading(false)
      return
    }

    router.push(role === 'consultant' ? `/consultant/${workspace.id}` : `/team/${workspace.id}`)
    router.refresh()
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-lg">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          <h1 className="text-2xl font-semibold text-gray-900 mb-1">Set up your workspace</h1>
          <p className="text-sm text-gray-500 mb-8">
            Create a workspace to get started with the Persona Validator.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                Workspace name
              </label>
              <input
                id="name"
                type="text"
                required
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="e.g. Fintech Innovation Team"
              />
            </div>

            <div>
              <label htmlFor="context" className="block text-sm font-medium text-gray-700 mb-1">
                Domain context <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <textarea
                id="context"
                rows={3}
                value={domainContext}
                onChange={(e) => setDomainContext(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
                placeholder="Briefly describe the problem space, industry, and target user group…"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Your role</label>
              <div className="grid grid-cols-2 gap-3">
                {(['consultant', 'member'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`px-4 py-3 rounded-lg border text-sm font-medium text-left transition-colors ${
                      role === r
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    <div className="font-semibold capitalize">{r}</div>
                    <div className="text-xs mt-0.5 font-normal text-gray-500">
                      {r === 'consultant'
                        ? 'Build & manage the persona'
                        : 'Validate problem statements'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 px-4 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Creating…' : 'Create workspace'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
