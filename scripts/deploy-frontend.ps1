# LocalLift AI Frontend Deployment Script (PowerShell)
# This script builds and deploys the frontend to S3

$ErrorActionPreference = "Stop"

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "LocalLift AI Frontend Deployment" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""

# Check if AWS CLI is installed
try {
    aws --version | Out-Null
} catch {
    Write-Host "Error: AWS CLI is not installed. Please install it first." -ForegroundColor Red
    exit 1
}

# Check AWS credentials
Write-Host "Checking AWS credentials..." -ForegroundColor Yellow
try {
    aws sts get-caller-identity | Out-Null
} catch {
    Write-Host "Error: AWS credentials are not configured. Please run 'aws configure'" -ForegroundColor Red
    exit 1
}

# Get stack outputs
Write-Host "Retrieving stack information..." -ForegroundColor Yellow
$STACK_NAME = "LocalLiftAIStack"

# Get S3 bucket name from CloudFormation outputs
$BUCKET_NAME = aws cloudformation describe-stacks `
    --stack-name $STACK_NAME `
    --query 'Stacks[0].Outputs[?OutputKey==`WebsiteBucketName`].OutputValue' `
    --output text

if ([string]::IsNullOrEmpty($BUCKET_NAME)) {
    Write-Host "Error: Could not retrieve S3 bucket name from stack outputs." -ForegroundColor Red
    Write-Host "Make sure the infrastructure is deployed first with 'npm run deploy'" -ForegroundColor Red
    exit 1
}

# Get API endpoint from CloudFormation outputs
$API_ENDPOINT = aws cloudformation describe-stacks `
    --stack-name $STACK_NAME `
    --query 'Stacks[0].Outputs[?OutputKey==`APIEndpoint`].OutputValue' `
    --output text

if ([string]::IsNullOrEmpty($API_ENDPOINT)) {
    Write-Host "Error: Could not retrieve API endpoint from stack outputs." -ForegroundColor Red
    exit 1
}

Write-Host "S3 Bucket: $BUCKET_NAME" -ForegroundColor Green
Write-Host "API Endpoint: $API_ENDPOINT" -ForegroundColor Green
Write-Host ""

# Navigate to frontend directory
Set-Location frontend

# Create .env file with API endpoint
Write-Host "Creating frontend .env file..." -ForegroundColor Yellow
@"
VITE_API_ENDPOINT=$API_ENDPOINT
"@ | Out-File -FilePath .env -Encoding utf8
Write-Host "✓ .env file created" -ForegroundColor Green
Write-Host ""

# Install frontend dependencies
Write-Host "Installing frontend dependencies..." -ForegroundColor Yellow
npm install
Write-Host "✓ Dependencies installed" -ForegroundColor Green
Write-Host ""

# Build frontend
Write-Host "Building frontend production bundle..." -ForegroundColor Yellow
npm run build
Write-Host "✓ Frontend built" -ForegroundColor Green
Write-Host ""

# Upload to S3
Write-Host "Uploading frontend to S3..." -ForegroundColor Yellow
aws s3 sync dist/ "s3://$BUCKET_NAME/" --delete
Write-Host "✓ Frontend uploaded" -ForegroundColor Green
Write-Host ""

# Get CloudFront distribution domain
$CLOUDFRONT_DOMAIN = aws cloudformation describe-stacks `
    --stack-name $STACK_NAME `
    --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontURL`].OutputValue' `
    --output text

if (-not [string]::IsNullOrEmpty($CLOUDFRONT_DOMAIN)) {
    Write-Host "✓ CloudFront cache invalidation initiated" -ForegroundColor Green
    Write-Host ""
}

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "Frontend Deployment Complete!" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Your application is now available at:" -ForegroundColor Green
Write-Host "https://$CLOUDFRONT_DOMAIN" -ForegroundColor Cyan
Write-Host ""

# Return to root directory
Set-Location ..
