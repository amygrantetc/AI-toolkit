'use client'

import { useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'

type FileEntry = {
  id: string
  name: string
  status: 'uploading' | 'ready' | 'failed'
}

interface Props {
  workspaceId: string
  initialFiles: Array<{ id: string; filename: string; status: string }>
}

export default function UploadArea({ workspaceId, initialFiles }: Props) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<FileEntry[]>(
    initialFiles.map(f => ({
      id: f.id,
      name: f.filename,
      status: f.status === 'ready' ? 'ready' : f.status === 'failed' ? 'failed' : 'uploading',
    }))
  )
  const [dragging, setDragging] = useState(false)
  const [synthesising, setSynthesising] = useState(false)
  const [synthError, setSynthError] = useState<string | null>(null)

  const hasReady = files.some(f => f.status === 'ready')

  const uploadFile = useCallback(
    async (file: File) => {
      const tempId = crypto.randomUUID()
      setFiles(prev => [...prev, { id: tempId, name: file.name, status: 'uploading' }])

      const formData = new FormData()
      formData.append('file', file)
      formData.append('workspaceId', workspaceId)

      try {
        const res = await fetch('/api/research/upload', { method: 'POST', body: formData })
        const data = await res.json()

        if (res.ok && data.file) {
          setFiles(prev =>
            prev.map(f =>
              f.id === tempId
                ? { id: data.file.id, name: data.file.filename, status: 'ready' }
                : f
            )
          )
        } else {
          setFiles(prev => prev.map(f => (f.id === tempId ? { ...f, status: 'failed' } : f)))
        }
      } catch {
        setFiles(prev => prev.map(f => (f.id === tempId ? { ...f, status: 'failed' } : f)))
      }
    },
    [workspaceId]
  )

  const handleFiles = useCallback(
    (list: FileList) => Array.from(list).forEach(uploadFile),
    [uploadFile]
  )

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    handleFiles(e.dataTransfer.files)
  }

  const handleSynthesise = async () => {
    setSynthesising(true)
    setSynthError(null)

    try {
      const res = await fetch('/api/persona/synthesise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId }),
      })
      const data = await res.json()

      if (res.ok && data.personaId) {
        router.push(`/consultant/${workspaceId}/review`)
      } else {
        setSynthError(data.error ?? 'Synthesis failed')
        setSynthesising(false)
      }
    } catch {
      setSynthError('Network error — please try again')
      setSynthesising(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
          dragging
            ? 'border-indigo-400 bg-indigo-50'
            : 'border-gray-300 hover:border-gray-400 bg-gray-50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.txt"
          className="hidden"
          onChange={e => e.target.files && handleFiles(e.target.files)}
        />
        <p className="text-sm font-medium text-gray-700">Drop files here or click to browse</p>
        <p className="text-xs text-gray-400 mt-1">PDF, DOCX, or TXT</p>
      </div>

      {/* File list */}
      {files.length > 0 && (
        <ul className="divide-y divide-gray-100 bg-white rounded-xl border border-gray-200">
          {files.map(file => (
            <li key={file.id} className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-gray-800 truncate mr-4">{file.name}</span>
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${
                  file.status === 'ready'
                    ? 'bg-green-100 text-green-700'
                    : file.status === 'failed'
                    ? 'bg-red-100 text-red-700'
                    : 'bg-yellow-100 text-yellow-700'
                }`}
              >
                {file.status === 'uploading' ? 'Processing…' : file.status === 'ready' ? 'Ready' : 'Failed'}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Synthesise */}
      {hasReady && (
        <div className="space-y-2">
          <button
            onClick={handleSynthesise}
            disabled={synthesising}
            className="w-full py-2.5 px-4 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {synthesising ? 'Synthesising persona…' : 'Synthesise persona'}
          </button>
          {synthError && (
            <p className="text-xs text-red-600 text-center">{synthError}</p>
          )}
        </div>
      )}
    </div>
  )
}
