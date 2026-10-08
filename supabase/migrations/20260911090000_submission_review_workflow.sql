-- Content submissions: notify stewards, publish/reject with live DB authorization.
-- This migration follows the initial platform schema and is safe for an existing project.

create or replace function private.notify_content_submission()
returns trigger
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare
  subject_owner uuid;
  subject_title text;
  subject_label text := tg_argv[0];
begin
  if new.publication_status <> 'pending_review' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.publication_status = new.publication_status then
    return new;
  end if;

  subject_owner := coalesce(
    nullif(to_jsonb(new) ->> 'owner_id', '')::uuid,
    nullif(to_jsonb(new) ->> 'created_by', '')::uuid
  );
  subject_title := coalesce(to_jsonb(new) ->> 'title', to_jsonb(new) ->> 'name', 'Untitled submission');

  insert into public.notifications(user_id, kind, title, body, href)
  select user_id, 'moderation', 'New ' || subject_label || ' awaiting review', subject_title, '/admin#content-review'
  from public.platform_roles
  where role = 'super_admin' and active;

  insert into private.audit_events(actor_id, action, subject_type, subject_id, metadata)
  values (subject_owner, subject_label || '_submitted_for_review', subject_label, new.id, jsonb_build_object('title', subject_title));
  return new;
end;
$$;

drop trigger if exists events_submission_notification on public.events;
create trigger events_submission_notification
after insert or update of publication_status on public.events
for each row execute procedure private.notify_content_submission('event');

drop trigger if exists organizations_submission_notification on public.organizations;
create trigger organizations_submission_notification
after insert or update of publication_status on public.organizations
for each row execute procedure private.notify_content_submission('startup');

