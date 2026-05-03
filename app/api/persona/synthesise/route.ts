import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { generateText } from '@/lib/gemini/client'

const SYNTHESIS_PROMPT = `You are synthesising a composite user persona from real research.
Read all the provided research chunks and produce a persona profile with exactly these five elements:
1. Who they are
2. Core goals
3. Frustrations
4. Decision-making style
5. Red flags

For each element return:
- content: a 2-3 sentence description
- confidence: "high", "medium", or "low"
- basis: one sentence explaining what in the research supports this, or honestly stating it is inferred

Return valid JSON only, no preamble, in this exact shape:
{
  "name": "A short evocative persona name",
  "description": "One paragraph summary of the persona",
  "elements": [
    { "type": "who_they_are", "content": "...", "confidence": "high", "basis": "..." },
    { "type": "goals", "content": "...", "confidence": "high", "basis": "..." },
    { "type": "frustrations", "content": "...", "confidence": "medium", "basis": "..." },
    { "type": "decision_making", "content": "...", "confidence": "medium", "basis": "..." },
    { "type": "red_flags", "content": "...", "confidence": "low", "basis": "..." }
  ]
}`

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { workspaceId } = await request.json()
  if (!workspaceId) return NextResponse.json({ error: 'Missing workspaceId' }, { status: 400 })

  // Verify consultant role
  const { data: membership } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user.id)
    .single()

  if (!membership || membership.role !== 'consultant') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const service = await createServiceClient()

  // Get all ready research files for the workspace
  const { data: files } = await service
    .from('research_files')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('status', 'ready')

  if (!files?.length) {
    return NextResponse.json({ error: 'No ready research files found' }, { status: 400 })
  }

  // Get all evidence chunks for those files
  const { data: chunks } = await service
    .from('evidence_chunks')
    .select('chunk_text')
    .in('source_file_id', files.map(f => f.id))

  if (!chunks?.length) {
    return NextResponse.json({ error: 'No evidence chunks found' }, { status: 400 })
  }

  const context = chunks.map(c => c.chunk_text).join('\n\n---\n\n')
  const prompt = `${SYNTHESIS_PROMPT}\n\nRESEARCH:\n${context}`

  // Generate persona via Gemini
  let raw: string
  try {
    raw = await generateText(prompt)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini call failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }

  // Strip markdown fences if present
  const jsonStr = raw.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim()

  let persona: {
    name: string
    description: string
    elements: Array<{
      type: string
      content: string
      confidence: string
      basis: string
    }>
  }

  try {
    persona = JSON.parse(jsonStr)
  } catch {
    return NextResponse.json({ error: 'Failed to parse Gemini response as JSON', raw }, { status: 500 })
  }

  // Upsert persona (one per workspace)
  const { data: personaRecord, error: personaError } = await service
    .from('personas')
    .upsert(
      {
        workspace_id: workspaceId,
        name: persona.name,
        description: persona.description,
        status: 'draft',
      },
      { onConflict: 'workspace_id' }
    )
    .select()
    .single()

  if (personaError || !personaRecord) {
    return NextResponse.json({ error: personaError?.message ?? 'Failed to save persona' }, { status: 500 })
  }

  // Replace persona elements
  await service.from('persona_elements').delete().eq('persona_id', personaRecord.id)

  for (const el of persona.elements) {
    await service.from('persona_elements').insert({
      persona_id: personaRecord.id,
      type: el.type as import('@/types/database').ElementType,
      content: el.content,
      confidence: el.confidence as import('@/types/database').ConfidenceLevel,
      basis: el.basis,
    })
  }

  return NextResponse.json({ personaId: personaRecord.id })
}
