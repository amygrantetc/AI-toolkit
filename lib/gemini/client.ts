import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

// For persona synthesis and validation responses
export const getGenerativeModel = () =>
  genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })

// For generating embeddings (RAG pipeline)
export const getEmbeddingModel = () =>
  genAI.getGenerativeModel({ model: 'text-embedding-004' })

// Helper: generate text from a prompt
export async function generateText(prompt: string): Promise<string> {
  const model = getGenerativeModel()
  const result = await model.generateContent(prompt)
  return result.response.text()
}

// Helper: generate an embedding vector from text
export async function generateEmbedding(text: string): Promise<number[]> {
  const model = getEmbeddingModel()
  const result = await model.embedContent(text)
  return result.embedding.values
}
