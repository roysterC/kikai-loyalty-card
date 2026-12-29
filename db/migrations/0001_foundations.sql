-- Owners, how they sign in, and their business.
--
-- Shops must never see each other's data, so the database enforces it as well
-- as the app. Anything belonging to a business is read and written as the role
-- stamps_tenant (withBusiness in src/lib/db.ts), which row-level security
-- limits to the one business named in app.business_id. That role is granted
-- nothing on the sign-in tables.
--
-- A new table that belongs to a business needs all three:
--   1. business_id uuid not null, tied to businesses
--   2. enable row level security, and a policy like the one on businesses
--   3. a grant to stamps_tenant for only what it needs

do $$
begin
  -- Roles are shared by every database on a server, so it may exist already.
  if not exists (select from pg_roles where rolname = 'stamps_tenant') then
    create role stamps_tenant nologin;
  end if;
  -- Lets the app switch to it. A superuser already can.
  if not (select rolsuper from pg_roles where rolname = current_user) then
    execute format('grant stamps_tenant to %I', current_user);
  end if;
end $$;

grant usage on schema public to stamps_tenant;

create table owners (
  id         uuid primary key default gen_random_uuid(),
  -- Stored lower-cased, so one address is one owner.
  email      text not null unique check (email = lower(email)),
  created_at timestamptz not null default now()
);

-- Emailed links. Only a hash is kept, so a copy of this table signs nobody in.
create table sign_in_links (
  token_hash bytea primary key,
  email      text not null,
  expires_at timestamptz not null,
  used_at    timestamptz
);
create index on sign_in_links (expires_at);

create table sessions (
  token_hash bytea primary key,
  owner_id   uuid not null references owners on delete cascade,
  expires_at timestamptz not null
);
create index on sessions (owner_id);
create index on sessions (expires_at);

-- Tries per hour. `who` is a keyed hash, never an address or an email.
create table attempts (
  who          text not null,
  window_start timestamptz not null,
  hits         integer not null default 1,
  primary key (who, window_start)
);

create table businesses (
  id         uuid primary key default gen_random_uuid(),
  -- One business per owner for now.
  owner_id   uuid not null unique references owners on delete cascade,
  name       text not null check (name <> ''),
  -- A key of TRADES in src/content/stamp-cards.ts.
  trade      text not null,
  created_at timestamptz not null default now()
);

alter table businesses enable row level security;
create policy own_business on businesses to stamps_tenant
  using (id = nullif(current_setting('app.business_id', true), '')::uuid);
grant select, update (name, trade) on businesses to stamps_tenant;
