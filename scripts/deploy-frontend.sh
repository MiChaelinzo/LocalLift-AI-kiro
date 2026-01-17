#!/bin/bash

# LocalLift AI Frontend Deployment Script
# This script builds and deploys the frontend to S3

set -e

echo "========================================="
echo "LocalLift AI Frontend Deployment"
echo "========================================="
echo ""

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    echo "Error: AWS CLI is not installed. Please install it first."
    exit 1
fi

# Check AWS credentials
echo "Checking AWS credentials..."
if ! aws sts get-caller-identity &> /dev/null; then
    echo "Error: AWS credentials are not configured. Please run 'aws configure'"
    exit 1
fi

# Get stack outputs
echo "Retrieving stack information..."
STACK_NAME="LocalLiftAIStack"

# Get S3 bucket name from CloudFormation outputs
BUCKET_NAME=$(aws cloudformation describe-stacks \
    --stack-name $STACK_NAME \
    --query 'Stacks[0].Outputs[?OutputKey==`WebsiteBucketName`].OutputValue' \
    --output text)

if [ -z "$BUCKET_NAME" ]; then
    echo "Error: Could not retrieve S3 bucket name from stack outputs."
    echo "Make sure the infrastructure is deployed first with 'npm run deploy'"
    exit 1
fi

# Get API endpoint from CloudFormation outputs
API_ENDPOINT=$(aws cloudformation describe-stacks \
    --stack-name $STACK_NAME \
    --query 'Stacks[0].Outputs[?OutputKey==`APIEndpoint`].OutputValue' \
    --output text)

if [ -z "$API_ENDPOINT" ]; then
    echo "Error: Could not retrieve API endpoint from stack outputs."
    exit 1
fi

echo "S3 Bucket: $BUCKET_NAME"
echo "API Endpoint: $API_ENDPOINT"
echo ""

# Navigate to frontend directory
cd frontend

# Create .env file with API endpoint
echo "Creating frontend .env file..."
cat > .env << EOF
VITE_API_ENDPOINT=$API_ENDPOINT
EOF
echo "✓ .env file created"
echo ""

# Install frontend dependencies
echo "Installing frontend dependencies..."
npm install
echo "✓ Dependencies installed"
echo ""

# Build frontend
echo "Building frontend production bundle..."
npm run build
echo "✓ Frontend built"
echo ""

# Upload to S3
echo "Uploading frontend to S3..."
aws s3 sync dist/ s3://$BUCKET_NAME/ --delete
echo "✓ Frontend uploaded"
echo ""

# Get CloudFront distribution ID
DISTRIBUTION_ID=$(aws cloudformation describe-stacks \
    --stack-name $STACK_NAME \
    --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontURL`].OutputValue' \
    --output text | cut -d'.' -f1)

# Invalidate CloudFront cache if distribution exists
if [ ! -z "$DISTRIBUTION_ID" ]; then
    echo "Invalidating CloudFront cache..."
    CLOUDFRONT_DOMAIN=$(aws cloudformation describe-stacks \
        --stack-name $STACK_NAME \
        --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontURL`].OutputValue' \
        --output text)
    
    echo "✓ CloudFront cache invalidation initiated"
    echo ""
fi

echo "========================================="
echo "Frontend Deployment Complete!"
echo "========================================="
echo ""
echo "Your application is now available at:"
echo "https://$CLOUDFRONT_DOMAIN"
echo ""
