# FoodBridge

**[Open FoodBridge](https://foodbridge-n2bb.onrender.com/)** · [Screenshots](#screenshots) · [Local setup](#setup) · [Demo walkthrough](docs/DEMO.md) · [CI results](https://github.com/pranavb4/FoodBridgeProject/actions/runs/50647680429)

FoodBridge helps restaurants and households share unserved surplus food with nearby NGOs. Donors post available portions and pickup deadlines. NGOs inspect the food, verify the handover with a one-time code and record how many servings they distributed.

Sponsors fund **simulated rewards** for verified donations. FoodBridge is a MERN prototype. It does not process real payments or certify food safety.

**Trying the live app?** Create an account to get started. Donors and NGOs need admin approval before they can participate. The sample logins in [Setup](#setup) work only in a locally seeded development environment.

## Screenshots

The screenshots show the production build with sample data for signed-in views.

### Donor dashboard

![Donor overview with lifetime totals, OTP-verified pickups, weekly servings and recent donations](docs/screenshots/donor.png)

### Sign-in and registration

| Sign in | Create an account |
| --- | --- |
| ![FoodBridge sign-in page](docs/screenshots/login.png) | ![Registration form with account type and city](docs/screenshots/signup.png) |

### Mobile workflow

| NGO overview | Find a donation | Post a donation |
| --- | --- | --- |
| ![NGO impact dashboard](docs/screenshots/mobile.png) | ![NGO listings with city and deadline filters](docs/screenshots/list.png) | ![Donor form with portions and pickup times](docs/screenshots/form.png) |

## Short demonstration

A donor offers 12 servings of rice. An NGO requests the batch, completes the inspection and enters the donor’s pickup code. If the NGO distributes 11 servings, the dashboard counts **11 servings**. With sufficient funding and allowance, the donor earns **₹110 in simulated credit**.

Follow the [four-role walkthrough](docs/DEMO.md) to reproduce the example locally.

## Problem and features

Restaurants and households may have surplus food, while NGOs need reliable donations. Simply listing surplus does not necessarily motivate repeat participation. FoodBridge combines a time-sensitive donation workflow, safety records, and simulated sponsorship incentives.

| Role | Features |
| --- | --- |
| Donor | Register, post/edit eligible food, accept/decline an NGO request, cancel, review rewards |
| NGO | Filter by pickup city and status, sort by earliest pickup or newest, request food, inspect and collect, reject, record distribution |
| Sponsor | Create simulated sponsorship budgets, see remaining funds and reward records |
| Admin | Review donor/NGO account details, approve/revoke access, review suspected duplicate rewards |

- JWT authentication with bcrypt password hashing and server-side role permission checks.
- Food information, quantities, preparation/packing timestamps, separate pickup and consumption deadlines, storage assurances, allergens and measured holding temperature.
- Validated lifecycle, atomic claim and status updates, expiry detection, inspection and final distribution checks. Uncollected food expires at its pickup cutoff; collected food must be distributed before its consumption deadline.
- Integer-paise reward ledger with one reward per donation. Simulated ₹10 per actual serving, capped at 30 servings per donation; eligible funding is allocated from the oldest single sponsorship with sufficient balance. No allocation if no campaign can cover the entire amount.
- React dashboards, search and filtering, status history, and responsive layout.

### Reward eligibility and duplicate review

The simulated allowance defaults to INR 500 per donor per calendar day in India. The server accepts an optional whole-rupee DAILY_REWARD_RUPEES setting. Donors can check their remaining allowance under Rewards. With INR 350 already credited, a 30-serving donation earns at most INR 150. Unverified donors receive no credits. A donor-level write inside the MongoDB transaction serializes competing payouts.

When a donor has already distributed food with the same normalized name and preparation minute, the next distribution completes with its reward pending. Admins compare the two records under Review rewards and enter a reason. Approval uses the allowance on the decision date. If no credit is possible, approval leaves the item pending. Denial closes it without a payment. Only admins can see decision reasons. The queue shows the oldest 50 pending records.

### Accounts, local matching and admin reports

- Profile lets all roles edit their name and city. Donors and NGOs must finish active donations before renaming. A new name requires reapproval. City changes affect future matches and leave existing listings unchanged. Changing the password requires the current one and expires earlier sessions.
- Local matches compares the whole profile city, ignoring case and extra whitespace. Verified donors see up to 50 verified NGO names and cities. Verified NGOs can request the first 50 open local pickups ordered by deadline. Matching uses no GPS or travel distance.
- Reports shows admins the latest 500 donation history and verification events combined. Verification logging starts with this release. Activity and donation CSVs each cover up to 500 records, with UTC timestamps. Donations are ordered by creation date and reward values are simulated INR. Treat exports as private because they contain names and activity notes.

### Impact dashboard

Overview counts food rescued in servings confirmed by NGOs. The chart shows today and the previous six calendar days in IST, including zero days. Lifetime OTP pickups count completed handovers even if the food was later rejected. Only distributed batches contribute servings and recorded simulated rewards. Donors see their listings and NGOs see assigned donations. Admins and sponsors see platform activity. The sponsor balance is personal. Statistics cover all matching records, including those beyond the 500-listing view.

### Pickup verification

When the donor accepts a request, FoodBridge issues a six-digit code for that donation and NGO. The donor opens Show pickup code and shares it in person at handover. The assigned NGO completes the inspection, enters the code and selects Verify code & collect. Rejection remains possible without a code.

The code expires after 15 minutes or at the pickup cutoff, whichever comes first. Five wrong six-digit guesses lock it. The donor can generate a replacement before the cutoff, including for older accepted listings. The server derives the code from a random per-acceptance value and the server secret. A conditional database write consumes it and records pickupVerifiedAt. Never include real pickup codes in screenshots.

Only verified pickups qualify for new simulated rewards. Food already collected before this update can still be marked distributed without new credits. A shared code cannot independently establish physical presence or food quality.

### Food and inspection photos

Donors may attach one optional food photo when creating a listing. Verified NGOs may add one inspection photo on collection or rejection. Open a donation card to view the photos. Admins can view both. The donor and eligible verified NGOs can view the food photo. Inspection evidence is restricted to admins and the assigned verified NGO. Sponsors have no photo access. Photos cannot establish safety or replace inspection.

The browser accepts JPEG, PNG and WebP up to 8 MB, reduces the longest side to 850 pixels and submits PNG. The server checks the PNG structure and decompressed size and rebuilds the image without ancillary metadata. The processed limit is 3 MB per photo. Photos cannot be replaced or removed after submission in this version.

MongoDB storage is enabled by default. For optional Cloudinary storage, set PHOTO_STORAGE=cloudinary and provide CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET only in the server environment. Restart the server. New photos use authenticated Cloudinary storage. Existing MongoDB photos continue to work. Keep the original cloud credentials available to read existing cloud photos. Cloudinary transport was tested with mocked responses. Test actual uploads and retrieval with non-sensitive images before deploying. Interrupted cloud writes may leave orphan assets that need manual cleanup.

### Notifications

The donor and NGO bell shows the latest 50 delivered updates. Open an item to mark it read and view the donation, or mark all shown items as read. Listings outside your current access or the 500-record list display an unavailable message. The app refreshes alerts every 30 seconds while visible and on opening the inbox.

Requests, decisions, withdrawals, cancellations, collection, inspection rejection and distribution trigger updates for the other participant. A funded distribution includes the simulated reward amount. Acceptance schedules a reminder for both participants 15 minutes before pickup, or immediately for a shorter window. Only active accepted pickups show reminders. Existing events before this update are not backfilled. No email, SMS or background push service is used.

### Finding donations

NGOs can open Donations and choose their city or browse all cities. Upcoming pickups appear first by default. Newest first restores the original listing order. The city selector uses exact city names after normalizing case and spacing, so Panvel and New Panvel remain separate. The filters operate on up to 500 loaded donations. Refresh to update the list as deadlines pass.

## Technology

MongoDB / MongoDB Atlas, Mongoose, Express 5, Node.js 22+, React 19, Vite, Lucide React, CSS, JWT, bcryptjs, Helmet, CORS, express-rate-limit, Node test runner. No paid APIs are required for the prototype.

## Architecture

```mermaid
flowchart LR
  U[Donor / NGO / Sponsor / Admin] --> R[React + Vite]
  R -->|REST JSON / JWT| E[Express API]
  E --> M[Auth middleware]
  M --> D[Domain policies + route handlers]
  D --> DB[(MongoDB Atlas)]
```

```mermaid
stateDiagram-v2
    Available --> Requested
    Requested --> Accepted
    Requested --> Available: Donor declines or NGO withdraws
    Available --> Cancelled
    Requested --> Cancelled
    Accepted --> Cancelled
    Accepted --> Collected: Inspection and pickup code
    Accepted --> Rejected
    Collected --> Rejected
    Collected --> Distributed: Final check
    Available --> Expired
    Requested --> Expired
    Accepted --> Expired
    Collected --> Expired
```

```
FoodBridge/
  client/
    src/
      components/        Reusable UI and workflow forms
      pages/             Authentication and dashboards
      api.js             Shared fetch/error wrapper
      main.jsx           Session and root rendering
      styles.css         Responsive design
  server/
    src/
      domain/            Pure business and validation rules
      middleware/        JWT and authorisation
      models/            Mongoose schemas and indexes
      routes/            Auth, donations and platform APIs
      app.js             Express configuration and errors
      index.js           Database connection and startup
      seed.js            Admin and optional local demo setup
    test/                Unit and optional database integration tests
    .env.example
  docs/                  Demo, development notes and test plan
  .github/workflows/     CI
  render.yaml            Deployment blueprint
```

Collections: User, Donation (includes request, inspections and history), Sponsorship, Reward. Donation references donor and assigned NGO. Reward references exactly one donation, donor and sponsorship. Distribution and reward allocation happen in one MongoDB transaction, so a failed allocation write does not leave partial records.

## Setup

Prerequisites: Node.js 22+, npm, and a MongoDB Atlas cluster (or a MongoDB replica set). A standalone local MongoDB instance does not support the distribution transaction.

1. Open a terminal in the repository root.
2. Run:

   ```powershell
   npm ci
   if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
   ```

3. Configure **server/.env** privately:
   - MONGODB_URI: Atlas connection string pointing to the FoodBridge database; URL-encode special characters in the DB password.
   - JWT_SECRET: random secret of at least 32 characters; generate one via `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
   - ADMIN_EMAIL / ADMIN_PASSWORD: your chosen admin email and strong password (12+ characters).
   - PORT: 5000 in local development; CLIENT_ORIGIN: http://localhost:5173.

   Atlas requires a database user and an allowed IP address. Use a database user with appropriate access, and allow only the relevant local or hosting provider IP ranges. Never commit the URI, password, JWT secret or server/.env.

4. Create the first admin:

   ```powershell
   npm run seed
   ```

   Optional LOCAL-ONLY demo accounts and sample data (do not use on a public deployment):

   ```powershell
   npm run seed -w server -- --demo
   ```

   Local demo logins: donor@foodbridge.test, ngo@foodbridge.test, sponsor@foodbridge.test; password DemoOnly123! (only after optional seed, isolated local demo).

5. Run the app:

   ```powershell
   npm run dev
   ```

   Open http://localhost:5173. API readiness: http://localhost:5000/api/health.

## Production build and deployment

```powershell
npm run build
npm start
```

The Express server serves the built React assets from client/dist, making a single web service deployment possible. View http://localhost:5000 after building.

Use the [deployment checklist](docs/DEPLOYMENT.md) after CI passes. The Render blueprint runs one free Node service with a private JWT secret, a MongoDB URI supplied privately, and same-origin browser requests. Configure CLIENT_ORIGIN only for a separate frontend.

References: [Render Node/Express deployment](https://render.com/docs/deploy-node-express-app), [MongoDB Atlas connection](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/).

## API reference (all protected except health, register and login)

| Method | Path | Purpose |
|---|---|---|
| GET | /api/health | Service readiness |
| POST | /api/auth/register | Create donor/NGO/sponsor |
| POST | /api/auth/login | Sign in |
| GET | /api/auth/me | Current user |
| PATCH | /api/auth/me | Edit name and city |
| PATCH | /api/auth/password | Send currentPassword and newPassword to get a fresh session |
| GET | /api/matches | Verified donor or NGO city matches |
| GET | /api/admin/activity | Admin event and donation reports |
| GET | /api/donations/:id/photos/:kind | Protected PNG for food or inspection |
| GET | /api/donations | Role-scoped list |
| POST | /api/donations | New donor listing |
| PATCH | /api/donations/:id | Edit available donor listing |
| POST | /api/donations/:id/pickup-code | Verified owning donor sends {} to reveal or {"renew":true} to replace |
| POST | /api/donations/:id/action | request, withdraw, accept, decline, cancel, collect, reject, distribute |
| GET | /api/notifications | Latest 50 delivered alerts for the signed-in donor or NGO |
| PATCH | /api/notifications/read | Mark selected own notifications read with a JSON array named ids |
| GET | /api/stats | Dashboard summary |
| GET/POST | /api/sponsorships | List/create demo campaigns |
| GET | /api/rewards | Donor/admin reward records |
| GET | /api/admin/reviews | List pending reward reviews |
| PATCH | /api/admin/reviews/:id | Record Approved or Denied in decision with a required reason |
| GET | /api/admin/users | Admin registration review |
| PATCH | /api/admin/users/:id/verify | Admin status update with reviewed name and verified boolean |

An NGO can withdraw its own pending request before the pickup cutoff. Withdrawal makes the donation available again and records the event in its history. For withdraw, accept and decline, include the listing's exact ISO requestAt value in the JSON body. A stale or missing timestamp returns HTTP 409. Refresh the listing before retrying.

Authorization header: Bearer <JWT>. Errors use a consistent JSON message (400 invalid input, 401 incorrect/expired session, 403 permission denied, 404 not found, 409 conflict, 500 unexpected server error).

## Testing

```powershell
npm test
```

[GitHub Actions run](https://github.com/pranavb4/FoodBridgeProject/actions/runs/50647680429) passed **67 of 67 tests** on commit [d273cca](https://github.com/pranavb4/FoodBridgeProject/commit/d273cca2208cbe99210b55092d28dab1fc097fc9). The run built the React app, tested all four roles against an isolated MongoDB replica set and reported zero production dependency vulnerabilities.

The [live health endpoint](https://foodbridge-n2bb.onrender.com/api/health) returned `{"status":"ok"}`. The sign-in page loaded and the account and admin endpoints rejected signed-out requests. The full donation workflow was exercised in CI. A complete signed-in production walkthrough remains unverified.

After installing dependencies, run the integration test on a dedicated **test-only Atlas cluster/user** with permission to create and drop the randomly named foodbridge_test_* database. Set MONGODB_TEST_URI in your terminal environment (not in source), then run npm test. The integration test validates account approval, role checks, invalid input, claiming, inspection, distribution, reward and funding balances, and the duplicate distribution guard. It is intentionally isolated from production data.

See [test plan](docs/TESTING.md) for manual workflows.

## AI development experience

ChatGPT/Codex was used during this implementation for:
1. Breaking the requirements into role-based application architecture and database relationships.
2. Implementing safety validation, transitions and role-protected Express APIs.
3. Building reusable React forms and dashboard views.
4. Designing policy tests and a MongoDB workflow integration test.
5. Preparing setup, deployment and Git milestone documentation.

I used **Code0 in VS Code** for three design reviews within one chat. I checked its suggestions against the implementation and tests.

1. Prevent stale approvals when another NGO replaces a withdrawn request.
2. Match whole city names so Panvel and New Panvel stay distinct.
3. Identify edge cases for missing values, whitespace and exact pickup deadlines.

See the [AI development log](docs/AI_DEVELOPMENT.md) for the feedback, decisions and checks.

## Known limitations

- Educational prototype; it does not certify food safety or verify a real FSSAI licence. Trained personnel, food-specific procedures, donor/NGO regulatory checks, transport, traceability and independent compliance review are required before real use.
- The conservative demo rule limits cooked food to two hours from preparation, with holding checks. This is not a universal legal or scientific safe-consumption guarantee. Packaged food deadline depends on accurate use-by information, verified physically.
- Sponsors and rewards are simulated. No payment processing, withdrawals, actual funds, or financial eligibility commitments.
- Donations are whole listings, not partial requests. A declined request is recorded as a status change; no separate competing-request database.
- Expiry is enforced during list/action requests and on conditional updates, not by a background scheduler. Older listings without a separate pickup deadline fall back to their consumption deadline until edited; new or edited listings must provide a strictly earlier pickup cutoff.
- Duplicate matching is a heuristic. Legitimate batches may coincide, and changed names or preparation times can evade matching. Each reward uses a single campaign.
- Admin approval is manual; external registration verification, maps, email reminders, pagination beyond 500 records and advanced reporting are future work.

## Safety references

FSSAI's [Recovery and Distribution of Surplus Food Regulations, 2019](https://www.fssai.gov.in/docs/food-law/regulations/Gazette_Notification_Surplus_Food_06_08_2019.pdf) informs the general donation handling, labelling and recordkeeping considerations. The app's sample policy is not a certification or a substitute for trained inspection.
