-- The stamp card itself: its design, the customers who carry it, the phones
-- that stamp it, and every stamp ever given.

-- One card design per business for now.
create table programmes (
  business_id     uuid primary key references businesses on delete cascade,
  -- CardDesign in src/lib/card-design.ts. The goal and reward are in here.
  design          jsonb not null,
  -- What the counter sign's code points at: /j/<join_code>.
  join_code       text not null unique,
  -- Null until the owner opens it to customers.
  published_at    timestamptz,
  -- The shortest time between two stamps on one card.
  min_gap_minutes integer not null default 60 check (min_gap_minutes between 0 and 10080),
  -- How often a regular usually comes in, until their own visits say. Null uses the trade's.
  usual_gap_days  integer check (usual_gap_days between 1 and 365),
  weekly_email    boolean not null default true,
  -- The last weekly email, so a job that runs twice sends once.
  weekly_sent_on  date
);

-- People who stamp in two shops are two rows: shops never share customers.
create table customers (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  name        text not null check (name <> ''),
  email       text not null check (email = lower(email)),
  -- What the card's QR code holds. It can add a stamp and nothing else.
  card_code   text not null unique,
  -- Opens the card's page (/c/<page_key>). Separate, so a photo of the QR code can't.
  page_key    text not null unique,
  created_at  timestamptz not null default now(),
  unique (business_id, email),
  -- So the tables below can insist a customer is from the same business.
  unique (id, business_id)
);

-- What someone agreed to, in the words they saw. A new row each time they agree.
create table consents (
  id           bigint generated always as identity primary key,
  business_id  uuid not null,
  customer_id  uuid not null,
  wording      text not null,
  given_at     timestamptz not null default now(),
  withdrawn_at timestamptz,
  foreign key (customer_id, business_id) references customers (id, business_id) on delete cascade
);
create index on consents (customer_id);

-- A phone or tablet that may stamp cards.
create table scanners (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references businesses on delete cascade,
  name            text not null check (name <> ''),
  -- Null until the phone opens its link; the link's hash is cleared when it does.
  token_hash      bytea unique,
  link_hash       bytea unique,
  link_expires_at timestamptz,
  created_at      timestamptz not null default now(),
  last_used_at    timestamptz,
  switched_off_at timestamptz,
  unique (id, business_id)
);
create index on scanners (business_id);

-- Every change to every card. Rows are only ever added: the balance is their
-- sum, and a mistake is put right by a row that points at the one it undoes.
create table ledger (
  id          bigint generated always as identity primary key,
  business_id uuid not null,
  customer_id uuid not null,
  kind        text not null check (kind in ('stamp', 'reward', 'undo')),
  amount      integer not null check (case kind when 'stamp' then amount = 1 when 'reward' then amount < 0 else amount <> 0 end),
  -- What they got, as the card said at the time.
  reward      text check ((kind = 'reward') = (reward is not null)),
  -- Made by the scanner for each scan. The same one twice is the same scan.
  scan_id     uuid,
  -- Who did it: a scanner, or the owner by hand.
  scanner_id  uuid,
  note        text,
  undoes      bigint unique references ledger on delete cascade check ((kind = 'undo') = (undoes is not null)),
  created_at  timestamptz not null default now(),
  unique (business_id, scan_id),
  foreign key (customer_id, business_id) references customers (id, business_id) on delete cascade,
  foreign key (scanner_id, business_id) references scanners (id, business_id)
);
create index on ledger (customer_id, id);

do $$
declare t text;
begin
  foreach t in array array['programmes', 'customers', 'consents', 'scanners', 'ledger'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy own_business on %I to stamps_tenant using (business_id = nullif(current_setting(''app.business_id'', true), '''')::uuid)', t);
  end loop;
end $$;

grant select, insert, update on programmes, scanners to stamps_tenant;
grant select, insert, update (name), delete on customers to stamps_tenant;
grant select, insert, update (withdrawn_at) on consents to stamps_tenant;
-- No update or delete: that is what makes the ledger a record.
grant select, insert on ledger to stamps_tenant;
