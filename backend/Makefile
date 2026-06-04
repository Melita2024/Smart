.PHONY: help up down restart logs build migrate seed clean

help: ## Show this help message
	@echo 'Usage: make [target]'
	@echo ''
	@echo 'Available targets:'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-15s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

up: ## Start all services
	docker-compose up -d

down: ## Stop all services
	docker-compose down

restart: ## Restart all services
	docker-compose restart

logs: ## View logs (all services)
	docker-compose logs -f

logs-api: ## View API logs only
	docker-compose logs -f api

logs-worker: ## View worker logs only
	docker-compose logs -f worker

build: ## Rebuild and restart services
	docker-compose up -d --build

migrate: ## Run database migrations
	docker-compose exec api npx prisma migrate deploy

seed: ## Seed database
	docker-compose exec api npm run prisma:seed

studio: ## Open Prisma Studio
	docker-compose exec api npx prisma studio

clean: ## Stop and remove all containers + volumes
	docker-compose down -v

shell-api: ## Access API container shell
	docker-compose exec api sh

shell-db: ## Access PostgreSQL shell
	docker-compose exec postgres psql -U postgres -d melita_db

backup-db: ## Backup database
	docker-compose exec postgres pg_dump -U postgres melita_db > backup_$(shell date +%Y%m%d_%H%M%S).sql

restore-db: ## Restore database (usage: make restore-db FILE=backup.sql)
	docker-compose exec -T postgres psql -U postgres melita_db < $(FILE)
