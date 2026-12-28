# How InternHub is built

```mermaid
flowchart LR
  web[React website] -->|/api, session cookie| api[Express API]
  api --> rules[Workflow and matching services]
  rules --> db[(PostgreSQL)]
```

In production one Node process serves both the API and the built website, so there is one origin, no CORS setup and one thing to deploy.

## Application workflow

```mermaid
stateDiagram-v2
  [*] --> applied: student
  applied --> under_review: recruiter
  applied --> shortlisted: recruiter
  under_review --> shortlisted: recruiter
  shortlisted --> offered: recruiter
  offered --> accepted: student
  accepted --> approved: faculty, issues the NOC
  approved --> completed: faculty
  accepted --> declined: faculty
```

A recruiter can also reject before an offer, and a student can withdraw up to the point of accepting. The full table is in [`transitions.js`](../server/src/services/transitions.js), and anything not in it is refused.

Three rules need more than an `if`:

- **Openings.** Making an offer locks the internship row, counts the seats already held and then decides. Two recruiters offering the last seat at the same moment cannot both succeed.
- **One internship at a time.** A partial unique index allows a student one application in `accepted` or `approved`. The database enforces it even if the code has a bug.
- **One interview at a time.** Arranging an interview locks the student's row and then looks for an overlap, so two companies choosing the same time at the same moment cannot both succeed.

## Interviews

A company can arrange interviews while an application is under review or shortlisted. The student confirms or asks for another time, and changing the time asks the student again. An offer, a rejection or a withdrawal cancels interviews that have not happened, which frees the student's time.

Times are stored as exact moments and shown in the reader's own time zone. The `.ics` file keeps the same id and raises its sequence number on each change, so importing it again updates the calendar entry instead of adding a second one. Faculty and the placement office see when an interview is, but not the meeting link.

## Matching

Each score is out of 100: required skills 60, résumé and profile text 20, good-to-have skills 10, city and way of working 10. The text part is TF-IDF cosine similarity. There is no external AI service, so scores are free, repeatable and can be explained point by point on the page.

CGPA only decides whether a student is eligible. Name, gender, department and college are never used.

What it does not do yet: understand synonyms ("Postgres experience" in a résumé does not equal the skill PostgreSQL unless listed as an alias), or judge how good someone is at a skill. The scale for the text part was set from the demo data and should be refitted on real résumés.

## Security

- Passwords are hashed with bcrypt. Sessions are signed tokens in an HttpOnly, SameSite cookie. Changing a password or suspending an account ends every open session.
- Every request that changes something needs a custom header, which other websites cannot send. This blocks cross-site request forgery.
- Every query filters by who is asking. A recruiter requesting another company's applicant gets the same "not found" as for one that does not exist.
- Résumés are checked by content, not file name, limited to 2 MB, stored in the database and sent with `nosniff`. A company loses access when a student withdraws.
- Log-in and registration are rate limited.
- In the placement export, a cell that a spreadsheet would run as a formula is kept as text.

## Known limits

- No email. Updates appear inside InternHub only, and there is no "forgot password" yet; the placement office can set a new password for someone who comes to the office. Interview times and changes also have to be read on the site.
- Recruiters verify themselves by being checked by a person. There is no automatic domain check.
- Rate limits are kept in memory, so they are per server process.
