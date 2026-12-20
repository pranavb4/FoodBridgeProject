# Implementation briefing for presentation

- React calls the Express API using a shared fetch helper, passing a bearer JWT after login.
- Express authentication middleware validates the token and looks up the user; role checks are server-side, not just hidden UI buttons.
- Mongoose models map collections and ObjectId references. Donation includes request and inspection state; reward has a unique donation reference.
- The pure policy module is independently testable and rejects unsafe/incomplete input. It also defines allowed state transitions and the simulated reward rule.
- Conditional MongoDB updates include the old state and applicable cutoff. For uncollected listings, both pickup and consumption must be in the future. After collection, only the consumption cutoff applies. This means only one concurrent claim can succeed and a late pickup cannot slip through a stale screen.
- Distribution uses a MongoDB transaction: the campaign balance change, reward creation and donation status either commit together or roll back together. Integer paise avoids floating-point currency errors.
- Prepared/packed time and consume-before fields are not proof of safe food. The independent physical check is recorded by NGO staff; no certification is made.
- Environment variables keep database credentials and JWT secret outside the repository.
- In production the React build is served by the same Express service, avoiding two separate deploys.
- Git commits are grouped by feature, starting with scaffold, then models, authentication, donation workflow, sponsorship, frontend, and tests.

## Rubric mapping

| Evaluation | Evidence |
|---|---|
| 25% implementation | MERN, REST APIs, four roles, MongoDB transactions |
| 20% maintainability | Modular client/server, reusable policy and UI components |
| 15% problem solving | Eligibility, expiry, inspection, atomic claiming, sponsor funding |
| 15% AI usage | Code0 design review and verification in docs/AI_DEVELOPMENT.md |
| 10% testing | Executed policy tests, pending integration and browser QA |
| 10% Git and documentation | Feature commits, README, demo and deployment guide; public push pending |
| 5% independent understanding | Explain request lifecycle, auth, schemas, testing and limitations |
