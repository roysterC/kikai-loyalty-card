-- Offers in Google Wallet as well as by email, for customers who say yes to
-- each. Every yes so far was to email, and stays that way.
--
-- Safe to run while the version before it is live. Run it before deploying the
-- code that needs it.

alter table consents
  add column channel text not null default 'email' check (channel in ('email', 'google'));

-- One row for each way a message goes, so that each is tried and counted on its own.
alter table deliveries
  add column channel text not null default 'email' check (channel in ('email', 'google')),
  drop constraint deliveries_message_id_customer_id_key,
  drop constraint deliveries_customer_id_kind_about_key,
  add unique (message_id, customer_id, channel),
  add unique (customer_id, kind, about, channel);
