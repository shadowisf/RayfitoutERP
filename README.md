# 🏗️ Ray Maestro (Rayfitout ERP)

Ray Maestro is the in-house ERP built for Rayfitout, a fit-out contractor. It runs the company's procurement chain from start to finish: a site team asks for materials, a quantity surveyor checks the request against the project's bill of quantities, procurement collects quotations, a manager approves the price, purchase orders go out, finance records payments, the store receives the delivery, quality control checks it, and it ends up in stock. Around that it keeps projects and their BOQs, suppliers and subcontractors, inventory, payments and finance dashboards in one place.

Staff sign in with their company account. Their role decides which dashboard they see, which menu items they get, and which actions they can take on a request.

<br>

## How it works

### Requests

Everything starts as a request in the **Procurement Tracker** (`/mr`), shown as a kanban board or a table. There are three kinds:

| Kind                      | Used for                                   |
| ------------------------- | ------------------------------------------ |
| **Material request (MR)** | Buying materials for a project             |
| **Job order (JO)**        | Work given to a subcontractor              |
| **Payment request (PR)**  | Asking for a payment that isn't a purchase |

Each request moves through stages. Every move is written to a progress log, so each request has a full timeline of who did what and when.

```
MR:  Draft ─► QS Review ─► Quotations ─► QS Price Check ─► Manager Price Approval ─► LPO & Invoice
                                                                                         │
                     one LPO per supplier ◄──────────────── Segregation ◄────────────────┘
                            │
                            └─► Awaiting Delivery ─► QC Check ─► Stock Entry ─► Completed

JO:  Draft ─► Quotations ─► Price Approval ─► LPO & Invoice
PR:  Draft ─► QS Review ─► Manager Approval ─► Payment
```

- **Segregation:** after LPO & Invoice, procurement splits the request into one purchase order (LPO) per supplier. Each LPO then moves on its own.
- **Stock transfer:** if an item is already in stock, the storekeeper can transfer or issue it instead of buying it.
- **Rejections** (request rejected, price rejected, payment rejected, failed QC) roll the request back to the last valid stage so it can be fixed and sent again.

Requests have comments with **@mentions** of a person or a whole department, file attachments, and a **notification** bell that checks for news every 5 seconds and can also show browser notifications.

### By role

A user's role comes from the `custom:role` attribute on their Cognito account. It's matched to a department in the database, and the department ID drives what they see.

| Role                        | What they do                                                                                                                                          |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Department** (site teams) | Create MRs and JOs, pick items from the material database or the project BOQ, add brands, specs and attachments, submit for QS review.                |
| **Quantity Surveyor**       | Review quantities against the BOQ, edit quantities, replace materials, check prices, and submit for approval.                                         |
| **Manager**                 | Approve or reject requests and prices, send requests for quotations, approve JO prices. Manages projects and BOQs, and sees the Finances pages.       |
| **Procurement**             | Collect supplier and subcontractor quotations, send RFQs for job orders, issue, edit and upload signed LPOs, upload invoices, raise payment requests. |
| **Finance**                 | Record or reject payments (one at a time or in bulk) and release LPOs for delivery. Has a finance dashboard.                                          |
| **Storekeeper**             | Create GRNs (goods received notes), handle delivery notes, transfer and issue stock, add received items to stock, and complete requests.              |
| **Quality Control**         | Run a QC checklist on delivered items, then send them to stock entry or back to procurement for a resolution.                                         |

The sidebar only shows the sections a role needs:

| Section                  | Shown to                                             |
| ------------------------ | ---------------------------------------------------- |
| Dashboard                | Everyone (each role has its own widgets)             |
| Procurement Tracker      | Everyone                                             |
| Projects                 | Manager, Quantity Surveyor, Finance                  |
| Payments                 | Manager, Quantity Surveyor, Procurement, Finance     |
| Finances                 | Manager                                              |
| Vendors & Subcontractors | Manager, Quantity Surveyor, Storekeeper, Procurement |
| Inventory                | Manager, Quantity Surveyor, Storekeeper              |

On a phone, the sidebar shows only the Dashboard and the Procurement Tracker.

### Other parts

