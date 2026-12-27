-- InternHub schema. Every rule that must never be broken lives here, not only in the API.

create type user_role          as enum ('student', 'recruiter', 'faculty', 'admin');
create type user_status        as enum ('active', 'suspended');
create type company_status     as enum ('pending', 'verified', 'rejected');
create type work_mode          as enum ('onsite', 'hybrid', 'remote');
create type internship_status  as enum ('draft', 'open', 'closed');
create type application_status as enum (
  'applied', 'under_review', 'shortlisted', 'offered', 'accepted',
  'approved', 'completed', 'rejected', 'withdrawn', 'declined'
);

create table departments (
  id   integer generated always as identity primary key,
  code text not null unique,
  name text not null unique
);

create table users (
  id            integer generated always as identity primary key,
  email         text not null check (email = lower(email)),
  password_hash text not null,
  full_name     text not null check (length(btrim(full_name)) between 2 and 100),
  role          user_role not null,
  status        user_status not null default 'active',
  token_version integer not null default 0,
  created_at    timestamptz not null default now(),
  last_login_at timestamptz,
  unique (email)
);

create table students (
  user_id        integer primary key references users on delete cascade,
  department_id  integer not null references departments,
  roll_no        text not null unique,
  grad_year      integer not null check (grad_year between 2020 and 2040),
  cgpa           numeric(4, 2) check (cgpa between 0 and 10),
  phone          text,
  headline       text,
  bio            text,
  preferred_mode work_mode,
  preferred_city text,
  -- Students choose whether recruiters may find them before they apply.
  discoverable   boolean not null default false
);

create table companies (
  id          integer generated always as identity primary key,
  name        text not null,
  industry    text not null,
  city        text not null,
  website     text,
  about       text,
  status      company_status not null default 'pending',
  status_note text,
  decided_by  integer references users,
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);
create unique index companies_name_key on companies (lower(name));

create table recruiters (
  user_id     integer primary key references users on delete cascade,
  company_id  integer not null references companies,
  designation text
);
create index recruiters_company_idx on recruiters (company_id);

create table faculty (
  user_id       integer primary key references users on delete cascade,
  department_id integer not null references departments,
  designation   text
);
create index faculty_department_idx on faculty (department_id);

create table skills (
  id   integer generated always as identity primary key,
  name text not null
);
create unique index skills_name_key on skills (lower(name));

create table student_skills (
  student_id integer not null references students on delete cascade,
  skill_id   integer not null references skills,
  primary key (student_id, skill_id)
);

create table resumes (
  student_id     integer primary key references students on delete cascade,
  filename       text not null,
  size_bytes     integer not null check (size_bytes between 1 and 2097152),
  content        bytea not null,
  extracted_text text not null default '',
  uploaded_at    timestamptz not null default now()
);

create table internships (
  id              integer generated always as identity primary key,
  company_id      integer not null references companies,
  posted_by       integer not null references users,
  title           text not null check (length(btrim(title)) between 4 and 120),
  description     text not null,
  city            text not null,
  mode            work_mode not null,
  stipend_monthly integer not null check (stipend_monthly >= 0),
  duration_weeks  integer not null check (duration_weeks between 2 and 52),
  openings        integer not null check (openings between 1 and 500),
  min_cgpa        numeric(4, 2) not null default 0 check (min_cgpa between 0 and 10),
  starts_on       date not null,
  apply_by        date not null,
  status          internship_status not null default 'draft',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  search          tsvector generated always as (
    setweight(to_tsvector('english'::regconfig, title), 'A') ||
    setweight(to_tsvector('english'::regconfig, city), 'B') ||
    setweight(to_tsvector('english'::regconfig, description), 'C')
  ) stored,
  check (apply_by <= starts_on)
);
create index internships_search_idx  on internships using gin (search);
create index internships_open_idx    on internships (apply_by) where status = 'open';
create index internships_company_idx on internships (company_id);

create table internship_skills (
  internship_id integer not null references internships on delete cascade,
  skill_id      integer not null references skills,
  required      boolean not null default true,
  primary key (internship_id, skill_id)
);

create table saved_internships (
  student_id    integer not null references students on delete cascade,
  internship_id integer not null references internships on delete cascade,
  saved_at      timestamptz not null default now(),
  primary key (student_id, internship_id)
);

create table applications (
  id            integer generated always as identity primary key,
  internship_id integer not null references internships,
  student_id    integer not null references students,
  cover_note    text not null default '',
  status        application_status not null default 'applied',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (internship_id, student_id)
);
create index applications_student_idx on applications (student_id);
create index applications_status_idx  on applications (status);
-- A student can only hold one confirmed internship at a time.
create unique index applications_one_active on applications (student_id)
  where status in ('accepted', 'approved');

-- Append-only history: who moved an application, when, and why.
create table application_events (
  id             integer generated always as identity primary key,
  application_id integer not null references applications on delete cascade,
  actor_id       integer not null references users,
  from_status    application_status,
  to_status      application_status not null,
  note           text,
  created_at     timestamptz not null default now()
);
create index application_events_app_idx on application_events (application_id, created_at);

-- No Objection Certificate, issued when faculty approve an accepted offer.
create table certificates (
  application_id integer primary key references applications,
  code           text not null unique,
  issued_by      integer not null references users,
  issued_at      timestamptz not null default now()
);

create table progress_reports (
  id             integer generated always as identity primary key,
  application_id integer not null references applications on delete cascade,
  week_no        integer not null check (week_no between 1 and 52),
  hours          integer not null check (hours between 0 and 80),
  summary        text not null,
  feedback       text,
  reviewed_by    integer references users,
  reviewed_at    timestamptz,
  created_at     timestamptz not null default now(),
  unique (application_id, week_no)
);

create table notifications (
  id         integer generated always as identity primary key,
  user_id    integer not null references users on delete cascade,
  title      text not null,
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications (user_id, created_at desc);

create table audit_log (
  id         integer generated always as identity primary key,
  actor_id   integer references users,
  action     text not null,
  entity     text not null,
  entity_id  integer,
  detail     text,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on audit_log (created_at desc);
