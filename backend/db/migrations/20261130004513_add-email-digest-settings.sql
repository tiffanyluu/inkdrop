-- migrate:up
alter table users add column email_digest_enabled_datetime timestamptz default now();
alter table users add column unsubscribe_token uuid not null default gen_random_uuid() unique;

-- migrate:down
alter table users drop column unsubscribe_token;
alter table users drop column email_digest_enabled_datetime;
