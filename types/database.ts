export type WorkspaceRole = 'consultant' | 'member'
export type FileStatus = 'processing' | 'ready' | 'failed'
export type PersonaStatus = 'draft' | 'published'
export type ElementType = 'who_they_are' | 'goals' | 'frustrations' | 'decision_making' | 'red_flags'
export type ConfidenceLevel = 'high' | 'medium' | 'low'

export type Database = {
  public: {
    Tables: {
      workspaces: {
        Row: {
          id: string
          name: string
          domain_context: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          domain_context?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          domain_context?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      workspace_members: {
        Row: {
          id: string
          workspace_id: string
          user_id: string
          role: WorkspaceRole
          joined_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          user_id: string
          role: WorkspaceRole
          joined_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          user_id?: string
          role?: WorkspaceRole
          joined_at?: string
        }
        Relationships: []
      }
      research_files: {
        Row: {
          id: string
          workspace_id: string
          filename: string
          file_url: string
          status: FileStatus
          uploaded_by: string | null
          uploaded_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          filename: string
          file_url: string
          status?: FileStatus
          uploaded_by?: string | null
          uploaded_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          filename?: string
          file_url?: string
          status?: FileStatus
          uploaded_by?: string | null
          uploaded_at?: string
        }
        Relationships: []
      }
      personas: {
        Row: {
          id: string
          workspace_id: string
          name: string
          description: string | null
          status: PersonaStatus
          published_by: string | null
          published_at: string | null
        }
        Insert: {
          id?: string
          workspace_id: string
          name: string
          description?: string | null
          status?: PersonaStatus
          published_by?: string | null
          published_at?: string | null
        }
        Update: {
          id?: string
          workspace_id?: string
          name?: string
          description?: string | null
          status?: PersonaStatus
          published_by?: string | null
          published_at?: string | null
        }
        Relationships: []
      }
      persona_elements: {
        Row: {
          id: string
          persona_id: string
          type: ElementType
          content: string
          confidence: ConfidenceLevel
          basis: string | null
          is_caveated: boolean
          caveat_note: string | null
        }
        Insert: {
          id?: string
          persona_id: string
          type: ElementType
          content: string
          confidence: ConfidenceLevel
          basis?: string | null
          is_caveated?: boolean
          caveat_note?: string | null
        }
        Update: {
          id?: string
          persona_id?: string
          type?: ElementType
          content?: string
          confidence?: ConfidenceLevel
          basis?: string | null
          is_caveated?: boolean
          caveat_note?: string | null
        }
        Relationships: []
      }
      evidence_chunks: {
        Row: {
          id: string
          persona_element_id: string | null
          source_file_id: string
          chunk_text: string
          is_inferred: boolean
          embedding: number[] | null
        }
        Insert: {
          id?: string
          persona_element_id?: string | null
          source_file_id: string
          chunk_text: string
          is_inferred?: boolean
          embedding?: number[] | null
        }
        Update: {
          id?: string
          persona_element_id?: string | null
          source_file_id?: string
          chunk_text?: string
          is_inferred?: boolean
          embedding?: number[] | null
        }
        Relationships: []
      }
      validations: {
        Row: {
          id: string
          workspace_id: string
          persona_id: string | null
          statement: string
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          persona_id?: string | null
          statement: string
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          persona_id?: string | null
          statement?: string
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      validation_responses: {
        Row: {
          id: string
          validation_id: string
          persona_element_id: string | null
          confidence: ConfidenceLevel
          response_text: string
          reasoning: string | null
        }
        Insert: {
          id?: string
          validation_id: string
          persona_element_id?: string | null
          confidence: ConfidenceLevel
          response_text: string
          reasoning?: string | null
        }
        Update: {
          id?: string
          validation_id?: string
          persona_element_id?: string | null
          confidence?: ConfidenceLevel
          response_text?: string
          reasoning?: string | null
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: {
      workspace_role: WorkspaceRole
      file_status: FileStatus
      persona_status: PersonaStatus
      element_type: ElementType
      confidence_level: ConfidenceLevel
    }
    CompositeTypes: Record<string, never>
  }
}
