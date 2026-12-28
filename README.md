# InternHub

[![CI](https://github.com/Abhinav1299dev/InternHub/actions/workflows/ci.yml/badge.svg)](https://github.com/Abhinav1299dev/InternHub/actions/workflows/ci.yml)
![React 19](https://img.shields.io/badge/React-19-20232A?logo=react)
![Express 5](https://img.shields.io/badge/Express-5-000000?logo=express)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![66 tests](https://img.shields.io/badge/tests-66%20passing-brightgreen)

Internships from the first search to the college's No Objection Certificate, with one place for students, companies, faculty and the placement office.

![InternHub home page](docs/screenshots/home.png)

In many Indian colleges an internship still needs a paper form signed at three desks. InternHub turns that into one online flow and gives every approval a code that anyone can check.

![Internship search with filters](docs/screenshots/internships.png)

## What each person can do

**Anyone** can search internships by field, city, stipend and length, and read company pages.

**Students** upload a résumé, get skill suggestions from it, see how well each internship fits and why, apply, follow progress, confirm interviews or ask for another time, and send weekly reports.

**Recruiters** register a company, upload its logo, post internships once verified, read applicants in order of fit, invite students who chose to be found, arrange interviews and make offers within the number of openings.

**Faculty** approve accepted offers for their own department, which issues the certificate, and reply to weekly reports.

**The placement office** verifies companies, manages accounts, sees applications by stage, department and skill, and downloads every placement as a spreadsheet.

## Screenshots

**A student sees why an internship fits**, part by part.

![Internship page with the match explained](docs/screenshots/match.png)

**A recruiter reads applicants in order of fit.**

![Applicants sorted by match](docs/screenshots/applicants.png)

**Interviews are arranged on the application.** A student cannot be booked twice at the same time, and both sides can add the interview to their calendar.

![An application with an interview](docs/screenshots/interview.png)

**The certificate has a code that anyone can check**, without an account.

![No Objection Certificate](docs/screenshots/certificate.png)

| Student | Faculty |
| --- | --- |
| ![Student overview](docs/screenshots/student-dashboard.png) | ![Faculty overview](docs/screenshots/faculty-dashboard.png) |
| **Recruiter** | **Placement office** |
| ![Recruiter overview](docs/screenshots/recruiter-dashboard.png) | ![Placement overview](docs/screenshots/admin-dashboard.png) |

<p align="center"><img src="docs/screenshots/phone.png" width="300" alt="InternHub on a phone"></p>

## Parts worth reading

- [`services/matching.js`](server/src/services/matching.js): skill and TF-IDF text scoring that can explain every point. CGPA, name, gender and college never affect the score.
- [`routes/internships.js`](server/src/routes/internships.js): search where each filter shows how many results its choices would give.
- [`services/workflow.js`](server/src/services/workflow.js): the application state machine, with row locks so two offers cannot take the last opening.
- [`services/interviews.js`](server/src/services/interviews.js): scheduling that stays correct when two companies pick the same time at the same moment.
- [`001_schema.sql`](database/migrations/001_schema.sql): rules that must never break are database constraints, not only code.
- [`test/`](server/test): the API is tested against a real PostgreSQL database, including access between companies and departments.

More in [how it is built](docs/architecture.md) and [putting it online](docs/deploy.md).

## Run it

You need Node 22 and PostgreSQL. `docker compose up -d` starts a database if you do not have one.

```bash
npm install
cp server/.env.example server/.env     # then set JWT_SECRET
npm run db:seed                        # creates the tables and adds sample companies, students and internships
npm run dev
```

Open http://localhost:5173 and choose a demo account on the log-in page. No password is needed in demo mode.

```bash
npm run lint
npm test        # needs an empty database called internhub_test, or set TEST_DATABASE_URL
```

**Built with** React 19, React Router, Vite, Express 5, PostgreSQL and Zod.

## About this project

InternHub began as a five-person team's entry for Smart India Hackathon 2025. This repository is my rebuild of the idea from December 2026. Every company and person in the sample data is made up.

Not built yet: email notifications and password reset by email.
