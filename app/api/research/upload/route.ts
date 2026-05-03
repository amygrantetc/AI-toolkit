import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { extractText } from '@/lib/text/extract'
import { chunkText } from '@/lib/text/chunk'
import { generateEmbedding } from '@/lib/gemini/client'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const formData = await request.formData()
  const file = formData.get('file') as File | null
  const workspaceId = formData.get('workspaceId') as string | null

  if (!file || !workspaceId) {
    return NextResponse.json({ error: 'Missing file or workspaceId' }, { status: 400 })
  }

  const allowed = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (!['pdf', 'docx', 'txt'].includes(ext ?? '')) {
    return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 })
  }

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
  const fileBuffer = Buffer.from(await file.arrayBuffer())
  const storagePath = `${workspaceId}/${Date.now()}-${file.name}`

  // Upload to storage
  const { error: storageError } = await service.storage
    .from('research-files')
    .upload(storagePath, fileBuffer, { contentType: file.type || 'application/octet-stream' })

  if (storageError) {
    return NextResponse.json({ error: `Storage error: ${storageError.message}` }, { status: 500 })
  }

  const { data: urlData } = service.storage.from('research-files').getPublicUrl(storagePath)

  // Create research_files record (processing)
  const { data: fileRecord, error: dbError } = await supabase
    .from('research_files')
    .insert({
      workspace_id: workspaceId,
      filename: file.name,
      file_url: urlData.publicUrl,
      status: 'processing',
      uploaded_by: user.id,
    })
    .select()
    .single()

  if (dbError || !fileRecord) {
    return NextResponse.json({ error: dbError?.message ?? 'DB insert failed' }, { status: 500 })
  }

  // Extract text, chunk, embed
  try {
    const text = await extractText(fileBuffer, file.name)
    const chunks = chunkText(text)

    for (const chunk of chunks) {
      let embedding: number[] | null = null
      try {
        embedding = await generateEmbedding(chunk)
      } catch {
        // Store chunk without embedding rather than failing the whole upload
      }

      await service.from('evidence_chunks').insert({
        source_file_id: fileRecord.id,
        chunk_text: chunk,
        embedding,
        is_inferred: false,
      })
    }

    const { data: ready } = await service
      .from('research_files')
      .update({ status: 'ready' })
      .eq('id', fileRecord.id)
      .select()
      .single()

    return NextResponse.json({ file: ready })
  } catch (err) {
    await service.from('research_files').update({ status: 'failed' }).eq('id', fileRecord.id)
    const message = err instanceof Error ? err.message : 'Processing failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
