-- Kurnool Startup Community: secure, multi-region community platform.
-- Public discovery data stays in public; operationally sensitive data lives in private.

create extension if not exists pgcrypto;
create extension if not exists citext;

create schema if not exists private;
revoke all on schema private from public;

create type public.profile_visibility as enum ('public', 'members', 'private');
create type public.publication_status as enum ('draft', 'pending_review', 'published', 'rejected', 'archived');
create type public.moderation_status as enum ('clear', 'flagged', 'hidden', 'removed');
create type public.organization_member_role as enum ('owner', 'admin', 'member');
create type public.admin_role as enum ('local_admin', 'regional_admin');
create type public.application_status as enum ('pending', 'approved', 'rejected', 'withdrawn');
create type public.registration_status as enum ('registered', 'waitlisted', 'cancelled', 'checked_in');
create type public.notification_kind as enum ('admin_application', 'event', 'moderation', 'system');
create type public.community_post_type as enum ('update', 'ask', 'opportunity', 'event_note');
create type public.group_member_role as enum ('owner', 'organizer', 'member');

create table public.geo_nodes (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.geo_nodes(id) on delete restrict,
  kind text not null check (kind in ('world', 'country', 'state', 'district', 'city', 'area')),
  name text not null,
  slug citext not null unique,
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  timezone text not null default 'UTC',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (parent_id, name)
);

create table public.geo_closure (
  ancestor_id uuid not null references public.geo_nodes(id) on delete cascade,
  descendant_id uuid not null references public.geo_nodes(id) on delete cascade,
  depth integer not null check (depth >= 0),
  primary key (ancestor_id, descendant_id)
);
create index geo_closure_descendant_idx on public.geo_closure(descendant_id, ancestor_id);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle citext unique,
  display_name text,
  avatar_path text,
  bio text check (char_length(bio) <= 500),
  home_geo_id uuid references public.geo_nodes(id) on delete set null,
  participation_roles text[] not null default '{}',
  visibility public.profile_visibility not null default 'public',
  onboarding_completed_at timestamptz,
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'deactivated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (handle is null or handle ~ '^[a-z0-9][a-z0-9-]{2,30}$')
);
create index profiles_home_geo_idx on public.profiles(home_geo_id);
create index profiles_active_idx on public.profiles(account_status) where account_status = 'active';