| Page                         | What's there                                                                                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dashboard**                | Widgets per role: active, pending and late requests, time spent per stage, outstanding payables, spend by project, vendor and material, price trends. |
| **Projects**                 | Project details, attachments, the project's requests, and its finances. Each project has BOQs.                                                        |
| **BOQ editor**               | Categories, subcategories, items and locations. Drag to reorder, duplicate, create revisions, merge BOQs, mark one as primary, export to PDF.         |
| **Payments**                 | Cash payments per request, and credit accounts per supplier and per subcontractor.                                                                    |
| **Finances**                 | Spending by material, by vendor, and every transaction, with date and vendor-type filters.                                                            |
| **Vendors & Subcontractors** | Supplier and subcontractor records: contact person, bank details, TRN certificate, their LPOs and job orders.                                         |
| **Inventory**                | Items, batches, stock per location, transfers and issues, stock history charts, QR code labels, delivery notes and packing lists as PDF, archive.     |
| **Settings → Material**      | The material database: predefined items, categories, several named databases, import from Excel, a change log and an archive.                         |
| **Search**                   | One search across requests, request lines, LPOs, BOQs, projects, inventory, stock transactions, suppliers and attached documents.                     |

Most documents can be downloaded as PDFs: MRs, JOs, LPOs, GRNs, delivery notes, BOQs and inventory lists.

> The **Resolution Center** (`/resolution`) for items that fail QC (return and refund, replace, accept conditionally, scrap) is built but its sidebar link and badge are switched off for now.

<br>

## Tech stack

| Part     | What                                                                                                  |
| -------- | ----------------------------------------------------------------------------------------------------- |
| Frontend | Next.js 16 (App Router), React 19 with the React Compiler, SCSS                                       |
| Backend  | Next.js route handlers under `src/app/api`                                                            |
| Database | MySQL, through `mysql2`                                                                               |
| Auth     | Amazon Cognito (`amazon-cognito-identity-js` in the browser, AWS SDK on the server to list users)     |
| Files    | Amazon S3                                                                                             |
| Email    | Resend (only a test route uses it so far)                                                             |
| Charts   | Recharts                                                                                              |
| Other    | `@react-pdf/renderer` for PDFs, `@dnd-kit` for drag and drop, `qrcode.react`, `xlsx` for Excel import |
| Hosting  | Vercel                                                                                                |
| Tooling  | TypeScript (strict), ESLint (`eslint-config-next`)                                                    |

```
RayfitoutERP/
├─ src/
│  ├─ app/
│  │  ├─ page.tsx        # sign-in page (sends signed-in users to /dashboard)
│  │  ├─ (protected)/    # every page behind sign-in: dashboard, mr, project, payment,
│  │  │                  # finance, vendor, inventory, resolution, search, settings
│  │  ├─ api/            # route handlers, grouped by area (mr, lpo, stock, dashboard, ...)
│  │  ├─ components/     # shared UI: navbar, sidebar, notifications, comments, pickers
│  │  └─ context/        # AuthContext (session, user info, role) and RefreshContext
│  ├─ lib/
│  │  ├─ auth.ts         # Cognito sign-in, new-password challenge, session, sign-out
│  │  ├─ db.ts           # MySQL pool tuned for serverless, with retries
│  │  └─ sqlDate.ts      # checks and escapes date filters used in SQL
│  └─ constants/         # units of measure
├─ public/               # Mont font, icons, images
├─ scripts/testFuzzy.ts  # quick check of the fuzzy material-matching logic
└─ vercel.json           # daily cron
```

### How the pieces talk

```
Browser ──► Cognito (sign in, keeps the session)
   │
   └──► proxy (checks the Cognito ID token) ──► /api/* route handlers ──► MySQL
                    │
                    └──► S3 (uploads, deletes) · Cognito (user list for @mentions)
```

- Pages are client components. They call the API with `fetch` at `${NEXT_PUBLIC_BASE_URL}/api/...`. [`src/lib/apiAuth.ts`](src/lib/apiAuth.ts) adds the signed-in user's Cognito ID token to every one of those calls as `Authorization: Bearer <token>`, refreshes it before it expires, and keeps a copy in the `rf_id_token` cookie.
- [`src/proxy.ts`](src/proxy.ts) runs before every `/api` route and turns away any request without a valid token (401). A few pages are rendered on the server and fetch the API there; they pass the visitor's token along from the cookie ([`src/lib/serverAuth.ts`](src/lib/serverAuth.ts)).
- After sign-in, `AuthContext` reads the user's name, email and role from the Cognito ID token and looks up their department ID.
- `src/lib/db.ts` keeps one small pool per serverless instance (3 connections, no idle connections) and retries a query up to 3 times if MySQL briefly runs out of connections.
- Uploads go through `/api/s3`. Each file gets a random name inside a folder, and the API checks the file is really there before returning its URL.
- PDFs that include images load them through `/api/s3/getImage`, which returns them as data URLs and converts WebP to JPEG, since the PDF renderer can't read WebP.

