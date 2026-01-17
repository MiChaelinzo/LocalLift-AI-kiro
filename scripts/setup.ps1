# LocalLift AI Setup Script for Windows PowerShell

Write-Host "🚀 Setting up LocalLift AI..." -ForegroundColor Green

# Check Node.js version
try {
    $nodeVersion = (node -v).Substring(1).Split('.')[0]
    if ([int]$nodeVersion -lt 18) {
        Write-Host "❌ Error: Node.js 18 or higher is required" -ForegroundColor Red
        exit 1
    }
    Write-Host "✅ Node.js version check passed" -ForegroundColor Green
} catch {
    Write-Host "❌ Node.js not found. Please install Node.js 18 or higher" -ForegroundColor Red
    exit 1
}

# Install dependencies
Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
npm install

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to install dependencies" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Dependencies installed" -ForegroundColor Green

# Check if .env exists
if (-not (Test-Path .env)) {
    Write-Host "📝 Creating .env file from template..." -ForegroundColor Yellow
    Copy-Item .env.example .env
    Write-Host "⚠️  Please edit .env file with your AWS configuration" -ForegroundColor Yellow
} else {
    Write-Host "✅ .env file already exists" -ForegroundColor Green
}

# Check AWS CLI
try {
    aws --version | Out-Null
    Write-Host "✅ AWS CLI found" -ForegroundColor Green
} catch {
    Write-Host "⚠️  AWS CLI not found. Please install it to deploy infrastructure." -ForegroundColor Yellow
}

# Check CDK CLI
try {
    cdk --version | Out-Null
    Write-Host "✅ AWS CDK CLI found" -ForegroundColor Green
} catch {
    Write-Host "⚠️  AWS CDK CLI not found. Installing globally..." -ForegroundColor Yellow
    npm install -g aws-cdk
}

Write-Host ""
Write-Host "✨ Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Edit .env file with your AWS account details"
Write-Host "2. Run 'npm run build' to compile TypeScript"
Write-Host "3. Run 'cdk bootstrap' if this is your first time using CDK"
Write-Host "4. Run 'npm run deploy' to deploy infrastructure to AWS"
Write-Host ""