create table private.profile_private (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  phone text,
  contact_email citext,
  consent_version text,
  consented_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug citext not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,60}$'),
  name text not null check (char_length(name) between 2 and 120),
  pitch text not null check (char_length(pitch) between 10 and 240),
  description text check (char_length(description) <= 5000),
  stage text,
  hq_geo_id uuid references public.geo_nodes(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  publication_status public.publication_status not null default 'draft',
  moderation_status public.moderation_status not null default 'clear',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index organizations_discovery_idx on public.organizations(hq_geo_id, publication_status, moderation_status, published_at desc);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.organization_member_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members(user_id, organization_id);

create table public.organization_media (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  storage_path text not null unique,
  alt_text text check (char_length(alt_text) <= 240),
  kind text not null default 'gallery' check (kind in ('cover', 'gallery', 'logo')),
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now()
);
create unique index one_organization_cover on public.organization_media(organization_id) where kind = 'cover';
create index organization_media_listing_idx on public.organization_media(organization_id, sort_order, created_at);

create table public.community_groups (
  id uuid primary key default gen_random_uuid(),
  slug citext not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,80}$'),
  name text not null check (char_length(name) between 3 and 120),
  summary text not null check (char_length(summary) between 12 and 280),
  description text check (char_length(description) <= 5000),
  geo_id uuid references public.geo_nodes(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  visibility public.profile_visibility not null default 'public',
  membership_policy text not null default 'open' check (membership_policy in ('open', 'approval', 'invite_only')),
  publication_status public.publication_status not null default 'draft',
  moderation_status public.moderation_status not null default 'clear',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index community_groups_discovery_idx on public.community_groups(geo_id, publication_status, moderation_status, published_at desc);

create table public.group_members (
  group_id uuid not null references public.community_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.group_member_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members(user_id, group_id);

create table public.group_media (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.community_groups(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  storage_path text not null unique,
  alt_text text check (char_length(alt_text) <= 240),
  kind text not null default 'gallery' check (kind in ('cover', 'gallery')),
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now()
);
create unique index one_group_cover on public.group_media(group_id) where kind = 'cover';
create index group_media_listing_idx on public.group_media(group_id, sort_order, created_at);

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  group_id uuid references public.community_groups(id) on delete set null,
  geo_id uuid references public.geo_nodes(id) on delete set null,
  type public.community_post_type not null default 'update',
  title text not null check (char_length(title) between 4 and 180),
  body text not null check (char_length(body) between 20 and 5000),
  visibility public.profile_visibility not null default 'public',
  publication_status public.publication_status not null default 'published',
  moderation_status public.moderation_status not null default 'clear',
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index community_posts_feed_idx on public.community_posts(geo_id, published_at desc) where publication_status = 'published' and moderation_status = 'clear';
create index community_posts_author_idx on public.community_posts(author_id, created_at desc);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.post_comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  moderation_status public.moderation_status not null default 'clear',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index post_comments_post_idx on public.post_comments(post_id, created_at asc);

create table public.post_reactions (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'useful' check (kind in ('useful', 'interested', 'celebrate')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug citext not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,90}$'),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  organization_id uuid references public.organizations(id) on delete set null,
  geo_id uuid references public.geo_nodes(id) on delete set null,
  title text not null check (char_length(title) between 4 and 160),
  description text not null check (char_length(description) between 30 and 6000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null,
  venue_type text not null default 'in_person' check (venue_type in ('in_person', 'online', 'hybrid')),
  venue_name text,
  public_location text,
  private_location text,
  capacity integer check (capacity is null or capacity between 2 and 10000),
  waitlist_enabled boolean not null default true,
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  publication_status public.publication_status not null default 'draft',
  moderation_status public.moderation_status not null default 'clear',
  published_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at < ends_at),
  check (registration_opens_at is null or registration_closes_at is null or registration_opens_at < registration_closes_at)
);
create index events_discovery_idx on public.events(geo_id, starts_at) where publication_status = 'published' and moderation_status = 'clear' and cancelled_at is null;
create index events_owner_idx on public.events(owner_id, created_at desc);

create table public.event_hosts (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'host' check (role in ('owner', 'host', 'check_in')),
  primary key (event_id, user_id)
);

create table public.event_media (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  storage_path text not null unique,
  alt_text text check (char_length(alt_text) <= 240),
  kind text not null default 'gallery' check (kind in ('cover', 'gallery')),
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now()
);
create unique index one_event_cover on public.event_media(event_id) where kind = 'cover';
create index event_media_listing_idx on public.event_media(event_id, sort_order, created_at);

create table public.event_registrations (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status public.registration_status not null default 'registered',
  waitlist_position integer,
  registered_at timestamptz not null default now(),
  checked_in_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id),
  unique (event_id, waitlist_position),
  check ((status = 'waitlisted') = (waitlist_position is not null))
);
create index event_registrations_event_status_idx on public.event_registrations(event_id, status);
create index event_registrations_user_idx on public.event_registrations(user_id, registered_at desc);

create table public.platform_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null check (role = 'super_admin'),
  active boolean not null default true,
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.admin_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  requested_geo_id uuid not null references public.geo_nodes(id) on delete restrict,
  requested_role public.admin_role not null default 'local_admin',
  reason text not null check (char_length(reason) between 60 and 3000),
  status public.application_status not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  decision_note text check (char_length(decision_note) <= 1500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index one_pending_admin_application_per_scope on public.admin_applications(applicant_id, requested_geo_id, requested_role) where status = 'pending';
create index admin_applications_review_idx on public.admin_applications(status, created_at asc);

create table public.admin_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  geo_id uuid not null references public.geo_nodes(id) on delete cascade,
  role public.admin_role not null,
  active_from timestamptz not null default now(),
  expires_at timestamptz,
  active boolean not null default true,
  granted_by uuid not null references public.profiles(id) on delete restrict,
  source_application_id uuid unique references public.admin_applications(id) on delete set null,
  created_at timestamptz not null default now(),
  check (expires_at is null or expires_at > active_from)
);
create index admin_grants_permission_idx on public.admin_grants(user_id, geo_id) where active = true;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind public.notification_kind not null,
  title text not null check (char_length(title) <= 160),
  body text check (char_length(body) <= 1500),
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, read_at, created_at desc);

create table private.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  subject_type text not null,
  subject_id uuid,
  metadata jsonb not null default '{}',
  occurred_at timestamptz not null default now()
);

create table private.system_counters (
  id boolean primary key default true check (id),
  active_users bigint not null default 0,
  updated_at timestamptz not null default now()
);
insert into private.system_counters (id) values (true) on conflict do nothing;

create table private.rate_limit_windows (
  action text not null,
  subject_hash text not null,
  window_started_at timestamptz not null default now(),
  hits integer not null default 1 check (hits > 0),
  primary key (action, subject_hash)
);

-- Automatic timestamps are shared by every mutable domain row.
create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = private, public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles for each row execute procedure private.touch_updated_at();
create trigger organizations_touch before update on public.organizations for each row execute procedure private.touch_updated_at();
create trigger community_groups_touch before update on public.community_groups for each row execute procedure private.touch_updated_at();
create trigger community_posts_touch before update on public.community_posts for each row execute procedure private.touch_updated_at();
create trigger post_comments_touch before update on public.post_comments for each row execute procedure private.touch_updated_at();
create trigger events_touch before update on public.events for each row execute procedure private.touch_updated_at();
create trigger registrations_touch before update on public.event_registrations for each row execute procedure private.touch_updated_at();
create trigger admin_applications_touch before update on public.admin_applications for each row execute procedure private.touch_updated_at();

create or replace function private.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = private, public, pg_temp
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''));
  insert into private.profile_private (user_id, contact_email)
  values (new.id, new.email);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure private.create_profile_for_auth_user();