### Data model

The MySQL schema isn't in this repo. The code expects these tables (prefix `lut_` is a lookup table, `jt_` a join table, `vw_` a view):

| Area              | Main tables                                                                                                                                                                |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requests          | `mr_headers`, `mr_lines`, `jo_lines`, `pr_lines`, `mr_header_progress_log`, `mr_line_activity_log`, `mr_comments`, `lut_mr_headers_progress`, `lut_mr_headers_departments` |
| Buying            | `suppliers`, `subcontractors`, `mr_line_supplier_quotation`, `jo_line_subcontractor_quotation`, `jo_rfqs`, `lpo`, `lpo_mr_line`, `lpo_jo_line`                             |
| Payments          | `lpo_payments`, `jo_payments`                                                                                                                                              |
| Receiving and QC  | `grn`, `grn_mr_line`, `qc_mr_line`, `qc_checkpoints`, `qc_resolution_*`                                                                                                    |
| Inventory         | `inventory`, `stocks`, `stocks_transfer_issue`, `jt_stocks_transfer_issue_inventory_item`                                                                                  |
| Projects and BOQs | `projects`, `boq_headers`, `boq_lines`, `jt_mr_lines_boq_lines`, `jt_boq_line_location`, `project_finance_entries`                                                         |
| Material database | `lut_predefined_items`, `lut_predefined_databases`, `lut_material_categories`, `lut_material_subcategories`, `lut_predefined_item_changelog`                               |
| Other             | `notification`, plus views such as `vw_mr_headers`, `vw_mr_lines`, `vw_boq_lines`, `vw_inventory`, `vw_projects`                                                           |

A few routes create their own table if it's missing (`jo_payments`, `mr_line_activity_log`).

### API

There are about 170 route handlers under `src/app/api`. Most areas have one main route (`GET`/`POST`/`PUT`/`DELETE` on `/api/<area>`) plus small read-only routes next to it named after what they return (for example `/api/mr/getMrHeaderByID`).

| Area                 | Routes | Covers                                                             |
| -------------------- | -----: | ------------------------------------------------------------------ |
| `/api/mr`            |     26 | Requests: create, edit, move between stages, logs, prices, imports |
| `/api/dashboard`     |     43 | Dashboard widgets for department, manager, procurement and finance |
| `/api/boq`           |     16 | BOQs and BOQ lines, reorder, merge, history per line               |
| `/api/stock`         |     15 | Stock, batches, transfers and issues                               |
| `/api/projects`      |     13 | Projects, attachments, finance entries, stats                      |
| `/api/payment`       |      9 | Payment lists, cash and credit payments, due dates                 |
| `/api/qc`            |      9 | QC checks, failed items, resolutions                               |
| `/api/lpo`           |      7 | Purchase orders                                                    |
| `/api/supplier`      |      7 | Suppliers, their quotations and LPOs                               |
| `/api/subcontractor` |      4 | Subcontractors, their quotations and job orders                    |
| `/api/inventory`     |      4 | Inventory items and archive                                        |
| `/api/notification`  |      4 | List, mark read, mark all read, dismiss                            |
| `/api/grn`           |      3 | Goods received notes                                               |
| `/api/jo`            |      2 | Job orders and RFQs                                                |
| `/api/pr`            |      1 | Payment request lines                                              |
| `/api/comments`      |      1 | Comments and @mentions                                             |
| `/api/search`        |      1 | Global search                                                      |
| `/api/s3`            |      2 | Upload and delete files, fetch images for PDFs                     |
| `/api/cognito`       |      1 | List users (for @mentions)                                         |
| `/api/resend`        |      1 | Test email                                                         |

### Security

