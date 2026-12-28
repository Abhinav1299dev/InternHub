-- Interviews between a shortlisted student and the company.
create type interview_mode   as enum ('online', 'onsite', 'phone');
create type interview_status as enum ('scheduled', 'cancelled');
create type interview_reply  as enum ('waiting', 'confirmed', 'new_time');

create table interviews (
  id             integer generated always as identity primary key,
  application_id integer not null references applications on delete cascade,
  scheduled_by   integer not null references users,
  starts_at      timestamptz not null,
  minutes        integer not null check (minutes between 10 and 240),
  mode           interview_mode not null,
  place          text not null,              -- a link, an address or a phone number
  note           text,                       -- from the company
  status         interview_status not null default 'scheduled',
  cancel_reason  text,
  reply          interview_reply not null default 'waiting',
  reply_note     text,                       -- from the student
  revision       integer not null default 0, -- goes up on every change, so calendars replace the old entry
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index interviews_application_idx on interviews (application_id);
create index interviews_upcoming_idx    on interviews (starts_at) where status = 'scheduled';
