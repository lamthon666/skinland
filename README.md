# SkinLand

CS2 marketplace capstone built with React, TypeScript, Express, MySQL, Steam OpenID and Socket.IO.

## Architecture

Critical financial flows follow this dependency direction:

```text
route -> controller -> service -> repository -> MySQL
                    -> Socket.IO
```

- `backend/routes`: HTTP method, middleware and schema wiring.
- `backend/controllers`: translates HTTP requests/responses.
- `backend/services`: business rules and post-commit events.
- `backend/repositories`: SQL, row locks and transactions.
- `backend/migrations`: versioned, idempotent schema upgrades.
- `backend/tests`: isolated Node test runner suites.

Legacy inventory and market-read routes remain separate because they integrate directly with Steam's public inventory API.

## Local setup

1. Import or create an empty `skinland_db` database.
2. Copy `backend/.env.example` to `backend/.env` and fill in local secrets.
3. Install dependencies in both `backend` and `client`.
4. Run migrations and synthetic seed data:

```powershell
cd backend
npm run migrate
npm run seed
npm run dev
```

In another terminal:

```powershell
cd client
npm run dev
```

The seed contains only synthetic settings and gift codes (`DEMO10`, `WELCOME5`). It never creates users, KYC documents or payment details.

## Verification

```powershell
cd backend
npm test

cd ../client
npm run lint
npm run build
```

Backend tests cover concurrent purchase locking, withdrawal creation, one-use redemption, webhook replay protection and admin authorization. `GET /api/health` checks application and database connectivity.

## Security

Never commit `.env`, uploads or real database exports. See [SECURITY_REMEDIATION.md](SECURITY_REMEDIATION.md) before publishing a repository that previously contained credentials or user data.
