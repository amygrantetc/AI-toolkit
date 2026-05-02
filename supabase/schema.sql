-- ============================================================
-- Persona Validator — Supabase Schema + RLS
-- Run this in the Supabase SQL editor (Dashboard > SQL Editor)
-- ============================================================

-- Enable pgvector extension
create extension if not exists vector;

-- ─────────────────────────────────────────────
-- Enums
-- ─────────────────────────────────────────────
create type workspace_role as enum ('consultant', 'member');
create type file_status as enum ('processing', 'ready', 'failed');
create type persona_status as enum ('draft', 'published');
create type element_type as enum ('who_they_are', 'goals', 'frustrations', 'decision_making', 'red_flags');
create type confidence_level as enum ('high', 'medium', 'low');

-- ─────────────────────────────────────────────
-- Tables
-- ─────────────────────────────────────────────

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  domain_context text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);

create table workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role workspace_role not null,
  joined_at timestamptz default now(),
  unique(workspace_id, user_id)
);

create table research_files (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  filename text not null,
  file_url text not null,
  status file_status default 'processing',
  uploaded_by uuid references auth.users(id),
  uploaded_at timestamptz default now()
);

create table personas (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  name text not null,
  description text,
  status persona_status default 'draft',
  published_by uuid references auth.users(id),
  published_at timestamptz,
  unique(workspace_id)
);

create table persona_elements (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid references personas(id) on delete cascade,
  type element_type not null,
  content text not null,
  confidence confidence_level not null,
  basis text,
  is_caveated boolean default false,
  caveat_note text
);

create table evidence_chunks (
  id uuid primary key default gen_random_uuid(),
  persona_element_id uuid references persona_elements(id) on delete cascade,
  source_file_id uuid references research_files(id) on delete cascade,
  chunk_text text not null,
  is_inferred boolean default false,
  embedding vector(1536)
);

-- HNSW index for fast similarity search
create index on evidence_chunks using hnsw (embedding vector_cosine_ops);

create table validations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  persona_id uuid references personas(id),
  statement text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);

create table validation_responses (
  id uuid primary key default gen_random_uuid(),
  validation_id uuid references validations(id) on delete cascade,
  persona_element_id uuid references persona_elements(id),
  confidence confidence_level not null,
  response_text text not null,
  reasoning text
);

-- ─────────────────────────────────────────────
-- Helper function: is the current user a member of a workspace?
-- ─────────────────────────────────────────────
create or replace function is_workspace_member(ws_id uuid)
returns boolean
language sql security definer stable
as $$
  select exists (
    select 1 from workspace_members
    where workspace_id = ws_id
      and user_id = auth.uid()
  );
$$;

-- Helper: is the current user a consultant in a workspace?
create or replace function is_workspace_consultant(ws_id uuid)
returns boolean
language sql security definer stable
as $$
  select exists (
    select 1 from workspace_members
    where workspace_id = ws_id
      and user_id = auth.uid()
      and role = 'consultant'
  );
$$;

-- ─────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────
alter table workspaces enable row level security;
alter table workspace_members enable row level security;
alter table research_files enable row level security;
alter table personas enable row level security;
alter table persona_elements enable row level security;
alter table evidence_chunks enable row level security;
alter table validations enable row level security;
alter table validation_responses enable row level security;

-- ── workspaces ──
create policy "members can read their workspace"
  on workspaces for select
  using (is_workspace_member(id));

create policy "consultants can insert workspaces"
  on workspaces for insert
  with check (auth.uid() = created_by);

create policy "consultants can update their workspace"
  on workspaces for update
  using (is_workspace_consultant(id));

-- ── workspace_members ──
create policy "members can read members of their workspace"
  on workspace_members for select
  using (is_workspace_member(workspace_id));

create policy "consultants can manage members"
  on workspace_members for insert
  with check (is_workspace_consultant(workspace_id));

create policy "consultants can remove members"
  on workspace_members for delete
  using (is_workspace_consultant(workspace_id));

-- ── research_files ──
create policy "members can read research files"
  on research_files for select
  using (is_workspace_member(workspace_id));

create policy "consultants can upload research files"
  on research_files for insert
  with check (is_workspace_consultant(workspace_id));

create policy "consultants can update research files"
  on research_files for update
  using (is_workspace_consultant(workspace_id));

create policy "consultants can delete research files"
  on research_files for delete
  using (is_workspace_consultant(workspace_id));

-- ── personas ──
create policy "members can read personas"
  on personas for select
  using (is_workspace_member(workspace_id));

create policy "consultants can insert personas"
  on personas for insert
  with check (is_workspace_consultant(workspace_id));

create policy "consultants can update personas"
  on personas for update
  using (is_workspace_consultant(workspace_id));

-- ── persona_elements ──
create policy "members can read persona elements"
  on persona_elements for select
  using (
    exists (
      select 1 from personas p
      where p.id = persona_elements.persona_id
        and is_workspace_member(p.workspace_id)
    )
  );

create policy "consultants can insert persona elements"
  on persona_elements for insert
  with check (
    exists (
      select 1 from personas p
      where p.id = persona_elements.persona_id
        and is_workspace_consultant(p.workspace_id)
    )
  );

create policy "consultants can update persona elements"
  on persona_elements for update
  using (
    exists (
      select 1 from personas p
      where p.id = persona_elements.persona_id
        and is_workspace_consultant(p.workspace_id)
    )
  );

-- ── evidence_chunks ──
create policy "members can read evidence chunks"
  on evidence_chunks for select
  using (
    exists (
      select 1 from persona_elements pe
      join personas p on p.id = pe.persona_id
      where pe.id = evidence_chunks.persona_element_id
        and is_workspace_member(p.workspace_id)
    )
  );

create policy "service role can manage evidence chunks"
  on evidence_chunks for all
  using (auth.role() = 'service_role');

-- ── validations ──
create policy "members can read validations"
  on validations for select
  using (is_workspace_member(workspace_id));

create policy "members can insert validations"
  on validations for insert
  with check (is_workspace_member(workspace_id));

-- ── validation_responses ──
create policy "members can read validation responses"
  on validation_responses for select
  using (
    exists (
      select 1 from validations v
      where v.id = validation_responses.validation_id
        and is_workspace_member(v.workspace_id)
    )
  );

create policy "service role can manage validation responses"
  on validation_responses for all
  using (auth.role() = 'service_role');