create or replace function private.sync_active_user_counter()
returns trigger
language plpgsql
security definer
set search_path = private, public, pg_temp
as $$
begin
  update private.system_counters
  set active_users = (select count(*) from public.profiles where account_status = 'active'), updated_at = now()
  where id = true;
  return null;
end;
$$;
create trigger profiles_count_after_change after insert or update or delete on public.profiles for each statement execute procedure private.sync_active_user_counter();

-- Authorization helpers: live database checks ensure revocations work immediately.
create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = private, public, auth, pg_temp
as $$
  select exists (
    select 1 from public.platform_roles
    where user_id = auth.uid() and role = 'super_admin' and active
  );
$$;

create or replace function private.can_manage_geo(target_geo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = private, public, auth, pg_temp
as $$
  select private.is_super_admin() or exists (
    select 1
    from public.admin_grants grant
    join public.geo_closure closure on closure.ancestor_id = grant.geo_id
    where grant.user_id = auth.uid()
      and grant.active
      and grant.active_from <= now()
      and (grant.expires_at is null or grant.expires_at > now())
      and closure.descendant_id = target_geo_id
  );
$$;

create or replace function private.can_manage_organization(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = private, public, auth, pg_temp
as $$
  select private.is_super_admin() or exists (
    select 1 from public.organization_members
    where organization_id = target_organization_id
      and user_id = auth.uid()
      and role in ('owner', 'admin')
  );
$$;

create or replace function private.can_manage_group(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = private, public, auth, pg_temp
as $$
  select private.is_super_admin() or exists (
    select 1 from public.group_members
    where group_id = target_group_id
      and user_id = auth.uid()
      and role in ('owner', 'organizer')
  );
$$;

create or replace function private.has_completed_onboarding()
returns boolean
language sql
stable
security definer
set search_path = private, public, auth, pg_temp
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and onboarding_completed_at is not null and account_status = 'active');
$$;

-- Do not let client code mutate privileged fields; use narrow RPCs instead.
create or replace function public.complete_onboarding(p_display_name text, p_handle text, p_home_geo_slug text, p_roles text[])
returns public.profiles
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare updated_profile public.profiles;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.profiles
  set display_name = left(trim(p_display_name), 120),
      handle = lower(trim(p_handle)),
      home_geo_id = (select id from public.geo_nodes where slug = p_home_geo_slug and active),
      participation_roles = p_roles,
      onboarding_completed_at = now()
  where id = auth.uid()
  returning * into updated_profile;
  if updated_profile.id is null then raise exception 'Profile not found'; end if;
  return updated_profile;
end;
$$;

create or replace function public.create_event_draft(
  p_title text, p_description text, p_starts_at timestamptz, p_ends_at timestamptz,
  p_timezone text, p_venue_name text, p_location text, p_capacity integer
)
returns uuid
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare event_id uuid; generated_slug citext; local_geo uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.has_completed_onboarding() then raise exception 'Complete your profile before hosting an event'; end if;
  if p_starts_at >= p_ends_at then raise exception 'Event end must be after start'; end if;
  if char_length(trim(p_title)) < 4 or char_length(trim(p_description)) < 30 then raise exception 'Event details need more context'; end if;
  generated_slug := lower(regexp_replace(trim(p_title), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);
  select home_geo_id into local_geo from public.profiles where id = auth.uid();
  insert into public.events (slug, owner_id, geo_id, title, description, starts_at, ends_at, timezone, venue_name, public_location, capacity)
  values (generated_slug, auth.uid(), local_geo, trim(p_title), trim(p_description), p_starts_at, p_ends_at, p_timezone, trim(p_venue_name), trim(p_location), p_capacity)
  returning id into event_id;
  insert into public.event_hosts(event_id, user_id, role) values (event_id, auth.uid(), 'owner');
  insert into private.audit_events(actor_id, action, subject_type, subject_id) values (auth.uid(), 'event_draft_created', 'event', event_id);
  return event_id;
end;
$$;

create or replace function public.create_organization_draft(
  p_name text, p_pitch text, p_description text, p_stage text, p_hq_geo_slug text
)
returns uuid
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare organization_id uuid; generated_slug citext; target_geo uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.has_completed_onboarding() then raise exception 'Complete your profile before adding a startup'; end if;
  if char_length(trim(p_name)) < 2 or char_length(trim(p_pitch)) < 10 then raise exception 'Add a name and a clear one-line pitch'; end if;
  if p_description is not null and char_length(trim(p_description)) > 5000 then raise exception 'Description is too long'; end if;
  select id into target_geo from public.geo_nodes where slug = nullif(lower(trim(p_hq_geo_slug)), '') and active;
  generated_slug := lower(regexp_replace(trim(p_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);
  insert into public.organizations (slug, name, pitch, description, stage, hq_geo_id, created_by)
  values (generated_slug, trim(p_name), trim(p_pitch), nullif(trim(p_description), ''), nullif(trim(p_stage), ''), target_geo, auth.uid())
  returning id into organization_id;
  insert into public.organization_members (organization_id, user_id, role)
  values (organization_id, auth.uid(), 'owner');
  insert into private.audit_events(actor_id, action, subject_type, subject_id)
  values (auth.uid(), 'organization_draft_created', 'organization', organization_id);
  return organization_id;
end;
$$;

create or replace function public.create_group_draft(
  p_name text, p_summary text, p_description text, p_geo_slug text, p_membership_policy text default 'open'
)
returns uuid
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare group_id uuid; generated_slug citext; target_geo uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.has_completed_onboarding() then raise exception 'Complete your profile before creating a group'; end if;
  if char_length(trim(p_name)) < 3 or char_length(trim(p_summary)) < 12 then raise exception 'Add a name and a clear summary'; end if;
  if p_membership_policy not in ('open', 'approval', 'invite_only') then raise exception 'Invalid membership policy'; end if;
  select id into target_geo from public.geo_nodes where slug = nullif(lower(trim(p_geo_slug)), '') and active;
  generated_slug := lower(regexp_replace(trim(p_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);
  insert into public.community_groups (slug, name, summary, description, geo_id, owner_id, membership_policy)
  values (generated_slug, trim(p_name), trim(p_summary), nullif(trim(p_description), ''), target_geo, auth.uid(), p_membership_policy)
  returning id into group_id;
  insert into public.group_members (group_id, user_id, role) values (group_id, auth.uid(), 'owner');
  insert into private.audit_events(actor_id, action, subject_type, subject_id) values (auth.uid(), 'group_draft_created', 'community_group', group_id);
  return group_id;
end;
$$;

create or replace function public.attach_event_media(p_event_id uuid, p_storage_path text, p_alt_text text default null, p_kind text default 'gallery', p_sort_order integer default 0)
returns uuid
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare media_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.event_hosts where event_id = p_event_id and user_id = auth.uid()) and not private.is_super_admin() then raise exception 'You cannot add media to this event'; end if;
  if p_kind not in ('cover', 'gallery') or p_sort_order < 0 or p_storage_path !~ ('^' || auth.uid()::text || '/') then raise exception 'Invalid media attachment'; end if;
  if p_kind = 'cover' then delete from public.event_media where event_id = p_event_id and kind = 'cover'; end if;
  insert into public.event_media(event_id, uploaded_by, storage_path, alt_text, kind, sort_order)
  values (p_event_id, auth.uid(), p_storage_path, nullif(trim(p_alt_text), ''), p_kind, p_sort_order)
  returning id into media_id;
  return media_id;
end;
$$;

create or replace function public.attach_organization_media(p_organization_id uuid, p_storage_path text, p_alt_text text default null, p_kind text default 'gallery', p_sort_order integer default 0)
returns uuid
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare media_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.can_manage_organization(p_organization_id) then raise exception 'You cannot add media to this startup'; end if;
  if p_kind not in ('cover', 'gallery', 'logo') or p_sort_order < 0 or p_storage_path !~ ('^' || auth.uid()::text || '/') then raise exception 'Invalid media attachment'; end if;
  if p_kind = 'cover' then delete from public.organization_media where organization_id = p_organization_id and kind = 'cover'; end if;
  insert into public.organization_media(organization_id, uploaded_by, storage_path, alt_text, kind, sort_order)
  values (p_organization_id, auth.uid(), p_storage_path, nullif(trim(p_alt_text), ''), p_kind, p_sort_order)
  returning id into media_id;
  return media_id;
end;
$$;

create or replace function public.attach_group_media(p_group_id uuid, p_storage_path text, p_alt_text text default null, p_kind text default 'gallery', p_sort_order integer default 0)
returns uuid
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare media_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.can_manage_group(p_group_id) then raise exception 'You cannot add media to this group'; end if;
  if p_kind not in ('cover', 'gallery') or p_sort_order < 0 or p_storage_path !~ ('^' || auth.uid()::text || '/') then raise exception 'Invalid media attachment'; end if;
  if p_kind = 'cover' then delete from public.group_media where group_id = p_group_id and kind = 'cover'; end if;
  insert into public.group_media(group_id, uploaded_by, storage_path, alt_text, kind, sort_order)
  values (p_group_id, auth.uid(), p_storage_path, nullif(trim(p_alt_text), ''), p_kind, p_sort_order)
  returning id into media_id;
  return media_id;
end;
$$;

create or replace function public.set_profile_avatar(p_storage_path text)
returns void
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
begin
  if auth.uid() is null or p_storage_path !~ ('^' || auth.uid()::text || '/') then raise exception 'Invalid avatar attachment'; end if;
  update public.profiles set avatar_path = p_storage_path where id = auth.uid();
end;
$$;

create or replace function public.create_community_post(
  p_type public.community_post_type, p_title text, p_body text, p_organization_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare post_id uuid; local_geo uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.has_completed_onboarding() then raise exception 'Complete your profile before posting'; end if;
  if char_length(trim(p_title)) < 4 or char_length(trim(p_body)) < 20 then raise exception 'Give your update enough useful context'; end if;
  if p_organization_id is not null and not private.can_manage_organization(p_organization_id) then raise exception 'You cannot post for this startup'; end if;
  select home_geo_id into local_geo from public.profiles where id = auth.uid();
  insert into public.community_posts (author_id, organization_id, geo_id, type, title, body)
  values (auth.uid(), p_organization_id, local_geo, p_type, trim(p_title), trim(p_body))
  returning id into post_id;
  insert into private.audit_events(actor_id, action, subject_type, subject_id)
  values (auth.uid(), 'community_post_created', 'community_post', post_id);
  return post_id;
end;
$$;

create or replace function public.add_post_comment(p_post_id uuid, p_body text, p_parent_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare comment_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.has_completed_onboarding() then raise exception 'Complete your profile before joining a conversation'; end if;
  if char_length(trim(p_body)) < 1 then raise exception 'A comment cannot be empty'; end if;
  if not exists (select 1 from public.community_posts where id = p_post_id and publication_status = 'published' and moderation_status = 'clear') then raise exception 'This post is not available'; end if;
  if p_parent_id is not null and not exists (select 1 from public.post_comments where id = p_parent_id and post_id = p_post_id) then raise exception 'That reply target is not available'; end if;
  insert into public.post_comments (post_id, author_id, parent_id, body)
  values (p_post_id, auth.uid(), p_parent_id, trim(p_body))
  returning id into comment_id;
  return comment_id;
end;
$$;

create or replace function public.set_post_reaction(p_post_id uuid, p_kind text default 'useful')
returns void
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_kind not in ('useful', 'interested', 'celebrate') then raise exception 'Unsupported reaction'; end if;
  if not exists (select 1 from public.community_posts where id = p_post_id and publication_status = 'published' and moderation_status = 'clear') then raise exception 'This post is not available'; end if;
  insert into public.post_reactions (post_id, user_id, kind) values (p_post_id, auth.uid(), p_kind)
  on conflict (post_id, user_id) do update set kind = excluded.kind;
end;
$$;

create or replace function public.apply_for_local_admin(p_geo_slug text, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare application_id uuid; target_geo uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.has_completed_onboarding() then raise exception 'Complete your profile before applying'; end if;
  select id into target_geo from public.geo_nodes where slug = lower(trim(p_geo_slug)) and active;
  if target_geo is null then raise exception 'We could not find that active place'; end if;
  insert into public.admin_applications(applicant_id, requested_geo_id, reason)
  values(auth.uid(), target_geo, trim(p_reason))
  returning id into application_id;
  insert into private.audit_events(actor_id, action, subject_type, subject_id) values (auth.uid(), 'admin_application_created', 'admin_application', application_id);
  insert into public.notifications(user_id, kind, title, body, href)
  select user_id, 'admin_application', 'New local admin application', 'A community member has applied to steward a local area.', '/admin'
  from public.platform_roles where role = 'super_admin' and active;
  return application_id;
exception when unique_violation then
  raise exception 'You already have a pending application for this area';
end;
$$;

create or replace function public.review_admin_application(p_application_id uuid, p_approve boolean, p_note text default null, p_expires_at timestamptz default null)
returns void
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare application public.admin_applications;
begin
  if not private.is_super_admin() then raise exception 'Super-admin access required'; end if;
  select * into application from public.admin_applications where id = p_application_id for update;
  if application.id is null or application.status <> 'pending' then raise exception 'This application can no longer be reviewed'; end if;
  if application.applicant_id = auth.uid() then raise exception 'You cannot review your own application'; end if;
  update public.admin_applications
  set status = case when p_approve then 'approved' else 'rejected' end, reviewed_by = auth.uid(), reviewed_at = now(), decision_note = left(trim(coalesce(p_note, '')), 1500)
  where id = application.id;
  if p_approve then
    insert into public.admin_grants(user_id, geo_id, role, granted_by, source_application_id, expires_at)
    values (application.applicant_id, application.requested_geo_id, application.requested_role, auth.uid(), application.id, p_expires_at);
  end if;
  insert into public.notifications(user_id, kind, title, body, href)
  values (application.applicant_id, 'admin_application', case when p_approve then 'Your local admin role is approved' else 'Your local admin application was not approved' end, coalesce(p_note, ''), '/dashboard');
  insert into private.audit_events(actor_id, action, subject_type, subject_id, metadata)
  values (auth.uid(), case when p_approve then 'admin_application_approved' else 'admin_application_rejected' end, 'admin_application', application.id, jsonb_build_object('note', p_note));
end;
$$;

create or replace function public.register_for_event(p_event_id uuid)
returns public.registration_status
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare target_event public.events; existing public.event_registrations; filled integer; next_waitlist integer; result public.registration_status;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.has_completed_onboarding() then raise exception 'Complete your profile before reserving a seat'; end if;
  select * into target_event from public.events where id = p_event_id for update;
  if target_event.id is null or target_event.publication_status <> 'published' or target_event.moderation_status <> 'clear' or target_event.cancelled_at is not null then raise exception 'This event is not available'; end if;
  if now() >= target_event.starts_at or (target_event.registration_closes_at is not null and now() > target_event.registration_closes_at) then raise exception 'Registration is closed'; end if;
  select * into existing from public.event_registrations where event_id = p_event_id and user_id = auth.uid() for update;
  if existing.event_id is not null and existing.status in ('registered', 'waitlisted', 'checked_in') then return existing.status; end if;
  select count(*) into filled from public.event_registrations where event_id = p_event_id and status in ('registered', 'checked_in');
  if target_event.capacity is null or filled < target_event.capacity then
    result := 'registered';
    insert into public.event_registrations(event_id, user_id, status) values(p_event_id, auth.uid(), result)
    on conflict(event_id, user_id) do update set status = excluded.status, waitlist_position = null, updated_at = now();
  elsif target_event.waitlist_enabled then
    select coalesce(max(waitlist_position), 0) + 1 into next_waitlist from public.event_registrations where event_id = p_event_id and status = 'waitlisted';
    result := 'waitlisted';
    insert into public.event_registrations(event_id, user_id, status, waitlist_position) values(p_event_id, auth.uid(), result, next_waitlist)
    on conflict(event_id, user_id) do update set status = excluded.status, waitlist_position = excluded.waitlist_position, updated_at = now();
  else
    raise exception 'This event is full';
  end if;
  return result;
end;
$$;

create or replace function public.consume_rate_limit(p_action text, p_subject_hash text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare current_window private.rate_limit_windows;
begin
  if p_action not in ('sign_in', 'sign_up', 'event_draft', 'startup_draft', 'group_draft', 'community_post', 'admin_application') then raise exception 'Unsupported rate-limit action'; end if;
  if char_length(p_subject_hash) < 24 or p_limit not between 1 and 100 or p_window_seconds not between 10 and 86400 then raise exception 'Invalid rate-limit request'; end if;
  loop
    select * into current_window from private.rate_limit_windows where action = p_action and subject_hash = p_subject_hash for update;
    if not found then
      begin
        insert into private.rate_limit_windows(action, subject_hash) values (p_action, p_subject_hash);
        return true;
      exception when unique_violation then
        -- A concurrent request created the row. Lock and evaluate it on the next loop.
      end;
    elsif current_window.window_started_at <= now() - make_interval(secs => p_window_seconds) then
      update private.rate_limit_windows set window_started_at = now(), hits = 1 where action = p_action and subject_hash = p_subject_hash;
      return true;
    elsif current_window.hits >= p_limit then
      return false;
    else
      update private.rate_limit_windows set hits = hits + 1 where action = p_action and subject_hash = p_subject_hash;
      return true;
    end if;
  end loop;
end;
$$;

create or replace function public.get_super_admin_metrics()
returns table(active_users bigint, pending_admin_applications bigint, upcoming_events bigint, flagged_events bigint)
language sql
stable
security definer
set search_path = public, private, auth, pg_temp
as $$
  select
    (select active_users from private.system_counters where id = true),
    (select count(*) from public.admin_applications where status = 'pending'),
    (select count(*) from public.events where starts_at > now() and publication_status = 'published' and cancelled_at is null),
    (select count(*) from public.events where moderation_status = 'flagged');
$$;

-- Access grants are separate from RLS. Do not grant private operational tables.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon;
revoke all on all functions in schema private from public, anon;
grant select on public.geo_nodes, public.geo_closure to anon, authenticated;
grant select on public.profiles, public.organizations, public.organization_members, public.organization_media, public.community_groups, public.group_members, public.group_media, public.events, public.event_hosts, public.event_media to anon, authenticated;
grant select, update on public.notifications to authenticated;
grant execute on function public.complete_onboarding(text, text, text, text[]) to authenticated;
grant execute on function public.create_event_draft(text, text, timestamptz, timestamptz, text, text, text, integer) to authenticated;
grant execute on function public.create_organization_draft(text, text, text, text, text) to authenticated;
grant execute on function public.create_group_draft(text, text, text, text, text) to authenticated;
grant execute on function public.attach_event_media(uuid, text, text, text, integer) to authenticated;
grant execute on function public.attach_organization_media(uuid, text, text, text, integer) to authenticated;
grant execute on function public.attach_group_media(uuid, text, text, text, integer) to authenticated;
grant execute on function public.set_profile_avatar(text) to authenticated;
grant execute on function public.create_community_post(public.community_post_type, text, text, uuid) to authenticated;
grant execute on function public.add_post_comment(uuid, text, uuid) to authenticated;
grant execute on function public.set_post_reaction(uuid, text) to authenticated;
grant execute on function public.apply_for_local_admin(text, text) to authenticated;
grant execute on function public.review_admin_application(uuid, boolean, text, timestamptz) to authenticated;
grant execute on function public.register_for_event(uuid) to authenticated;
grant execute on function public.consume_rate_limit(text, text, integer, integer) to anon, authenticated;
grant execute on function public.get_super_admin_metrics() to authenticated;
revoke all on function private.is_super_admin(), private.can_manage_geo(uuid), private.can_manage_organization(uuid), private.can_manage_group(uuid), private.has_completed_onboarding() from public;
grant execute on function private.is_super_admin(), private.can_manage_geo(uuid), private.can_manage_organization(uuid), private.can_manage_group(uuid), private.has_completed_onboarding() to anon, authenticated;

alter table public.geo_nodes enable row level security;
alter table public.geo_closure enable row level security;
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_media enable row level security;
alter table public.community_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_media enable row level security;
alter table public.community_posts enable row level security;
alter table public.post_comments enable row level security;
alter table public.post_reactions enable row level security;
alter table public.events enable row level security;
alter table public.event_hosts enable row level security;
alter table public.event_media enable row level security;
alter table public.event_registrations enable row level security;
alter table public.platform_roles enable row level security;
alter table public.admin_applications enable row level security;
alter table public.admin_grants enable row level security;
alter table public.notifications enable row level security;
alter table private.profile_private enable row level security;
alter table private.audit_events enable row level security;
alter table private.system_counters enable row level security;

create policy "active geography is readable" on public.geo_nodes for select using (active);
create policy "geography hierarchy is readable" on public.geo_closure for select using (true);
create policy "public profiles are discoverable" on public.profiles for select using (visibility = 'public' and account_status = 'active' or id = (select auth.uid()) or private.is_super_admin());
create policy "published organizations are readable" on public.organizations for select using ((publication_status = 'published' and moderation_status = 'clear') or private.can_manage_organization(id) or private.is_super_admin());
create policy "organization members can view published teams" on public.organization_members for select using (user_id = (select auth.uid()) or private.can_manage_organization(organization_id) or exists (select 1 from public.organizations organization join public.profiles profile on profile.id = organization_members.user_id where organization.id = organization_members.organization_id and organization.publication_status = 'published' and organization.moderation_status = 'clear' and profile.visibility = 'public' and profile.account_status = 'active'));
create policy "organization media is readable with its startup" on public.organization_media for select using (private.can_manage_organization(organization_id) or exists (select 1 from public.organizations organization where organization.id = organization_media.organization_id and organization.publication_status = 'published' and organization.moderation_status = 'clear'));
create policy "published groups are readable" on public.community_groups for select using ((visibility = 'public' and publication_status = 'published' and moderation_status = 'clear') or private.can_manage_group(id) or private.is_super_admin());
create policy "group members are readable with public groups" on public.group_members for select using (user_id = (select auth.uid()) or private.can_manage_group(group_id) or exists (select 1 from public.community_groups community_group join public.profiles profile on profile.id = group_members.user_id where community_group.id = group_members.group_id and community_group.visibility = 'public' and community_group.publication_status = 'published' and community_group.moderation_status = 'clear' and profile.visibility = 'public' and profile.account_status = 'active'));
create policy "group media is readable with its group" on public.group_media for select using (private.can_manage_group(group_id) or exists (select 1 from public.community_groups community_group where community_group.id = group_media.group_id and community_group.visibility = 'public' and community_group.publication_status = 'published' and community_group.moderation_status = 'clear'));
create policy "published posts are readable" on public.community_posts for select using ((visibility = 'public' and publication_status = 'published' and moderation_status = 'clear') or author_id = (select auth.uid()) or private.is_super_admin());
create policy "visible post comments are readable" on public.post_comments for select using ((deleted_at is null and moderation_status = 'clear' and exists (select 1 from public.community_posts post where post.id = post_comments.post_id and ((post.visibility = 'public' and post.publication_status = 'published' and post.moderation_status = 'clear') or post.author_id = (select auth.uid()) or private.is_super_admin()))) or author_id = (select auth.uid()) or private.is_super_admin());
create policy "post reactions are readable when their post is readable" on public.post_reactions for select using (exists (select 1 from public.community_posts post where post.id = post_reactions.post_id and ((post.visibility = 'public' and post.publication_status = 'published' and post.moderation_status = 'clear') or post.author_id = (select auth.uid()) or private.is_super_admin())));
create policy "published events are readable" on public.events for select using ((publication_status = 'published' and moderation_status = 'clear' and cancelled_at is null) or owner_id = (select auth.uid()) or private.can_manage_geo(geo_id));
create policy "event hosts are readable with published events" on public.event_hosts for select using (user_id = (select auth.uid()) or exists (select 1 from public.events event join public.profiles profile on profile.id = event_hosts.user_id where event.id = event_hosts.event_id and event.publication_status = 'published' and event.moderation_status = 'clear' and event.cancelled_at is null and profile.visibility = 'public' and profile.account_status = 'active') or private.is_super_admin());
create policy "event media is readable with its event" on public.event_media for select using (exists (select 1 from public.events event where event.id = event_media.event_id and ((event.publication_status = 'published' and event.moderation_status = 'clear' and event.cancelled_at is null) or event.owner_id = (select auth.uid()) or private.is_super_admin())));
create policy "event hosts see event attendees" on public.event_registrations for select to authenticated using (user_id = (select auth.uid()) or exists (select 1 from public.event_hosts where event_id = event_registrations.event_id and user_id = (select auth.uid())) or private.is_super_admin());
create policy "members see only their notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "members mark their own notifications" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "members see their applications" on public.admin_applications for select to authenticated using (applicant_id = (select auth.uid()) or private.is_super_admin());
create policy "scoped grants are private to holder or super admin" on public.admin_grants for select to authenticated using (user_id = (select auth.uid()) or private.is_super_admin());
create policy "super admins see platform roles" on public.platform_roles for select to authenticated using (private.is_super_admin());

-- Public media must be approved before appearing in profiles/startups/events. Private evidence stays private.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('public-media', 'public-media', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']), ('admin-evidence', 'admin-evidence', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy "public media is readable" on storage.objects for select using (bucket_id = 'public-media');
create policy "members add own public media" on storage.objects for insert to authenticated with check (bucket_id = 'public-media' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "members update own public media" on storage.objects for update to authenticated using (bucket_id = 'public-media' and owner_id = (select auth.uid())) with check (bucket_id = 'public-media' and owner_id = (select auth.uid()));
create policy "members delete own public media" on storage.objects for delete to authenticated using (bucket_id = 'public-media' and owner_id = (select auth.uid()));
create policy "members use their private evidence" on storage.objects for select to authenticated using (bucket_id = 'admin-evidence' and owner_id = (select auth.uid()));
create policy "members add their private evidence" on storage.objects for insert to authenticated with check (bucket_id = 'admin-evidence' and (storage.foldername(name))[1] = (select auth.uid()::text));

-- Seed the minimal geographic hierarchy. It can safely be expanded globally later.
insert into public.geo_nodes (id, parent_id, kind, name, slug, timezone) values
  ('00000000-0000-0000-0000-000000000001', null, 'world', 'World', 'world', 'UTC'),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'country', 'India', 'india', 'Asia/Kolkata'),
  ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002', 'state', 'Andhra Pradesh', 'andhra-pradesh', 'Asia/Kolkata'),
  ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003', 'district', 'Kurnool District', 'kurnool-district', 'Asia/Kolkata'),
  ('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000004', 'city', 'Kurnool', 'kurnool', 'Asia/Kolkata')
on conflict (id) do nothing;

insert into public.geo_closure (ancestor_id, descendant_id, depth)
select ancestor.id, descendant.id,
  case ancestor.id when descendant.id then 0
    when '00000000-0000-0000-0000-000000000001' then case descendant.id when '00000000-0000-0000-0000-000000000005' then 4 when '00000000-0000-0000-0000-000000000004' then 3 when '00000000-0000-0000-0000-000000000003' then 2 else 1 end
    when '00000000-0000-0000-0000-000000000002' then case descendant.id when '00000000-0000-0000-0000-000000000005' then 3 when '00000000-0000-0000-0000-000000000004' then 2 else 1 end
    when '00000000-0000-0000-0000-000000000003' then case descendant.id when '00000000-0000-0000-0000-000000000005' then 2 else 1 end
    when '00000000-0000-0000-0000-000000000004' then 1 end
from public.geo_nodes ancestor cross join public.geo_nodes descendant
where ancestor.id in ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000005')
  and descendant.id in ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000005')
  and (
    (ancestor.id = '00000000-0000-0000-0000-000000000001') or
    (ancestor.id = '00000000-0000-0000-0000-000000000002' and descendant.id in ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000005')) or
    (ancestor.id = '00000000-0000-0000-0000-000000000003' and descendant.id in ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000005')) or
    (ancestor.id = '00000000-0000-0000-0000-000000000004' and descendant.id in ('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000005')) or
    (ancestor.id = '00000000-0000-0000-0000-000000000005' and descendant.id = '00000000-0000-0000-0000-000000000005')
  )
on conflict do nothing;
