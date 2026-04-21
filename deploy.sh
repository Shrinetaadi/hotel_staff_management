#!/bin/bash

echo "======================================"
echo "🚀 Smart Deploy Script (Fix + Push)"
echo "======================================"

# Move to web app (important for monorepo)
cd apps/web || { echo "❌ apps/web not found"; exit 1; }

echo "🧹 Cleaning old dependencies..."
rm -rf node_modules package-lock.json .next

echo "📦 Installing dependencies (with optional)..."
npm install --include=optional

echo "📦 Installing lightningcss explicitly..."
npm install lightningcss

echo "⚙️ Fixing build script (removing turbopack)..."
# Replace turbopack build if exists
sed -i 's/next build --turbopack/next build/g' package.json

echo "🧪 Testing build locally..."
npm run build

if [ $? -ne 0 ]; then
  echo "❌ Build failed locally. Fix before pushing."
  exit 1
fi

echo "📁 Going back to root..."
cd ../..

echo "📦 Adding all changes..."
git add .

echo "📝 Committing..."
git commit -m "Fix: lightningcss + turbopack issue $(date '+%Y-%m-%d %H:%M:%S')" || echo "No changes"

echo "⬆️ Pushing to GitHub..."
git push origin main

echo "======================================"
echo "✅ Done! Vercel will redeploy now."
echo "======================================"