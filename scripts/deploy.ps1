# LocalLift AI Deployment Script (PowerShell)
# This script builds and deploys the entire LocalLift AI infrastructure

$ErrorActionPreference = "Stop"

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "LocalLift AI Deployment Script" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""

# Check if AWS CLI is installed
try {
    aws --version | Out-Null
} catch {
    Write-Host "Error: AWS CLI is not installed. Please install it first." -ForegroundColor Red
    exit 1
}

# Check if CDK is installed
try {
    cdk --version | Out-Null
} catch {
    Write-Host "Error: AWS CDK is not installed. Please install it with: npm install -g aws-cdk" -ForegroundColor Red
    exit 1
}

# Check AWS credentials
Write-Host "Checking AWS credentials..." -ForegroundColor Yellow
try {
    $identity = aws sts get-caller-identity | ConvertFrom-Json
    $AWS_ACCOUNT = $identity.Account
    $AWS_REGION = if ($env:AWS_REGION) { $env:AWS_REGION } else { "us-east-1" }
    
    Write-Host "AWS Account: $AWS_ACCOUNT" -ForegroundColor Green
    Write-Host "AWS Region: $AWS_REGION" -ForegroundColor Green
    Write-Host ""
} catch {
    Write-Host "Error: AWS credentials are not configured. Please run 'aws configure'" -ForegroundColor Red
    exit 1
}

# Step 1: Install dependencies
Write-Host "Step 1: Installing dependencies..." -ForegroundColor Yellow
npm install
Write-Host "✓ Dependencies installed" -ForegroundColor Green
Write-Host ""

# Step 2: Build backend code
Write-Host "Step 2: Building backend TypeScript code..." -ForegroundColor Yellow
npm run build
Write-Host "✓ Backend code built" -ForegroundColor Green
Write-Host ""

# Step 3: Bootstrap CDK (if not already done)
Write-Host "Step 3: Bootstrapping CDK environment..." -ForegroundColor Yellow
try {
    cdk bootstrap "aws://$AWS_ACCOUNT/$AWS_REGION"
} catch {
    Write-Host "CDK already bootstrapped" -ForegroundColor Yellow
}
Write-Host "✓ CDK environment ready" -ForegroundColor Green
Write-Host ""

# Step 4: Synthesize CloudFormation template
Write-Host "Step 4: Synthesizing CloudFormation template..." -ForegroundColor Yellow
cdk synth
Write-Host "✓ CloudFormation template synthesized" -ForegroundColor Green
Write-Host ""

# Step 5: Deploy infrastructure
Write-Host "Step 5: Deploying infrastructure to AWS..." -ForegroundColor Yellow
Write-Host "This may take several minutes..." -ForegroundColor Yellow
cdk deploy --require-approval never

Write-Host ""
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "Deployment Complete!" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "Retrieving stack outputs..." -ForegroundColor Yellow
aws cloudformation describe-stacks `
    --stack-name LocalLiftAIStack `
    --query 'Stacks[0].Outputs' `
    --output table

Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Note the API Gateway endpoint URL from the outputs above"
Write-Host "2. Update frontend/.env with the API endpoint"
Write-Host "3. Run 'npm run deploy:frontend' to deploy the frontend"
Write-Host ""
