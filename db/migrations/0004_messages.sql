-- Messages from a shop to the customers who said yes to offers, and where the
-- shop is, for cards in phones' wallets.
--
-- Only adds things, so it is safe to run while the version before it is live.
-- Run it before deploying the code that needs it.

-- What an owner wrote, once for everyone it goes to.
create table messages (
  -- Made by the page that sends it, so a form sent twice is one message.
  id           uuid primary key,
  business_id  uuid not null references businesses on delete cascade,
  body         text not null check (body <> ''),
  audience     text not null check (audience in ('everyone', 'quiet', 'one')),
  customer_id  uuid check ((audience = 'one') = (customer_id is not null)),
  -- The day it goes out, in the UK.
  send_on      date not null,
  created_at   timestamptz not null default now(),
  -- When its list of people was made. Who gets it is settled then, not when it was written.
  started_at   timestamptz,
  cancelled_at timestamptz,
  unique (id, business_id),
  foreign key (customer_id, business_id) references customers (id, business_id) on delete cascade
);
create index on messages (business_id);
create index on messages (send_on) where started_at is null and cancelled_at is null;

-- One email to one person: a message, or one of those that send themselves.
create table deliveries (
  id          bigint generated always as identity primary key,
  business_id uuid not null,
  customer_id uuid not null,
  kind        text not null check (kind in ('message', 'last', 'ready', 'quiet')),
  message_id  uuid check ((kind = 'message') = (message_id is not null)),
  -- The ledger row it follows from, or 0 for someone's first card, so nobody is told the same thing twice.
  about       bigint check ((kind = 'message') = (about is null)),
  due_at      timestamptz not null default now(),
  tries       integer not null default 0,
  sent_at     timestamptz,
  -- When we stopped trying.
  failed_at   timestamptz,
  unique (message_id, customer_id),
  unique (customer_id, kind, about),
  foreign key (message_id, business_id) references messages (id, business_id) on delete cascade,
  foreign key (customer_id, business_id) references customers (id, business_id) on delete cascade
);
create index on deliveries (due_at) where sent_at is null and failed_at is null;

alter table programmes
  -- Messages that send themselves. Off until the owner turns them on.
  add column auto_last boolean not null default false,
  add column auto_ready boolean not null default false,
  add column auto_quiet boolean not null default false,
  -- Where the shop is, if they've told us, and what an iPhone says nearby.
  add column place_lat double precision check (place_lat between -90 and 90),
  add column place_lng double precision check (place_lng between -180 and 180),
  add column place_text text,
  add check (num_nonnulls(place_lat, place_lng, place_text) in (0, 3));

do $$
declare t text;
begin
  foreach t in array array['messages', 'deliveries'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy own_business on %I to stamps_tenant using (business_id = nullif(current_setting(''app.business_id'', true), '''')::uuid)', t);
  end loop;
end $$;

grant select, insert, update (started_at, cancelled_at) on messages to stamps_tenant;
grant select, insert on deliveries to stamps_tenant;
