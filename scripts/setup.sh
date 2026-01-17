#!/bin/bash

# LocalLift AI Setup Script

echo "🚀 Setting up LocalLift AI..."

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Error: Node.js 18 or higher is required"
    exit 1
fi

echo "✅ Node.js version check passed"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "✅ Dependencies installed"

# Check if .env exists
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "⚠️  Please edit .env file with your AWS configuration"
else
    echo "✅ .env file already exists"
fi

# Check AWS CLI
if ! command -v aws &> /dev/null; then
    echo "⚠️  AWS CLI not found. Please install it to deploy infrastructure."
else
    echo "✅ AWS CLI found"
fi

# Check CDK CLI
if ! command -v cdk &> /dev/null; then
    echo "⚠️  AWS CDK CLI not found. Installing globally..."
    npm install -g aws-cdk
else
    echo "✅ AWS CDK CLI found"
fi

echo ""
echo "✨ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Edit .env file with your AWS account details"
echo "2. Run 'npm run build' to compile TypeScript"
echo "3. Run 'cdk bootstrap' if this is your first time using CDK"
echo "4. Run 'npm run deploy' to deploy infrastructure to AWS"
echo ""
