export function chunkText(text: string, chunkWords = 500, overlapWords = 50): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return []

  const chunks: string[] = []
  const step = chunkWords - overlapWords

  for (let i = 0; i < words.length; i += step) {
    chunks.push(words.slice(i, i + chunkWords).join(' '))
    if (i + chunkWords >= words.length) break
  }

  return chunks
}