drop trigger if exists groups_submission_notification on public.community_groups;
create trigger groups_submission_notification
after insert or update of publication_status on public.community_groups
for each row execute procedure private.notify_content_submission('group');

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
  insert into public.events (slug, owner_id, geo_id, title, description, starts_at, ends_at, timezone, venue_name, public_location, capacity, publication_status)
  values (generated_slug, auth.uid(), local_geo, trim(p_title), trim(p_description), p_starts_at, p_ends_at, p_timezone, trim(p_venue_name), trim(p_location), p_capacity, 'draft')
  returning id into event_id;
  insert into public.event_hosts(event_id, user_id, role) values (event_id, auth.uid(), 'owner');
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
  insert into public.organizations (slug, name, pitch, description, stage, hq_geo_id, created_by, publication_status)
  values (generated_slug, trim(p_name), trim(p_pitch), nullif(trim(p_description), ''), nullif(trim(p_stage), ''), target_geo, auth.uid(), 'draft')
  returning id into organization_id;
  insert into public.organization_members (organization_id, user_id, role)
  values (organization_id, auth.uid(), 'owner');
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
  if char_length(trim(p_name)) < 3 or char_length(trim(p_summary)) < 12 then raise exception 'Give the group a clear name and invitation'; end if;
  if p_membership_policy not in ('open', 'approval', 'invite_only') then raise exception 'Unsupported membership policy'; end if;
  select id into target_geo from public.geo_nodes where slug = nullif(lower(trim(p_geo_slug)), '') and active;
  generated_slug := lower(regexp_replace(trim(p_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);
  insert into public.community_groups (slug, name, summary, description, geo_id, owner_id, membership_policy, publication_status)
  values (generated_slug, trim(p_name), trim(p_summary), nullif(trim(p_description), ''), target_geo, auth.uid(), p_membership_policy, 'draft')
  returning id into group_id;
  insert into public.group_members (group_id, user_id, role) values (group_id, auth.uid(), 'owner');
  return group_id;
end;
$$;

create or replace function public.submit_event_for_review(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.events
  set publication_status = 'pending_review', updated_at = now()
  where id = p_event_id and owner_id = auth.uid() and publication_status in ('draft', 'rejected');
  if not found then raise exception 'This event cannot be submitted for review'; end if;
end;
$$;

create or replace function public.submit_organization_for_review(p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.organizations
  set publication_status = 'pending_review', updated_at = now()
  where id = p_organization_id and created_by = auth.uid() and publication_status in ('draft', 'rejected');
  if not found then raise exception 'This startup cannot be submitted for review'; end if;
end;
$$;

create or replace function public.submit_group_for_review(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.community_groups
  set publication_status = 'pending_review', updated_at = now()
  where id = p_group_id and owner_id = auth.uid() and publication_status in ('draft', 'rejected');
  if not found then raise exception 'This group cannot be submitted for review'; end if;
end;
$$;

create or replace function public.review_event_submission(p_event_id uuid, p_decision text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare subject public.events;
begin
  select * into subject from public.events where id = p_event_id for update;
  if subject.id is null then raise exception 'Event not found'; end if;
  if not (private.is_super_admin() or private.can_manage_geo(subject.geo_id)) then raise exception 'A super-admin or scoped local admin role is required'; end if;
  if subject.owner_id = auth.uid() then raise exception 'You cannot review your own event'; end if;
  if p_decision not in ('publish', 'reject') then raise exception 'Unsupported review decision'; end if;
  if subject.publication_status <> 'pending_review' then raise exception 'This event is not awaiting review'; end if;

  update public.events
  set publication_status = case when p_decision = 'publish' then 'published'::public.publication_status else 'rejected'::public.publication_status end,
      moderation_status = 'clear',
      published_at = case when p_decision = 'publish' then coalesce(published_at, now()) else null end,
      updated_at = now()
  where id = subject.id;
  insert into public.notifications(user_id, kind, title, body, href)
  values (subject.owner_id, 'moderation', case when p_decision = 'publish' then 'Your event is live' else 'Your event needs another pass' end, coalesce(nullif(trim(p_note), ''), case when p_decision = 'publish' then 'Your event is now visible to the community.' else 'Review the feedback and create a new submission when it is ready.' end), '/dashboard');
  insert into private.audit_events(actor_id, action, subject_type, subject_id, metadata)
  values (auth.uid(), 'event_' || p_decision || 'ed', 'event', subject.id, jsonb_build_object('note', p_note));
end;
$$;

create or replace function public.review_organization_submission(p_organization_id uuid, p_decision text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare subject public.organizations;
begin
  select * into subject from public.organizations where id = p_organization_id for update;
  if subject.id is null then raise exception 'Startup not found'; end if;
  if not (private.is_super_admin() or private.can_manage_geo(subject.hq_geo_id)) then raise exception 'A super-admin or scoped local admin role is required'; end if;
  if subject.created_by = auth.uid() then raise exception 'You cannot review your own startup'; end if;
  if p_decision not in ('publish', 'reject') then raise exception 'Unsupported review decision'; end if;
  if subject.publication_status <> 'pending_review' then raise exception 'This startup is not awaiting review'; end if;

  update public.organizations
  set publication_status = case when p_decision = 'publish' then 'published'::public.publication_status else 'rejected'::public.publication_status end,
      moderation_status = 'clear',
      published_at = case when p_decision = 'publish' then coalesce(published_at, now()) else null end,
      updated_at = now()
  where id = subject.id;
  insert into public.notifications(user_id, kind, title, body, href)
  values (subject.created_by, 'moderation', case when p_decision = 'publish' then 'Your startup is live' else 'Your startup needs another pass' end, coalesce(nullif(trim(p_note), ''), case when p_decision = 'publish' then 'Your startup profile is now visible to the community.' else 'Review the feedback and create a new submission when it is ready.' end), '/dashboard');
  insert into private.audit_events(actor_id, action, subject_type, subject_id, metadata)
  values (auth.uid(), 'organization_' || p_decision || 'ed', 'organization', subject.id, jsonb_build_object('note', p_note));
end;
$$;

create or replace function public.review_group_submission(p_group_id uuid, p_decision text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare subject public.community_groups;
begin
  select * into subject from public.community_groups where id = p_group_id for update;
  if subject.id is null then raise exception 'Group not found'; end if;
  if not (private.is_super_admin() or private.can_manage_geo(subject.geo_id)) then raise exception 'A super-admin or scoped local admin role is required'; end if;
  if subject.owner_id = auth.uid() then raise exception 'You cannot review your own group'; end if;
  if p_decision not in ('publish', 'reject') then raise exception 'Unsupported review decision'; end if;
  if subject.publication_status <> 'pending_review' then raise exception 'This group is not awaiting review'; end if;

  update public.community_groups
  set publication_status = case when p_decision = 'publish' then 'published'::public.publication_status else 'rejected'::public.publication_status end,
      moderation_status = 'clear',
      published_at = case when p_decision = 'publish' then coalesce(published_at, now()) else null end,
      updated_at = now()
  where id = subject.id;
  insert into public.notifications(user_id, kind, title, body, href)
  values (subject.owner_id, 'moderation', case when p_decision = 'publish' then 'Your group is live' else 'Your group needs another pass' end, coalesce(nullif(trim(p_note), ''), case when p_decision = 'publish' then 'Your group is now visible to the community.' else 'Review the feedback and create a new submission when it is ready.' end), '/dashboard');
  insert into private.audit_events(actor_id, action, subject_type, subject_id, metadata)
  values (auth.uid(), 'group_' || p_decision || 'ed', 'group', subject.id, jsonb_build_object('note', p_note));
end;
$$;

create or replace function public.get_pending_content_review_count()
returns bigint
language plpgsql
stable
security definer
set search_path = public, private, auth, pg_temp
as $$
begin
  if not private.is_super_admin() then raise exception 'Super-admin access required'; end if;
  return
    (select count(*) from public.events where publication_status = 'pending_review') +
    (select count(*) from public.organizations where publication_status = 'pending_review') +
    (select count(*) from public.community_groups where publication_status = 'pending_review');
end;
$$;

create or replace function public.get_super_admin_metrics()
returns table(active_users bigint, pending_admin_applications bigint, upcoming_events bigint, flagged_events bigint)
language plpgsql
stable
security definer
set search_path = public, private, auth, pg_temp
as $$
begin
  if not private.is_super_admin() then raise exception 'Super-admin access required'; end if;
  return query select
    (select active_users from private.system_counters where id = true),
    (select count(*) from public.admin_applications where status = 'pending'),
    (select count(*) from public.events where starts_at > now() and publication_status = 'published' and cancelled_at is null),
    (select count(*) from public.events where moderation_status = 'flagged');
end;
$$;

grant execute on function public.review_event_submission(uuid, text, text) to authenticated;
grant execute on function public.review_organization_submission(uuid, text, text) to authenticated;
grant execute on function public.review_group_submission(uuid, text, text) to authenticated;
grant execute on function public.submit_event_for_review(uuid) to authenticated;
grant execute on function public.submit_organization_for_review(uuid) to authenticated;
grant execute on function public.submit_group_for_review(uuid) to authenticated;
grant execute on function public.get_pending_content_review_count() to authenticated;
grant select on public.admin_applications, public.admin_grants to authenticated;
grant select on public.event_registrations to authenticated;

create or replace function public.consume_rate_limit(p_action text, p_subject_hash text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare current_window private.rate_limit_windows;
begin
  if p_action not in ('sign_in', 'sign_up', 'event_draft', 'startup_draft', 'group_draft', 'community_post', 'admin_application', 'event_rsvp') then raise exception 'Unsupported rate-limit action'; end if;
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

drop policy if exists "published organizations are readable" on public.organizations;
create policy "published organizations are readable" on public.organizations for select using (
  (publication_status = 'published' and moderation_status = 'clear')
  or private.can_manage_organization(id)
  or private.can_manage_geo(hq_geo_id)
  or private.is_super_admin()
);

drop policy if exists "published groups are readable" on public.community_groups;
create policy "published groups are readable" on public.community_groups for select using (
  (visibility = 'public' and publication_status = 'published' and moderation_status = 'clear')
  or private.can_manage_group(id)
  or private.can_manage_geo(geo_id)
  or private.is_super_admin()
);

drop policy if exists "organization media is readable with its startup" on public.organization_media;
create policy "organization media is readable with its startup" on public.organization_media for select using (
  private.can_manage_organization(organization_id)
  or exists (select 1 from public.organizations organization where organization.id = organization_media.organization_id and (private.can_manage_geo(organization.hq_geo_id) or (organization.publication_status = 'published' and organization.moderation_status = 'clear')))
);

drop policy if exists "group media is readable with its group" on public.group_media;
create policy "group media is readable with its group" on public.group_media for select using (
  private.can_manage_group(group_id)
  or exists (select 1 from public.community_groups community_group where community_group.id = group_media.group_id and (private.can_manage_geo(community_group.geo_id) or (community_group.visibility = 'public' and community_group.publication_status = 'published' and community_group.moderation_status = 'clear')))
);

drop policy if exists "event media is readable with its event" on public.event_media;
create policy "event media is readable with its event" on public.event_media for select using (
  exists (select 1 from public.events event where event.id = event_media.event_id and ((event.publication_status = 'published' and event.moderation_status = 'clear' and event.cancelled_at is null) or event.owner_id = (select auth.uid()) or private.can_manage_geo(event.geo_id) or private.is_super_admin()))
);
