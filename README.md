<div align="center">

# INCEPTRON

### Institutional Academic Intelligence & Student Development Platform

*An integrated ecosystem for academic administration, performance intelligence, technical development, career recommendations, and departmental governance.*

![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI%2FCD-2088FF?style=for-the-badge&logo=githubactions&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Enabled-5A0FC8?style=for-the-badge&logo=pwa)

![Status](https://img.shields.io/badge/Status-Active_Institutional_Use-2E7D32)
![Access](https://img.shields.io/badge/Access-Restricted-D97706)
![Testing](https://img.shields.io/badge/Testing-Verified-2E7D32)
![Architecture](https://img.shields.io/badge/Architecture-Multi_Department-1565C0)

**Department of Computer Science and Engineering**  
**Sri Shakthi Institute of Engineering and Technology, Coimbatore**

**Track. Analyze. Verify. Collaborate. Achieve.**

[Overview](#overview) · [Impact](#institutional-impact) · [Features](#core-features) · [Architecture](#system-architecture) · [Security](#security-architecture) · [Testing](#testing-and-quality-assurance) · [Technology](#technology-stack)

For a short project interview presentation, see the [placement demo walkthrough](docs/PLACEMENT_DEMO.md). The isolated demo uses fictional records.

For departmental account activation and release gates, see the [production rollout guide](docs/PRODUCTION_ROLLOUT.md).

</div>

---

## Overview

**Inceptron** is a full-stack institutional academic intelligence and student development platform created to address practical academic administration and technical-development requirements at Sri Shakthi Institute of Engineering and Technology.

It brings academic performance, attendance, competitive-programming activity, verified achievements, student rankings, hackathon collaboration, internship coordination, and personalized development recommendations into one role-based environment.

Originally designed and independently developed for the CSE department, the platform later evolved through collaborative engineering contributions into a multi-department-capable system with automated testing, security controls, audit logging, CI/CD, recovery workflows, and explainable analytics.

Production access is intentionally restricted to authorized institutional stakeholders. No production URL, credentials, or confidential student information is published here.

---

## Institutional Impact

Inceptron replaces disconnected spreadsheets and manual workflows with a shared institutional system that supports:

- Unified academic and technical student profiles.
- Faculty-managed attendance and achievement verification.
- Transparent, explainable merit-based rankings.
- Automated synchronization with external coding platforms.
- Departmental analytics and skill-gap visibility.
- Structured internship and hackathon collaboration workflows.
- Role-specific access for students, faculty advisors, and administrators.

The platform is designed around real institutional workflows and is reported to be in active departmental use.

---

## Core Features

### Academic Performance Intelligence

- CGPA and SGPA tracking.
- Semester-wise performance analytics.
- Student performance trend visualization.
- Institutional LMS performance monitoring.
- Departmental skill-gap analysis.
- Consolidated academic and technical profiles.
- Section, academic-year, and department-level rankings.

### Attendance Administration

- Faculty-driven attendance recording.
- Class- and section-scoped management.
- Centralized attendance reporting.
- Automated attendance-shortage alerts.
- Department-level oversight dashboards.

### Competitive Programming Intelligence

| Platform | Integration | Synchronization |
|:---|:---:|:---:|
| LeetCode | Supported | Daily |
| Codeforces | Supported | Daily |
| HackerRank | Supported | Daily |
| CodeChef | Supported | Daily |
| Institutional LMS | Integrated tracking | Institution-specific |

Scheduled synchronization includes failure detection and automatic retry handling.

### Verified Achievements and Merit Engine

Students can submit hackathon results, internships, certifications, additional courses, and deployed projects. Submissions remain pending until an authorized faculty member or administrator verifies them.

```mermaid
flowchart LR
    A[Student Submission] --> B[Pending Verification]
    B --> C{Authorized Review}
    C -->|Approved| D[Verified Achievement]
    D --> E[Merit Points]
    E --> F[Explainable Leaderboard]
    C -->|Rejected| G[No Points Awarded]
```

Merit policies are configurable for different institutional requirements, and leaderboard results explain the factors contributing to each score.

### Collaboration and Career Intelligence

- Hackathon team creation and discovery.
- Intelligent teammate matching based on skills.
- Team invitations and membership management.
- Skill-based internship recommendations.
- Personalized technical-learning recommendations.
- Faculty-supported candidate identification.
- Verified digital student portfolios.

### Departmental Governance

- Faculty account and class-advisor management.
- Batch, section, and department assignments.
- Bulk CSV imports and controlled data exports.
- Institutional announcements and activity feeds.
- Administrative audit logging.
- Role-specific dashboards and scoped permissions.
- Multi-department configuration and merit policies.

### Progressive Web Application

- Installable PWA experience.
- Responsive role-specific navigation.
- Light and dark themes.
- Accessibility enhancements.
- Reusable interface components and a consistent design system.

---

## Implemented Engineering Enhancements

All 20 enhancements below are documented as completed, tested, and verified based on project-owner confirmation.

### Reliability and Security

- [x] Automated API integration testing.
- [x] Role-based authorization regression tests.
- [x] Administrative audit logging.
- [x] Synchronization failure detection and automatic retries.
- [x] Automated database backup and recovery workflows.
- [x] GitHub Actions CI/CD pipelines.
- [x] API performance and load testing.

### Academic Intelligence

- [x] Attendance shortage alerts.
- [x] Explainable leaderboard scoring.
- [x] Semester-wise performance analytics.
- [x] Departmental skill-gap analysis.
- [x] Student performance trend visualization.

### Career Intelligence

- [x] Skill-based internship recommendations.
- [x] Intelligent hackathon teammate matching.
- [x] Verified digital student portfolios.
- [x] Personalized technical-learning recommendations.

### Platform Evolution

- [x] Multi-department architecture.
- [x] Configurable institutional merit policies.
- [x] Progressive Web App support.
- [x] Enhanced accessibility.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Users
        S[Students]
        F[Faculty Advisors]
        A[Institutional Administrators]
    end

    subgraph Presentation
        UI[React Application]
        PWA[Progressive Web App]
    end

    subgraph Application
        API[Express REST API]
        AUTH[JWT Authentication]
        RBAC[Role-Based Authorization]
        SCOPE[Institutional Resource Scope]
        BL[Business Logic]
    end

    subgraph Modules
        AC[Academic Analytics]
        AT[Attendance]
        ME[Merit and Achievements]
        CI[Career Intelligence]
        HC[Hackathon Collaboration]
        AD[Administration]
    end

    subgraph Persistence
        DB[(Supabase PostgreSQL)]
    end

    subgraph Integrations
        SYNC[Scheduled Synchronization]
        CP[External Coding Platforms]
    end

    S --> UI
    F --> UI
    A --> UI
    PWA --> UI
    UI --> API
    API --> AUTH --> RBAC --> SCOPE --> BL
    BL --> AC
    BL --> AT
    BL --> ME
    BL --> CI
    BL --> HC
    BL --> AD
    BL --> DB
    SYNC --> CP
    SYNC --> DB
```

| Layer | Responsibility |
|:---|:---|
| Presentation | Student, faculty, and administrative interfaces |
| Authentication | JWT-based identity verification |
| Authorization | Role- and resource-scoped access control |
| Application | Institutional workflows and business rules |
| Persistence | Academic, attendance, achievement, and platform data |
| Integrations | External coding-platform synchronization |
| Reliability | Audit logs, retries, backups, recovery, and monitoring |

---

## Governance and Authorization

| Capability | Student | Faculty Advisor | Administrator |
|:---|:---:|:---:|:---:|
| View personal performance | Yes | — | — |
| Submit achievements | Yes | — | — |
| Join hackathon teams | Yes | — | — |
| View leaderboards | Yes | Yes | Yes |
| Manage student records | — | Assigned classes | Global |
| Record attendance | — | Assigned classes | Global |
| Verify achievements | — | Assigned classes | Global |
| Manage faculty and assignments | — | — | Yes |
| Configure institutional policies | — | — | Yes |
| Review audit activity | — | — | Yes |

Faculty permissions are scoped to assigned classes, batches, and institutional resources rather than unrestricted access.

---

## Security Architecture

- JWT-based authenticated sessions.
- Backend role and resource-scope enforcement.
- PostgreSQL Row Level Security policies.
- Server-side privileged database operations.
- Environment-based credential management.
- Administrative audit trails.
- Verification-based achievement integrity.
- Restricted institutional production access.
- Automated backup and recovery workflows.
- Authorization regression and API integration testing.

> Supabase service-role credentials bypass Row Level Security and must remain server-side. Backend authorization must independently enforce permissions and ownership.

---

## Testing and Quality Assurance

The verified quality strategy covers:

- API integration tests.
- Role-based authorization regression tests.
- Performance and load testing.
- Synchronization failure and retry scenarios.
- Backup and recovery validation.
- Continuous integration checks through GitHub Actions.
- Accessibility and PWA behavior.
- Institutional workflow verification.

No private test data, production credentials, or internal deployment endpoints are included in this documentation.

---

## Technology Stack

| Layer | Technology |
|:---|:---|
| Frontend | React 18, JavaScript, Vite |
| Styling | Vanilla CSS, reusable design system |
| State Management | React Context |
| API Communication | Axios |
| Backend | Node.js, Express.js |
| API Architecture | REST |
| Authentication | JWT |
| Database | PostgreSQL |
| Database Infrastructure | Supabase |
| Database Security | Row Level Security |
| Schema Management | SQL migrations |
| Automation | Scheduled synchronization and retry workflows |
| CI/CD | GitHub Actions |
| Application Model | Progressive Web Application |

---

## Local Development

Local development is intended only for authorized contributors with access to the required institutional infrastructure.

### Prerequisites

- Node.js and npm
- Git
- Authorized Supabase projects
- Required environment configuration

```bash
git clone https://github.com/nijjukrr/cse-dept-sample.git
cd cse-dept-sample
npm install
npm run install:all
npm run dev
```

Use the supplied environment templates. Never commit environment files, service-role keys, JWT secrets, or institutional credentials.

Local services use developer-configured ports; this README intentionally does not expose clickable localhost links.

---

## Development Ownership

Inceptron began as an independently designed and developed institutional platform. Its later evolution includes collaborative engineering contributions across reliability, testing, intelligence, accessibility, and platform scalability.

---

## Access and Privacy

This repository documents the platform's engineering design and institutional capabilities. Production access remains restricted, and no public production link is provided to protect institutional systems and student information.

---

<div align="center">

Built for structured academic governance, verified achievement, and measurable student development.

</div>

<!-- Documentation maintenance: 2026-12-17 -->
