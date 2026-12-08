# Docker deployment

A single Docker Compose topology supports local, staging and production environments. Supply environment-specific values through an untracked `.env` file; do not hard-code secrets in Compose.

## Services

- `db`: PostgreSQL 16 with a named persistent volume.
- `api`: Spring Boot / Java 21. Flyway applies migrations at startup.
- `web`: Next.js production standalone server. Its `/api/*` proxy forwards requests to `api:8080` over the private Compose network.

Only web and PostgreSQL are published to host loopback by default. The API is not published directly.

## First run (local)

1. Install Docker Desktop and ensure Docker Compose v2 is available.
2. Copy `.env.docker.example` to `.env`.
3. Replace database password, JWT secret and initial admin password. Generate a JWT secret with `openssl rand -hex 32`.
4. Keep `COOKIE_SECURE=false` only when accessing local HTTP at `http://localhost:3000`.
5. From the repository root:

```bash
docker compose config
docker compose up --build -d
docker compose ps
docker compose logs -f db api web
```

Open `http://localhost:3000`. The first ADMIN account is created only when the users table is empty and valid `ADMIN_EMAIL` / `ADMIN_PASSWORD` values are supplied.

## Staging and production

Use the same Compose file and a different environment/secret set for each environment.

- Set strong, unique `POSTGRES_PASSWORD` and `JWT_SECRET` values.
- Set `COOKIE_SECURE=true` when the public site is served over HTTPS.
- Set `FRONTEND_ORIGIN` to the actual public web origin.
- Set `WEB_HOST_PORT` to a loopback port consumed by a TLS reverse proxy (Nginx/Caddy). Terminate TLS at that proxy; do not expose the app publicly without HTTPS.
- Set `IMAGE_TAG` to an immutable release identifier (prefer the Git commit SHA) and retain it for rollback.
- Back up PostgreSQL before deploying migrations and test restore procedures.

Example with a production environment file:

```bash
docker compose --env-file .env.production config
docker compose --env-file .env.production up --build -d
```

Protect environment files with restrictive permissions. In managed production, inject secrets from the platform secret manager rather than storing them in files.

## Operations

```bash
docker compose ps
docker compose logs -f api
docker compose restart api
docker compose down
```

- `docker compose down` removes containers/network but preserves the named database volume.
- **Destructive:** `docker compose down -v` deletes the PostgreSQL volume and all database data. Never run this where data must be retained.
- Verify the target environment/database before backup, restore or schema changes.

## Build and health checks

Both application images use multi-stage builds and run as an unprivileged UID. Compose waits for PostgreSQL health before starting API, then waits for API health before starting web. Next.js standalone output lets the server-side proxy read `BACKEND_URL` at runtime.

The backend Docker build currently skips Maven tests; run the backend test suite separately before release. A successful image build alone does not prove that academic workflows pass.
