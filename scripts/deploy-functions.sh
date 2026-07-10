#!/bin/bash

# Deploy Edge Functions Script
# Usage: ./scripts/deploy-functions.sh [environment]

set -e

ENVIRONMENT=${1:-production}
PROJECT_ID="cwuyvdujjyflquoksqww"

echo "🚀 Deploying Edge Functions to $ENVIRONMENT..."

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI not found. Installing..."
    curl -L https://github.com/supabase/cli/releases/latest/download/supabase_linux_amd64.tar.gz | tar xz
    sudo mv supabase /usr/local/bin/
fi

# Link to Supabase project
echo "🔗 Linking to Supabase project..."
supabase link --project-ref $PROJECT_ID

# Deploy all functions
echo "📦 Deploying Edge Functions..."
supabase functions deploy --no-verify-jwt

# Set secrets
echo "🔐 Setting function secrets..."

if [ -n "$SUPABASE_SERVICE_ROLE_KEY" ]; then
    supabase secrets set SERVICE_ROLE_KEY=$SUPABASE_SERVICE_ROLE_KEY
    echo "✅ SERVICE_ROLE_KEY set"
else
    echo "⚠️  SUPABASE_SERVICE_ROLE_KEY not found in environment"
fi

if [ -n "$RESEND_API_KEY" ]; then
    supabase secrets set RESEND_API_KEY=$RESEND_API_KEY
    echo "✅ RESEND_API_KEY set"
else
    echo "⚠️  RESEND_API_KEY not found in environment"
fi

# Verify deployment
echo "✅ Verifying deployment..."
supabase functions list

echo "🎉 Edge Functions deployed successfully!"