- **Sign-in** is handled by Amazon Cognito. Passwords never reach this app's server or database. First-time users must set a new password (Cognito's new-password challenge).
- **The API requires sign-in.** Every `/api` request must carry the user's Cognito ID token (header or cookie). [`src/proxy.ts`](src/proxy.ts) checks its signature against the user pool's public keys, its expiry, and that it was issued by this user pool for this app client, before any route runs. The verified user is passed to routes as `x-auth-sub`, `x-auth-email`, `x-auth-name` and `x-auth-role` request headers (any the client sends are removed first). `/api/cron/*` instead requires Vercel's `Authorization: Bearer $CRON_SECRET`.
- **Cookie:** the token cookie is `SameSite=Lax` and `Secure` on HTTPS, so other sites can't make the browser send it with their requests.
- **Image proxy:** `/api/s3/getImage` only fetches `https://…amazonaws.com` URLs and doesn't follow redirects, so it can't be used to reach other or internal addresses.
- **Server secrets** (database password, AWS keys, Resend key) are only read by server code and never have the `NEXT_PUBLIC_` prefix, so they don't end up in the browser bundle. `.env*` files are ignored by git.
- **SQL:** queries pass user input as `?` placeholders. The few dashboard routes that put a date filter straight into the SQL text accept only a plain `YYYY-MM-DD` date (optionally with a time) and escape it first ([`src/lib/sqlDate.ts`](src/lib/sqlDate.ts)).
- **Comments:** mention highlighting escapes the text before showing it as HTML.
- **Uploads:** each file is saved under a random 128-bit name, so file links can't be guessed.

<br>

## Running it locally

Requires **Node 20.9+**, plus access to:

- a MySQL database with the Rayfitout schema (not included here),
- a Cognito user pool whose users have a `custom:role` attribute,
- an S3 bucket, and AWS keys allowed to list users in the pool and to put, read and delete objects in the bucket.

```bash
npm install
# create .env.local with the variables below
npm run dev        # http://localhost:3000
```

### Environment variables

Put these in `.env.local` (never commit it).

| Name                               | What                                                   | Example                   |
| ---------------------------------- | ------------------------------------------------------ | ------------------------- |
| `NEXT_PUBLIC_BASE_URL`             | Where the app runs; pages call the API at this address | `http://localhost:3000`   |
| `NEXT_PUBLIC_COGNITO_USER_POOL_ID` | Cognito user pool ID (public)                          | `<region>_<pool-id>`      |
| `NEXT_PUBLIC_COGNITO_CLIENT_ID`    | Cognito app client ID (public)                         | `<app-client-id>`         |
| `DB_HOST`                          | MySQL host                                             | `<db-host>`               |
| `DB_PORT`                          | MySQL port (default 3306)                              | `3306`                    |
| `DB_USER`                          | MySQL user                                             | `<db-user>`               |
| `DB_PASSWORD`                      | MySQL password                                         | `<db-password>`           |
| `DB_NAME`                          | MySQL database name                                    | `<db-name>`               |
| `AWS_REGION`                       | AWS region of the bucket and the user pool             | `<aws-region>`            |
| `AWS_ACCESS_KEY_ID`                | AWS access key for S3 and Cognito                      | `<aws-access-key-id>`     |
| `AWS_SECRET_ACCESS_KEY`            | AWS secret key                                         | `<aws-secret-access-key>` |
| `AWS_S3_BUCKET_NAME`               | Bucket for uploads                                     | `<bucket-name>`           |
| `RESEND_API_KEY`                   | Resend key (only the test email route uses it)         | `<resend-api-key>`        |
| `CRON_SECRET`                      | Secret Vercel Cron sends to `/api/cron/*` (optional)   | `<random-string>`         |

Uploaded files are linked by their plain S3 URL, so the bucket has to allow reading objects by URL.

### Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```

`npm run lint` currently reports many existing warnings and errors (mostly `no-explicit-any`); type checking and the build pass. There are no automated tests. `scripts/testFuzzy.ts` is a quick manual check of the fuzzy material matching (`npx ts-node scripts/testFuzzy.ts`).

<br>

## Deploying

The app is set up for Vercel: `src/lib/db.ts` is tuned for Vercel's serverless functions, and `vercel.json` adds a daily cron at midnight (UTC) that calls `/api/cron/CleanupOldMrDrafts`. That route isn't in this repo yet. When it's added, set `CRON_SECRET` in Vercel so the cron call gets past the sign-in check (Vercel sends it automatically).

Set the environment variables above in the Vercel project, then push to deploy.
