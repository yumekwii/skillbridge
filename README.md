# SkillBridge — MMW Learning and Peer Tutoring Support System

SkillBridge is a responsive full-stack web application for MMW learning support. It uses a React/TypeScript frontend, an Express API, and PostgreSQL managed through Prisma ORM.

## Deployment target

This package is prepared for **Vercel + Prisma Postgres**:

- Vercel hosts the Vite frontend and the Express API function.
- Prisma Postgres stores application data. Create it from the Vercel Marketplace and connect it to the Vercel project.
- Prisma uses the pooled connection for application requests and the direct connection for database migrations.
- No Docker Desktop, local PostgreSQL server, or pgAdmin installation is required for this deployment path.

The Vercel Marketplace integration supplies `DATABASE_URL` (direct) and `DATABASE_URL_POOLED` (pooled). The API function is `api/[...path].mjs`; `vercel.json` provides the React Router SPA fallback for deep links.

## Requirements for local work

- Node.js 22.x
- npm 10 or later
- GitHub and Vercel accounts for deployment

## Local development

1. Extract the project and open its root folder in VS Code. The root folder must contain `package.json`.
2. Copy the environment template:

   ```powershell
   Copy-Item .env.example .env
   ```

3. In `.env`, put the direct PostgreSQL connection string in `DATABASE_URL` and the pooled connection string in `DATABASE_URL_POOLED`. For Prisma Postgres, copy both values from the Vercel Marketplace integration. For a database provider with only one connection string, use the same value for both.
4. Install packages and generate Prisma Client:

   ```powershell
   npm.cmd install
   npm.cmd run db:generate
   ```

5. Start the frontend and API together:

   ```powershell
   npm.cmd run dev
   ```

6. Open `http://localhost:5173`.

The Vite development server proxies `/api` requests to the local Express process on port `4000`. The local API accepts the Vite origin `http://localhost:5173` through `APP_ORIGIN` in `.env`.

## First-time database setup

For the first deployment, run these commands from the project root after the hosted PostgreSQL connection values are in `.env`:

```powershell
npm.cmd run db:initial-migration
npm.cmd run db:deploy
```

`db:initial-migration` generates the initial SQL migration from `prisma/schema.prisma` without connecting to the database. Review the generated SQL and commit the new `prisma/migrations` folder. `db:deploy` then applies that committed migration to the hosted database. Run `db:initial-migration` only once for this starting schema. For later schema changes, use `npm.cmd run db:migrate -- --name describe_the_change`, review and commit the migration, then run `npm.cmd run db:deploy` against the target database.

After the schema exists, seed the MMW content: `db:seed` inserts the MMW modules, skills, lessons, question bank, assessment blueprints, and learning resources. When `NODE_ENV=production`, it intentionally skips fictional demo users, demo tutor assignments, and demo tutoring sessions.

To create the first administrator account, set `ADMIN_NAME`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` (at least 12 characters) in your local `.env`, then run:

```powershell
npm.cmd run db:create-admin
```

The script creates one administrator and refuses to overwrite an existing account. Remove the three `ADMIN_*` values from `.env` after the one-time setup. Do not commit `.env` or share database credentials.

For local testing only, `db:seed` creates fictional demo accounts and demo tutoring data when `NODE_ENV` is not `production`. The shared default demo password is `SkillBridge123!`; change it with `DEMO_PASSWORD` before seeding. Never seed these demo accounts into a real production database.

## Deploy to Vercel

1. Before the first push, copy `.env.example` to `.env`, keep the example connection URL shapes for now, then run `npm.cmd install` and `npm.cmd run db:initial-migration`. Review the generated SQL in `prisma/migrations`, then commit the migration with the source code. Do not commit `.env`, `node_modules`, or `dist`.
2. Push the project folder to a GitHub repository.
3. In Vercel, select **Add New → Project** and import the GitHub repository. Keep the project root as the Root Directory.
4. In the Vercel Marketplace, add **Prisma Postgres**, create a database, and connect it to this Vercel project. The integration adds the direct and pooled database environment variables.
5. Add `APP_TIME_ZONE` with the value `Asia/Manila` in Vercel Project Settings → Environment Variables. `NODE_ENV` is set automatically by Vercel.
6. Deploy. Vercel should detect the Vite app, run `npm run build`, and publish `dist`. The `api/[...path].mjs` function handles `/api/*`; `vercel.json` sends frontend deep links to `index.html`.
7. Before using the site, apply the database migration and seed the curriculum from a trusted local terminal using the production database connection values in a temporary local `.env`:

   ```powershell
   npm.cmd run db:deploy
   $env:NODE_ENV = 'production'
   npm.cmd run db:seed
   Remove-Item Env:NODE_ENV
   ```

8. Create the initial administrator as described under **First-time database setup**. Then sign in and create the authorized instructor and tutor accounts through the administrator interface.
9. Test registration, login/logout, role permissions, student assessments, reports, and tutoring workflows in the deployed site before inviting real users.

The production database must not be seeded with the local demo accounts. Keep the direct and pooled connection values private. If the Vercel project uses a custom domain, same-origin mutation checks work automatically; `APP_ORIGIN` is only needed for the local Vite proxy or a deliberate additional allowed origin.

## Important commands

| Command | Purpose |
|---|---|
| `npm.cmd run dev` | Start local frontend and API |
| `npm.cmd run build` | Type-check and build the frontend |
| `npm.cmd test` | Run domain logic tests |
| `npm.cmd run db:generate` | Regenerate Prisma Client after schema changes |
| `npm.cmd run db:migrate` | Create a development migration |
| `npm.cmd run db:deploy` | Apply committed migrations |
| `npm.cmd run db:seed` | Seed curriculum/resources; demo accounts only outside production |
| `npm.cmd run db:create-admin` | Create the first administrator from `ADMIN_*` environment variables |

## Project structure

```text
api/[...path].mjs       Vercel API catch-all function
prisma/                 PostgreSQL schema, migration, and seed/admin scripts
server/index.mjs        Express API, authentication, authorization, and scoring
server/domain.mjs       Assessment and ranking domain logic
src/                    React pages, components, state, and styles
vercel.json             Vercel SPA deep-link fallback
vite.config.ts          Vite configuration and local API proxy
```

## Application boundaries and limitations

- Student self-registration creates `STUDENT` accounts only. It accepts Gmail-format addresses but does not verify mailbox ownership.
- Staff and administrator roles must be provisioned by an authorized administrator; the first administrator is created with the one-time script.
- Student IDs are format-checked and unique within SkillBridge but are not verified against an institutional student information system.
- Tutor-to-student assignments are manual. There is no automatic tutor matching.
- SkillBridge does not use machine learning, automatic diagnosis, root-cause detection, dropout prediction, or official academic grade computation.
- Before real student use, complete institutional privacy, consent, access-control, retention, security, accessibility, and assessment-content review. Configure and test database backups and restoration.

## Automated tests

Run `npm.cmd test` to check domain logic, including sorting, score thresholds, numerical-answer tolerance, stratified question selection, retakes, and duplicate handling.
