# Resume Matcher

Portions of [Resume Matcher](https://github.com/srbhr/Resume-Matcher/tree/0732f44c19febc00709c35403a86156bef369433/apps/frontend) by the Resume Matcher contributors, revision 0732f44c19febc00709c35403a86156bef369433. Distributed under the [Apache License 2.0](./LICENSE). No separate NOTICE file accompanied this revision.

The components/resume templates and styles, preview pagination, template settings, keyword matcher, skill grouping, section and change helpers are from apps/frontend. INCEPTRON adjusts import paths, replaces rich HTML with escaped plain text, supplies local utility functions, and adapts the editor data and print pipeline to Vite. The portal provides authentication, storage, model access and approvals. The upstream single-user server is not exposed.

The separate [local integration](../../../../docs/resume-matcher-desktop.md) builds both applications from the same revision. INCEPTRON's setup script adapts fonts, option contrast, routing, authenticated printing, the initial status of tailored jobs and the Windows test harness. The launcher adds student sessions, private storage, local model controls, a Qwen transport, import/export and agent pairing. The original license applies to the upstream code.
