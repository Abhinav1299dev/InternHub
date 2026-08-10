#  InternHub – AI-Powered Internship & Placement Management Platform

<p align="center">
  <strong>Connecting Students, Recruiters, Faculty, and Administrators through one intelligent platform.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-blue?logo=react" />
  <img src="https://img.shields.io/badge/Node.js-22-green?logo=node.js" />
  <img src="https://img.shields.io/badge/Express.js-Backend-black?logo=express" />
  <img src="https://img.shields.io/badge/PostgreSQL-Database-blue?logo=postgresql" />
  <img src="https://img.shields.io/badge/JWT-Authentication-orange" />
  <img src="https://img.shields.io/badge/License-MIT-yellow" />
</p>

---

## 📖 Overview

**InternHub** is a full-stack internship and placement management platform developed to simplify the complete internship lifecycle for educational institutions and organizations.

The platform enables seamless interaction between **Students, Recruiters, Faculty Coordinators, and Administrators** while automating the internship workflow using modern web technologies and AI-powered recommendations.

It eliminates manual paperwork, improves communication, and provides a centralized dashboard for managing internship opportunities, applications, approvals, and recruitment processes.

Work still in progress
---

## ✨ Features

### 👨‍🎓 Student Portal

* Secure Login & Registration
* Complete Student Profile
* Resume Upload
* Browse Internship Opportunities
* AI-Based Internship Recommendations
* One-Click Internship Application
* Track Application Status
* Dashboard with Analytics

### 🏢 Recruiter Portal

* Company Registration
* Company Profile Management
* Post Internship Opportunities
* Manage Job Listings
* Review Applications
* Shortlist Candidates
* Update Hiring Status

### 👨‍🏫 Faculty Portal

* Review Student Applications
* Approve/Reject Requests
* Internship Monitoring
* Student Progress Reports

### 👨‍💼 Admin Portal

* User Management
* Company Verification
* Internship Management
* Dashboard Analytics
* System Monitoring
* Access Control

---

# 🤖 AI Features

* AI Internship Recommendation Engine
* Resume Skill Matching
* Intelligent Candidate Suggestions
* Smart Search
* Future AI Resume Screening
* Future AI Interview Assistant

---

# 🏗️ System Architecture

```text
                React Frontend
                      │
                REST API (HTTPS)
                      │
              Node.js + Express.js
                      │
         JWT Authentication Middleware
                      │
                 PostgreSQL Database
```

---

# 🛠️ Tech Stack

## Frontend

* React.js
* JavaScript (ES6+)
* HTML5
* CSS3

## Backend

* Node.js
* Express.js

## Database

* PostgreSQL

## Authentication

* JWT
* bcrypt

## Tools

* Git
* GitHub
* VS Code
* Postman

---

# 📂 Folder Structure

```text
InternHub
│
├── client
│   ├── public
│   ├── src
│   │   ├── assets
│   │   ├── components
│   │   ├── layouts
│   │   ├── pages
│   │   ├── services
│   │   ├── hooks
│   │   └── utils
│
├── server
│   ├── config
│   ├── controllers
│   ├── middleware
│   ├── models
│   ├── routes
│   ├── services
│   └── utils
│
├── database
│
├── docs
│
├── screenshots
│
├── README.md
│
└── package.json
```

---

# 📸 Screenshots

## Landing Page

```
screenshots/home.png
```

---

## Student Dashboard

```
screenshots/student-dashboard.png
```

---

## Recruiter Dashboard

```
screenshots/recruiter-dashboard.png
```

---

## Admin Dashboard

```
screenshots/admin-dashboard.png
```

---

## Internship Listings

```
screenshots/internships.png
```

---

# 🗄️ Database Design

Entities

* Students
* Recruiters
* Companies
* Faculty
* Internships
* Applications
* Notifications
* Admins

ER Diagram

```
Students
    │
Applications
    │
Internships
    │
Companies
```

---

# 📡 REST API

| Method | Endpoint             | Description       |
| ------ | -------------------- | ----------------- |
| POST   | /api/auth/register   | Register User     |
| POST   | /api/auth/login      | Login             |
| GET    | /api/users/profile   | User Profile      |
| GET    | /api/internships     | Get Internships   |
| POST   | /api/internships     | Create Internship |
| PUT    | /api/internships/:id | Update Internship |
| DELETE | /api/internships/:id | Delete Internship |
| POST   | /api/applications    | Apply Internship  |
| GET    | /api/applications    | Get Applications  |

---

# ⚙️ Installation

Clone Repository

```bash
git clone https://github.com/yourusername/internhub.git
```

Move into project

```bash
cd internhub
```

Install Backend Dependencies

```bash
npm install
```

Install Frontend Dependencies

```bash
cd client

npm install
```

Start Backend

```bash
npm run server
```

Start Frontend

```bash
npm start
```

Or run both

```bash
npm run dev
```

---

# 🔑 Environment Variables

Create a `.env` file inside the server directory.

```env
PORT=5000

DATABASE_URL=postgresql://username:password@localhost:5432/internhub

JWT_SECRET=your_secret_key

OPENAI_API_KEY=your_openai_api_key
```

---

# 🚀 Project Workflow

```
Student Registers
        │
Uploads Resume
        │
AI Suggests Internships
        │
Student Applies
        │
Recruiter Reviews
        │
Faculty Approves
        │
Admin Monitors
```

---

# 📈 Future Enhancements

* AI Resume Parser
* AI Resume Ranking
* AI Interview Assistant
* Interview Scheduling
* Email Automation
* SMS Notifications
* Mobile Application
* Real-time Chat
* WebSocket Notifications
* Analytics Dashboard
* Video Interview Integration

---

# 📊 Project Highlights

* Full Stack Web Application
* Role-Based Authentication
* Secure REST APIs
* PostgreSQL Database Design
* AI Recommendation Module
* Clean MVC Architecture
* Responsive UI
* Scalable Backend
* Modern React Components

---

# 🧪 Testing

Backend

```bash
npm test
```

Frontend

```bash
npm test
```

---

# 🚀 Deployment

Frontend

* Vercel
* Netlify

Backend

* Render
* Railway
* AWS EC2

Database

* PostgreSQL
* Supabase
* Neon

---

# 🤝 Contributing

Contributions are welcome.

1. Fork the repository

2. Create a new branch

```bash
git checkout -b feature/new-feature
```

3. Commit changes

```bash
git commit -m "Add new feature"
```

4. Push branch

```bash
git push origin feature/new-feature
```

5. Create a Pull Request

---

# 👨‍💻 Team

| Name          | Role                                  |
| ------------- | ------------------------------------- |
| Abhinav Yadav | Lead Developer                        |
| Team Members  | Frontend, Backend, Database & Testing |

---

# 📄 License

This project is licensed under the MIT License.

---

# ⭐ Support

If you found this project helpful, consider giving it a ⭐ on GitHub. It motivates us to continue building and improving open-source software.

---

## 📬 Contact

**Abhinav Yadav**

* GitHub: https://github.com/Abhinav1299dev
* LinkedIn: [https://linkedin.com/in/yourprofile](https://www.linkedin.com/in/abhinav-yadav-2842a11b8/)
* Email: abhinavyadav.19dev@gmail.com

---

<p align="center">
Made with ❤️ using React, Node.js, Express.js & PostgreSQL
</p>
