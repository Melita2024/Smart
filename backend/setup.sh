#!/bin/bash
set -e

echo "🚀 Smart Rent Management - Docker Setup"
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo "📝 Creating .env from template..."
    cp .env.example .env
    echo "⚠️  Please edit .env with your credentials before continuing!"
    echo "   Press Enter when ready..."
    read
fi

echo "🐳 Starting all services..."
docker-compose up -d

echo "⏳ Waiting for services to be healthy..."
sleep 10

echo "📦 Running database migrations..."
docker-compose exec -T api npx prisma migrate deploy

echo "🌱 Seeding database..."
docker-compose exec -T api npm run prisma:seed

echo ""
echo "✅ Setup complete!"
echo ""
echo "📍 Service URLs:"
echo "   API:            http://localhost/api/"
echo "   Health Check:   http://localhost/health"
echo "   MinIO Console:  http://localhost:9001"
echo ""
echo "🔐 Default Credentials:"
echo "   Landlord:  landlord@melita.com / landlord123"
echo "   MinIO:     minioadmin / minioadmin"
echo ""
echo "📊 View logs:"
echo "   docker-compose logs -f"
echo ""
