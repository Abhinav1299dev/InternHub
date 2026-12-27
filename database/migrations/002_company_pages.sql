-- Fields to browse by, and what a company page shows.
alter table internships add column field text not null default 'software'
  check (field in ('software', 'data', 'electronics', 'mechanical', 'design', 'business'));
alter table internships alter column field drop default;

alter table companies
  add column founded integer check (founded between 1800 and 2100),
  add column team_size text,
  add column logo bytea,
  add column logo_type text check (logo_type in ('image/png', 'image/jpeg', 'image/webp')),
  add column logo_at timestamptz,
  add constraint companies_logo_complete check ((logo is null) = (logo_type is null) and (logo is null) = (logo_at is null));
