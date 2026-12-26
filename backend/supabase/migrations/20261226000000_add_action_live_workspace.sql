-- Action's private live workspace document. An optimistic revision check on
-- updates protects edits made from more than one installation.
create table if not exists public.action_live_workspace (
    workspace_id text primary key,
    revision bigint not null check (revision >= 0),
    payload text not null,
    write_id uuid not null
);

alter table public.action_live_workspace enable row level security;
revoke all on table public.action_live_workspace from public, anon, authenticated;
grant select, insert, update on table public.action_live_workspace to service_role;
