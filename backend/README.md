# Melita Backend - Docker Setup

Complete Docker-based deployment for Smart Rent Management System backend.

## Architecture

```
┌─────────────┐
│   Nginx     │ :80 (API Gateway + Rate Limiting)
└─────┬───────┘
      │
┌─────▼───────┐
│     API     │ :3000 (Express Server)
└─────┬───────┘
      │
┌─────▼───────┐
│   Worker    │ (PDF, Email, Notify, Audit)
└─────┬───────┘
      │
┌─────▼───────┬─────────┬─────────┐
│  PostgreSQL │  Redis  │  MinIO  │
└─────────────┴─────────┴─────────┘
```

## Quick Start

### 1. Clone and setup environment

```bash
cd backend
cp .env.example .env
# Edit .env with your credentials
```

### 2. Start all services

```bash
docker-compose up -d
```

### 3. Run database migrations

```bash
docker-compose exec api npx prisma migrate deploy
```

### 4. Seed initial data

```bash
docker-compose exec api npm run prisma:seed
```

### 5. Access services

- **API**: http://localhost/api/
- **Health Check**: http://localhost/health
- **MinIO Console**: http://localhost:9001 (minioadmin/minioadmin)
- **PostgreSQL**: localhost:5432

---

## Service Details

### API Server
- Port: 3000 (internal), 80 (via Nginx)
- Healthcheck: `GET /health` every 10s
- Restart policy: unless-stopped

### Worker Process
- Runs 4 workers: PDF, Email, Notify, Audit
- Processes BullMQ jobs from Redis
- Graceful shutdown on SIGTERM/SIGINT

### PostgreSQL
- Version: 16-alpine
- Volume: `postgres_data`
- Healthcheck: `pg_isready` every 5s

### Redis
- Version: 7-alpine
- Persistence: AOF (appendonly yes)
- Volume: `redis_data`

### MinIO
- Version: latest
- API Port: 9000
- Console Port: 9001
- Volume: `minio_data`
- Auto-creates bucket via init script

### Nginx
- Rate limit: 100 req/min per IP on `/api/`
- Proxy timeout: 30s
- Gzip compression for JSON

---

## Commands

### View logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f api
docker-compose logs -f worker
```

### Restart services
```bash
docker-compose restart api
docker-compose restart worker
```

### Stop all
```bash
docker-compose down
```

### Stop and remove volumes
```bash
docker-compose down -v
```

### Rebuild after code changes
```bash
docker-compose up -d --build
```

### Run migrations
```bash
docker-compose exec api npx prisma migrate deploy
```

### Access Prisma Studio
```bash
docker-compose exec api npx prisma studio
```

### Execute commands in API container
```bash
docker-compose exec api sh
```

---

## Environment Variables

See `.env.example` for all required variables.

**Critical ones:**
- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis connection string
- `JWT_SECRET`: Must be changed in production
- `S3_*`: MinIO/S3 credentials
- `FIREBASE_*`: For push notifications
- `SMTP_*`: For email sending

---

## Production Deployment

### 1. Security
- Change all default passwords in `.env`
- Generate strong JWT secrets: `openssl rand -base64 32`
- Use SSL certificates (Let's Encrypt + Certbot)
- Enable firewall rules (only 80, 443 open)

### 2. Update Nginx for HTTPS
Add SSL config in `infra/nginx/nginx.conf`:
```nginx
server {
    listen 443 ssl http2;
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    # ... rest of config
}
```

### 3. Database Backups
```bash
# Backup
docker-compose exec postgres pg_dump -U postgres melita_db > backup.sql

# Restore
docker-compose exec -T postgres psql -U postgres melita_db < backup.sql
```

### 4. Monitoring
Add Prometheus + Grafana for metrics:
- API response times
- Worker queue sizes
- Database connections
- Redis memory usage

---

## Troubleshooting

### API won't start
```bash
docker-compose logs api
# Check DATABASE_URL, Redis connection
```

### Workers not processing jobs
```bash
docker-compose logs worker
# Check Redis connection
# Verify queues: docker-compose exec redis redis-cli KEYS '*'
```

### MinIO bucket not created
```bash
docker-compose logs minio-init
# Rerun: docker-compose up minio-init
```

### Database migration fails
```bash
# Reset database (⚠️ data loss)
docker-compose down -v
docker-compose up -d postgres
docker-compose exec api npx prisma migrate deploy
```

---

## Default Credentials

**Landlord Account** (after seed):
- Email: `landlord@melita.com`
- Password: `landlord123`

**MinIO Console**:
- Username: `minioadmin`
- Password: `minioadmin`

**PostgreSQL**:
- User: `postgres`
- Password: `postgres` (change in production!)
- Database: `melita_db`

---

## Development

To develop locally without Docker:

```bash
# Install deps
npm install

# Start PostgreSQL + Redis + MinIO via Docker
docker-compose up -d postgres redis minio minio-init

# Run migrations
npm run prisma:migrate

# Start dev server
npm run dev

# Start workers (separate terminal)
ts-node-dev src/workers/index.ts
```

---

## License

MIT
