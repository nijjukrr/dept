# Career tracker evaluation

20 distinct public Greenhouse job descriptions, evaluated in full against two fictional resumes. Scores measure text overlap, not hiring outcomes. Company boilerplate can affect keywords. The change from Systems to Web deliberately trades infrastructure experience for design and web evidence.

| Resume | Mean | High | Low | Frequent matches | Frequent gaps |
|---|---:|---:|---:|---|---|
| Systems | 21.3 | 49 | 2 | Python (11), Go (10), C++ (8), Cloud (8), Linux (7) | Communication (10), APIs (7), C (6), Security (6), Testing (6) |
| Web | 14.3 | 50 | 3 | Python (11), Analytics (5), JavaScript (3), TypeScript (3), React (2) | Communication (10), Go (10), C++ (8), Cloud (8), APIs (7) |

Best mean score — Systems. Switching to Web improved 7, reduced 12 and left 1 unchanged.

| Posting | Systems | Web | Change (points) | Evaluation notes |
|---|---:|---:|---:|---|
| [Canonical · Associate Linux Support Engineer](https://job-boards.greenhouse.io/canonical/jobs/6448444) | 38 | 8 | -30 | Gained JavaScript · Lost Go, C++, Linux, Ubuntu, Cloud, Networking |
| [Canonical · C, Golang Software Engineer working on dqlite, a Raft extension for SQLite](https://job-boards.greenhouse.io/canonical/jobs/4124053) | 32 | 16 | -16 | Gained none · Lost Go, Distributed systems |
| [Canonical · Containerization & Virtualisation Engineer](https://job-boards.greenhouse.io/canonical/jobs/5172247) | 37 | 7 | -30 | Gained none · Lost Go, C++, Linux, Ubuntu, Docker, Kubernetes, Cloud, Networking |
| [Canonical · C++/Rust Graphics and Windowing System Software Engineer - Mir](https://job-boards.greenhouse.io/canonical/jobs/4439935) | 32 | 6 | -26 | Gained none · Lost C++, Linux, Ubuntu |
| [Canonical · Distributed Systems Testing Software Engineer, Python / Go](https://job-boards.greenhouse.io/canonical/jobs/2969042) | 32 | 13 | -19 | Gained Analytics · Lost Go, Linux, Ubuntu, Kubernetes, Cloud, Distributed systems, Networking |
| [Canonical · Graduate Software Engineer, Open Source and Linux, Canonical Ubuntu](https://job-boards.greenhouse.io/canonical/jobs/8456286) | 31 | 12 | -19 | Gained JavaScript · Lost Go, C++, Linux, Ubuntu, Kubernetes |
| [Canonical · Junior Linux Kernel Engineer - Ubuntu](https://job-boards.greenhouse.io/canonical/jobs/5370815) | 31 | 6 | -25 | Gained none · Lost Linux, Ubuntu, Cloud, Git |
| [Canonical · Go (Golang) Software Engineer, Developer Tooling and Containers](https://job-boards.greenhouse.io/canonical/jobs/4857458) | 49 | 15 | -34 | Gained none · Lost Go, C++, Linux, Ubuntu |
| [Figma · AI Engineer, Internal Tools](https://boards.greenhouse.io/figma/jobs/6233043004?gh_jid=6233043004) | 3 | 7 | +4 | Gained none · Lost none |
| [Figma · Data Scientist, Marketing](https://boards.greenhouse.io/figma/jobs/6265726004?gh_jid=6265726004) | 8 | 25 | +17 | Gained SQL, Analytics · Lost none |
| [Figma · PhD Intern, AI Applied Scientist (2027)](https://boards.greenhouse.io/figma/jobs/6207801004?gh_jid=6207801004) | 9 | 17 | +8 | Gained Figma · Lost none |
| [Figma · PhD Intern, Data Science (2027)](https://boards.greenhouse.io/figma/jobs/6200626004?gh_jid=6200626004) | 11 | 26 | +15 | Gained SQL, Analytics · Lost none |
| [Figma · Product Design Intern (2027)](https://boards.greenhouse.io/figma/jobs/6180005004?gh_jid=6180005004) | 2 | 50 | +48 | Gained Design systems · Lost none |
| [Figma · Software Engineer - Full Stack](https://boards.greenhouse.io/figma/jobs/5691911004?gh_jid=5691911004) | 13 | 19 | +6 | Gained TypeScript, React, PostgreSQL · Lost Go, C++ |
| [Figma · Software Engineer Intern (Summer 2027)](https://boards.greenhouse.io/figma/jobs/6143238004?gh_jid=6143238004) | 13 | 13 | 0 | Gained JavaScript · Lost C++ |
| [Stripe · Backend/API Engineer, Money as a Service](https://stripe.com/jobs/search?gh_jid=6176758) | 20 | 6 | -14 | Gained Accessibility · Lost Docker, Kubernetes, Cloud |
| [Stripe · Backend Engineer, Datalake](https://stripe.com/jobs/search?gh_jid=8318745) | 17 | 3 | -14 | Gained none · Lost Cloud |
| [Grafana Labs · Senior Backend Engineer - Databases - Analytics /  Canada /  Remote](https://job-boards.greenhouse.io/grafanalabs/jobs/6209461004) | 24 | 11 | -13 | Gained Analytics · Lost Go, C++, Cloud, Distributed systems |
| [Grafana Labs · Senior FullStack Engineer - Grafana Catalog /  Canada/  Remote](https://job-boards.greenhouse.io/grafanalabs/jobs/6226998004) | 18 | 12 | -6 | Gained TypeScript, React · Lost Go, Kubernetes, Cloud |
| [Elastic · Senior Full Stack Engineer - Observability](https://jobs.elastic.co/jobs?gh_jid=8446448&gh_jid=8446448) | 5 | 14 | +9 | Gained TypeScript, Analytics · Lost Go |

## Evidence by job

Full text and factor breakdowns are saved locally in the ignored evaluation cache. The digest identifies the normalized posting used for each score.

### Canonical · Associate Linux Support Engineer

SHA-256 `fcccf8a5656ff2ec0c257018fd4bf35611ef34017bfffeb6e99689c6af937381`

- **Systems** matched Go, C++, Linux, Ubuntu, Cloud, Networking. Missing skills — JavaScript, C, Ruby, Bash, Communication. Matched keywords — support, linux, cloud, ubuntu. Missing keywords — technical, open, source, customer, engineer, customers, desktop, issues, provide, cases, remote, expectations, communication, associate, hands, learn.
- **Web** matched JavaScript. Missing skills — Go, C, C++, Ruby, Bash, Linux, Ubuntu, Cloud, Networking, Communication. Matched keywords — none. Missing keywords — support, technical, linux, open, source, customer, engineer, customers, cloud, desktop, issues, provide, cases, remote, expectations, communication, associate, ubuntu, hands, learn.

### Canonical · C, Golang Software Engineer working on dqlite, a Raft extension for SQLite

SHA-256 `85efcba08830dd6ac5a4ac0095f6cb64e37b156b8f3c3d6c94a8382583e778fa`

- **Systems** matched Python, Go, Distributed systems. Missing skills — C, SQLite, Testing, Communication. Matched keywords — distributed, systems, golang. Missing keywords — dqlite, software, raft, sqlite, focus, database, library, available, design, implement, development, issues, tests, programming, engineer, extension, developer.
- **Web** matched Python. Missing skills — Go, C, SQLite, Distributed systems, Testing, Communication. Matched keywords — design, systems. Missing keywords — dqlite, software, raft, sqlite, focus, distributed, database, library, available, implement, development, issues, tests, programming, golang, engineer, extension, developer.

### Canonical · Containerization & Virtualisation Engineer

SHA-256 `48afa8a18a650e4ae242b805163beae9c345c4f6b478b9d9ecb0a1fbf270b1f7`

- **Systems** matched Python, Go, C++, Linux, Ubuntu, Docker, Kubernetes, Cloud, Networking. Missing skills — C, Rust, Rails, REST, APIs, Data science, Security, Communication. Matched keywords — cloud, docker, ubuntu, networking. Missing keywords — security, open, source, software, container, very, engineering, kernel, system, performance, level, high, code, virtualisation, technology, rust.
- **Web** matched Python. Missing skills — Go, C, C++, Rust, Linux, Ubuntu, Rails, REST, APIs, Data science, Docker, Kubernetes, Cloud, Networking, Security, Communication. Matched keywords — none. Missing keywords — security, open, source, software, cloud, container, very, engineering, kernel, system, performance, docker, level, high, code, virtualisation, technology, ubuntu, rust, networking.

### Canonical · C++/Rust Graphics and Windowing System Software Engineer - Mir

SHA-256 `400ecfd5ac715b7e28cee1a3fd2f8603b7458c7756082a58f12e90ad4bf06ca6`

- **Systems** matched C++, Linux, Ubuntu. Missing skills — Rust, Testing, Communication. Matched keywords — ubuntu. Missing keywords — graphics, rust, software, excellent, performance, stack, development, issues, creating, windowing, system, engineer, high, technology, window, display, spectrum, full, ecosystem.
- **Web** matched none. Missing skills — C++, Rust, Linux, Ubuntu, Testing, Communication. Matched keywords — none. Missing keywords — graphics, rust, software, excellent, performance, stack, development, issues, creating, windowing, system, engineer, high, technology, window, display, ubuntu, spectrum, full, ecosystem.

### Canonical · Distributed Systems Testing Software Engineer, Python / Go

SHA-256 `4268a0380ab061ca297c6565ea4be015ba74a21d42fa00a9947c86bf44d7e2f3`

- **Systems** matched Python, Go, Linux, Ubuntu, Kubernetes, Cloud, Distributed systems, Networking. Missing skills — Machine learning, Analytics, AWS, Azure, Terraform, CI/CD, GitHub, Testing. Matched keywords — distributed, systems, cloud, python. Missing keywords — testing, data, software, canonical, engineering, test, pipelines, engineer, applications, reporting, clouds, develop, integration, validating, juju, quality.
- **Web** matched Python, Analytics. Missing skills — Go, Linux, Ubuntu, Machine learning, AWS, Azure, Kubernetes, Cloud, Distributed systems, Terraform, CI/CD, GitHub, Testing, Networking. Matched keywords — systems, data, applications, python. Missing keywords — testing, distributed, cloud, software, canonical, engineering, test, pipelines, engineer, reporting, clouds, develop, integration, validating, juju, quality.

### Canonical · Graduate Software Engineer, Open Source and Linux, Canonical Ubuntu

SHA-256 `1dc2513088ce3be7753d8aecbfcd92801cdfcc343da666e195b22918abdabc79`

- **Systems** matched Python, Go, C++, Linux, Ubuntu, Kubernetes. Missing skills — JavaScript, Java, C, Rust, Bash, Security, Leadership. Matched keywords — linux, projects, ubuntu. Missing keywords — open, source, software, engineering, code, high, wide, business, contributions, single, career, programming, develop, another, graduate, global, both.
- **Web** matched JavaScript, Python. Missing skills — Java, Go, C, C++, Rust, Bash, Linux, Ubuntu, Kubernetes, Security, Leadership. Matched keywords — projects. Missing keywords — open, source, software, engineering, linux, code, high, wide, business, contributions, single, career, programming, develop, another, graduate, ubuntu, global, both.

### Canonical · Junior Linux Kernel Engineer - Ubuntu

SHA-256 `c6991e9546be296b8a2f4d393ad8e6447f0fff6e853fa562b1fa79f4fc41502e`

- **Systems** matched Python, Linux, Ubuntu, Cloud, Git. Missing skills — C, Rust, Bash, Data science, Testing, Security. Matched keywords — ubuntu, linux, cloud, systems, distributed. Missing keywords — kernel, engineering, platforms, software, silicon, year, operating, global, very, world, rust, delivery, junior, leading, open.
- **Web** matched Python. Missing skills — C, Rust, Bash, Linux, Ubuntu, Data science, Cloud, Git, Testing, Security. Matched keywords — systems. Missing keywords — kernel, ubuntu, linux, cloud, engineering, platforms, software, silicon, distributed, year, operating, global, very, world, rust, delivery, junior, leading, open.

### Canonical · Go (Golang) Software Engineer, Developer Tooling and Containers

SHA-256 `fe350e932793e24c6e529a59cf7505b98321b92a2e7f45681b378dc01c1fb1fa`

- **Systems** matched Python, Go, C++, Linux, Ubuntu. Missing skills — C, Machine learning. Matched keywords — containers, linux, golang, ubuntu. Missing keywords — software, developer, development, create, system, level, engineer, tooling, while, them, engineers, professional, fundamentals, making, code, senior.
- **Web** matched Python. Missing skills — Go, C, C++, Linux, Ubuntu, Machine learning. Matched keywords — none. Missing keywords — software, developer, containers, linux, development, create, system, level, golang, engineer, tooling, while, them, ubuntu, engineers, professional, fundamentals, making, code, senior.

### Figma · AI Engineer, Internal Tools

SHA-256 `426264d47249f56b1a4a0140322e2647772e6090826e168b4bd3515c79dfe7dc`

- **Systems** matched none. Missing skills — APIs, LLMs, AWS, Security, Observability. Matched keywords — systems, support. Missing keywords — enterprise, engineering, business, applications, production, internal, patterns, design, calling, frameworks, data, solutions, observability, security, authentication, building, directly, finance.
- **Web** matched none. Missing skills — APIs, LLMs, AWS, Security, Observability. Matched keywords — systems, applications, design, data. Missing keywords — enterprise, engineering, business, production, internal, patterns, calling, frameworks, solutions, observability, security, authentication, building, directly, finance, support.

### Figma · Data Scientist, Marketing

SHA-256 `24ad1c266bd3acdf828f5816bc2a8bc6981a46cf49123d4fc6fe2f58f612189c`

- **Systems** matched Python. Missing skills — SQL, R, Data science, Analytics, Communication. Matched keywords — none. Missing keywords — marketing, data, business, customer, decisions, identify, opportunities, analytical, measurement, shape, strategy, growth, influence, grow, leaders, develop, campaigns, acquisition, self, serve.
- **Web** matched Python, SQL, Analytics. Missing skills — R, Data science, Communication. Matched keywords — data. Missing keywords — marketing, business, customer, decisions, identify, opportunities, analytical, measurement, shape, strategy, growth, influence, grow, leaders, develop, campaigns, acquisition, self, serve.

### Figma · PhD Intern, AI Applied Scientist (2027)

SHA-256 `578f2d5b8b4735a589c4a4e4163c88685cd710b1d947e9c50be8dd1743136788`

- **Systems** matched Python. Missing skills — Figma, Machine learning, PyTorch, TensorFlow, GitHub. Matched keywords — computer. Missing keywords — machine, learning, applied, research, current, models, language, industry, solutions, points, past, excited, intern, scientist, drive, fundamental, generative, cases, mind.
- **Web** matched Figma, Python. Missing skills — Machine learning, PyTorch, TensorFlow, GitHub. Matched keywords — computer. Missing keywords — machine, learning, applied, research, current, models, language, industry, solutions, points, past, excited, intern, scientist, drive, fundamental, generative, cases, mind.

### Figma · PhD Intern, Data Science (2027)

SHA-256 `48ef1cc51c6f0bc484c2e397a08efc2b08bf752124020c78ea4fe74cd647ef41`

- **Systems** matched Python. Missing skills — SQL, R, Statistics, Machine learning, LLMs, Data science, Analytics. Matched keywords — science, computer. Missing keywords — research, data, technical, applied, business, user, machine, learning, recommendations, ambiguous, platform, design, clearly, internship, statistics, demonstrated, causal, inference.
- **Web** matched Python, SQL, Analytics. Missing skills — R, Statistics, Machine learning, LLMs, Data science. Matched keywords — data, science, design, computer. Missing keywords — research, technical, applied, business, user, machine, learning, recommendations, ambiguous, platform, clearly, internship, statistics, demonstrated, causal, inference.

### Figma · Product Design Intern (2027)

SHA-256 `9ae34412ce7537130289adfbad32f6066e54ecc91ceb1d644b52b82a6a682f99`

- **Systems** matched none. Missing skills — Design systems. Matched keywords — systems. Missing keywords — design, early, career, learn, features, high, demonstrated, visual, interest, tools, week, excited, intern, start, finish, impactful, ship, quickly, collaborate.
- **Web** matched Design systems. Missing skills — none. Matched keywords — design, systems. Missing keywords — early, career, learn, features, high, demonstrated, visual, interest, tools, week, excited, intern, start, finish, impactful, ship, quickly, collaborate.

### Figma · Software Engineer - Full Stack

SHA-256 `865fb588964175f0bc9c533067519c9b56f296e3c78ccb7cc6c9bd6888a86a33`

- **Systems** matched Python, Go, C++. Missing skills — TypeScript, React, UI, Ruby, APIs, PostgreSQL, GitHub, Testing, Security, Observability, Communication. Matched keywords — systems, projects. Missing keywords — design, stack, scalable, user, engineering, full, quality, polished, front, back, contribute, development, craft, performance, technical, cross, functional, culture.
- **Web** matched TypeScript, React, Python, PostgreSQL. Missing skills — UI, Go, C++, Ruby, APIs, GitHub, Testing, Security, Observability, Communication. Matched keywords — design, systems, projects. Missing keywords — stack, scalable, user, engineering, full, quality, polished, front, back, contribute, development, craft, performance, technical, cross, functional, culture.

### Figma · Software Engineer Intern (Summer 2027)

SHA-256 `b2c444e1dd57858e13660e1be5042e04b15d2854de268a998692dea8a135db15`

- **Systems** matched Python, C++. Missing skills — JavaScript, UI, Java, GitHub, Algorithms, Data structures. Matched keywords — projects. Missing keywords — excited, code, engineer, intern, align, features, infrastructure, feedback, past, smart, learn, grow, software, summer, fully, embedded, onto, engineering, contribute.
- **Web** matched JavaScript, Python. Missing skills — UI, Java, C++, GitHub, Algorithms, Data structures. Matched keywords — projects. Missing keywords — excited, code, engineer, intern, align, features, infrastructure, feedback, past, smart, learn, grow, software, summer, fully, embedded, onto, engineering, contribute.

### Stripe · Backend/API Engineer, Money as a Service

SHA-256 `12ae521dee06ef962584baeb04c235fa57c0bb544ce7fd7476c9be5318992f6f`

- **Systems** matched Docker, Kubernetes, Cloud. Missing skills — Accessibility, GraphQL, APIs, AWS, Communication. Matched keywords — services. Missing keywords — money, scale, service, global, movement, financial, infrastructure, platform, maas, users, large, requirements, backend, note, stack, please, businesses, enterprises, most.
- **Web** matched Accessibility. Missing skills — GraphQL, APIs, AWS, Docker, Kubernetes, Cloud, Communication. Matched keywords — none. Missing keywords — money, scale, service, global, movement, services, financial, infrastructure, platform, maas, users, large, requirements, backend, note, stack, please, businesses, enterprises, most.

### Stripe · Backend Engineer, Datalake

SHA-256 `0a9fd4a958504c6098e626abfca8187da9a954bcc7ce1a970ad315bd1a2f7302`

- **Systems** matched Cloud. Missing skills — APIs, Spark. Matched keywords — systems. Missing keywords — data, infrastructure, high, datalake, financial, tools, engineers, software, user, requirements, businesses, millions, most, builds, maintains, platforms, analyze, stripe, access.
- **Web** matched none. Missing skills — APIs, Spark, Cloud. Matched keywords — data, systems. Missing keywords — infrastructure, high, datalake, financial, tools, engineers, software, user, requirements, businesses, millions, most, builds, maintains, platforms, analyze, stripe, access.

### Grafana Labs · Senior Backend Engineer - Databases - Analytics | Canada | Remote

SHA-256 `1b0ac697c512b6af4796ea3263fa4bbe4db333bd08c6dc63da729da3190e53f7`

- **Systems** matched Go, C++, Cloud, Distributed systems. Missing skills — Rust, APIs, Analytics, AWS, GCP, Azure, Observability, Communication. Matched keywords — cloud, systems. Missing keywords — data, observability, database, agents, building, system, understand, tools, ownership, remote, open, collaborative, initiative, storage, production, query, engineering, solutions.
- **Web** matched Analytics. Missing skills — Go, C++, Rust, APIs, AWS, GCP, Azure, Cloud, Distributed systems, Observability, Communication. Matched keywords — data, systems. Missing keywords — observability, database, agents, building, system, understand, tools, ownership, remote, cloud, open, collaborative, initiative, storage, production, query, engineering, solutions.

### Grafana Labs · Senior FullStack Engineer - Grafana Catalog | Canada| Remote

SHA-256 `60367d479e991c6d0941ec3fab5ed16bb0744ca2f19a620201b453502f5ed65c`

- **Systems** matched Go, Kubernetes, Cloud. Missing skills — TypeScript, React, Microservices, Security, Observability, Grafana, Communication, Leadership. Matched keywords — cloud, built. Missing keywords — plugin, plugins, catalog, remote, open, users, source, every, process, partners, culture, driven, them, developers, marketplace, review, developer, canada.
- **Web** matched TypeScript, React. Missing skills — Go, Kubernetes, Cloud, Microservices, Security, Observability, Grafana, Communication, Leadership. Matched keywords — built. Missing keywords — plugin, plugins, catalog, remote, cloud, open, users, source, every, process, partners, culture, driven, them, developers, marketplace, review, developer, canada.

### Elastic · Senior Full Stack Engineer - Observability

SHA-256 `182870bd25613c76aa81daba7278ad9e3d9809f89a34ba87dd53969acf55c8ab`

- **Systems** matched Go. Missing skills — TypeScript, Node.js, UI, APIs, Analytics, Testing, Observability, Communication. Matched keywords — none. Missing keywords — ensure, system, code, full, stack, observability, design, kibana, analytics, architecture, performance, functional, solid, implement, features, user, backend, synthetic, monitoring, existing.
- **Web** matched TypeScript, Analytics. Missing skills — Node.js, UI, Go, APIs, Testing, Observability, Communication. Matched keywords — design, analytics. Missing keywords — ensure, system, code, full, stack, observability, kibana, architecture, performance, functional, solid, implement, features, user, backend, synthetic, monitoring, existing.
