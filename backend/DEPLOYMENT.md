# Docker Deployment Checklist

## ✅ Files Created

### Docker Configuration
- [x] `Dockerfile` - Multi-stage build (deps → build → runner)
- [x] `.dockerignore` - Exclude node_modules, logs, .env
- [x] `docker-compose.yml` - 7 services with healthchecks
- [x] `infra/nginx/nginx.conf` - API gateway + rate limiting
- [x] `infra/minio-init.sh` - Auto-create S3 bucket
- [x] `.env.example` - All environment variables documented

### Worker System
- [x] `src/workers/index.ts` - Worker bootstrap with graceful shutdown
- [x] `src/workers/pdf.worker.ts` - PDF receipt generation
- [x] `src/workers/notify.worker.ts` - Push notifications via Firebase
- [x] `src/workers/email.worker.ts` - Email sending via SMTP
- [x] `src/workers/audit.worker.ts` - Audit logging

### Utilities
- [x] `src/utils/redis.ts` - Redis connection for BullMQ
- [x] `src/utils/s3.ts` - MinIO/S3 upload (replaces Cloudinary)
- [x] `src/utils/firebase.ts` - Push notification sender
- [x] `src/utils/email.ts` - Email sender via nodemailer

### DevOps Tools
- [x] `setup.sh` - One-command setup script
- [x] `Makefile` - Common commands (up, down, logs, migrate, etc.)
- [x] `README.md` - Complete deployment documentation

---

## 🚀 Deployment Steps

### 1. Pre-deployment
```bash
cd backend
cp .env.example .env
# Edit .env with production credentials
```

### 2. Build and start
```bash
make up
# OR
docker-compose up -d
```

### 3. Database setup
```bash
make migrate
make seed
# OR
docker-compose exec api npx prisma migrate deploy
docker-compose exec api npm run prisma:seed
```

### 4. Verify
```bash
curl http://localhost/health
# Should return: {"status":"ok"}

make logs
# Check all services started successfully
```

---

## 📊 Service Architecture

```
         Internet
             │
             ▼
    ┌────────────────┐
    │  Nginx :80     │ ← Rate limiting, gzip
    └───────┬────────┘
            │
    ┌───────▼────────┐
    │  API :3000     │ ← Express server
    └───────┬────────┘
            │
    ┌───────▼────────┐
    │  Worker        │ ← 4 BullMQ workers
    └───────┬────────┘
            │
    ┌───────┴────────┬──────────┬──────────┐
    │  PostgreSQL    │  Redis   │  MinIO   │
    │  :5432         │  :6379   │  :9000   │
    └────────────────┴──────────┴──────────┘
```

---

## 🔐 Security Checklist

- [ ] Change `JWT_SECRET` and `JWT_REFRESH_SECRET` (use `openssl rand -base64 32`)
- [ ] Change `POSTGRES_PASSWORD` from default
- [ ] Change `MINIO_ROOT_USER` and `MINIO_ROOT_PASSWORD`
- [ ] Set strong `SMTP_PASS` for email
- [ ] Configure Firebase credentials
- [ ] Enable HTTPS with Let's Encrypt (update nginx.conf)
- [ ] Configure firewall (only 80, 443 open)
- [ ] Set `NODE_ENV=production` in .env

---

## 📈 Monitoring

Add to docker-compose.yml:

```yaml
  prometheus:
    image: prom/prometheus
    ports: ['9090:9090']
    volumes:
      - ./infra/prometheus.yml:/etc/prometheus/prometheus.yml

  grafana:
    image: grafana/grafana
    ports: ['3001:3000']
    depends_on: [prometheus]
```

---

## 🐛 Common Issues

### Port already in use
```bash
# Kill process on port 80
sudo lsof -ti:80 | xargs kill -9
```

### Database connection refused
```bash
# Check postgres health
docker-compose ps postgres
docker-compose logs postgres
```

### Workers not processing
```bash
# Check Redis
docker-compose exec redis redis-cli ping
# Should return: PONG

# Check queues
docker-compose exec redis redis-cli KEYS '*'
```

### MinIO bucket not found
```bash
# Rerun init
docker-compose up minio-init
```

---

## 📦 Package Updates

`package.json` now includes:
- `bullmq` - Queue system
- `ioredis` - Redis client
- `@aws-sdk/client-s3` - S3/MinIO client
- `firebase-admin` - Push notifications
- `nodemailer` - Email sending

Removed:
- `cloudinary` (replaced with S3/MinIO)
- All Expo packages (frontend only)

---

## ✨ What's New

1. **Worker System**: Background jobs for PDF, email, push, audit
2. **Queue Management**: BullMQ + Redis for reliable job processing
3. **File Storage**: MinIO (S3-compatible) instead of Cloudinary
4. **Push Notifications**: Firebase Admin SDK
5. **Email**: Nodemailer with SMTP
6. **Nginx Gateway**: Rate limiting, compression, security headers
7. **Healthchecks**: All services have health probes
8. **Graceful Shutdown**: Workers close cleanly on SIGTERM
9. **Non-root User**: Docker runs as `nodeuser:1001`
10. **One-command Deploy**: `make up && make migrate && make seed`

---

## 📞 Support

If services fail to start:
```bash
make logs        # View all logs
make down        # Stop everything
make clean       # Remove volumes
make up          # Start fresh
make migrate     # Run migrations
make seed        # Seed data
```

Check individual service logs:
```bash
make logs-api
make logs-worker
docker-compose logs postgres
docker-compose logs redis
docker-compose logs minio
```
