-- Cards in Apple Wallet and Google Wallet.
--
-- Only adds things, so it is safe to run while the version before it is live.
-- Run it before deploying the code that needs it: stamping writes to
-- wallet_updates.

alter table customers
  -- In the Apple card itself. The phone sends it back to prove which card it holds.
  add column wallet_token text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  -- When their card was made at Google. Null if they never asked for one.
  add column google_made_at timestamptz;

alter table programmes
  add column design_changed_at timestamptz not null default now(),
  -- The version of the design Google was last given.
  add column google_design text;

-- iPhones holding a card, which asked to be told when it changes.
create table apple_devices (
  device_id   text not null,
  customer_id uuid not null,
  business_id uuid not null,
  push_token  text not null,
  created_at  timestamptz not null default now(),
  primary key (device_id, customer_id),
  foreign key (customer_id, business_id) references customers (id, business_id) on delete cascade
);
create index on apple_devices (customer_id);

-- Cards that changed and whose wallets haven't been told yet. Written along
-- with the change itself, so none is lost if Apple or Google can't be reached.
-- customer_id isn't tied to customers: when someone is removed, Google still
-- has to be told after their row has gone.
create table wallet_updates (
  customer_id uuid primary key,
  business_id uuid not null references businesses on delete cascade,
  due_at      timestamptz not null default now(),
  tries       integer not null default 0
);
create index on wallet_updates (due_at);

do $$
declare t text;
begin
  foreach t in array array['apple_devices', 'wallet_updates'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy own_business on %I to stamps_tenant using (business_id = nullif(current_setting(''app.business_id'', true), '''')::uuid)', t);
  end loop;
end $$;

grant select, insert, update, delete on apple_devices to stamps_tenant;
grant select, insert, update on wallet_updates to stamps_tenant;
grant update (google_made_at) on customers to stamps_tenant;
