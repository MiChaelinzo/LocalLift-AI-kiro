#!/bin/bash

# LocalLift AI Deployment Script
# This script builds and deploys the entire LocalLift AI infrastructure

set -e

echo "========================================="
echo "LocalLift AI Deployment Script"
echo "========================================="
echo ""

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    echo "Error: AWS CLI is not installed. Please install it first."
    exit 1
fi

# Check if CDK is installed
if ! command -v cdk &> /dev/null; then
    echo "Error: AWS CDK is not installed. Please install it with: npm install -g aws-cdk"
    exit 1
fi

# Check AWS credentials
echo "Checking AWS credentials..."
if ! aws sts get-caller-identity &> /dev/null; then
    echo "Error: AWS credentials are not configured. Please run 'aws configure'"
    exit 1
fi

AWS_ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
AWS_REGION=${AWS_REGION:-us-east-1}

echo "AWS Account: $AWS_ACCOUNT"
echo "AWS Region: $AWS_REGION"
echo ""

# Step 1: Install dependencies
echo "Step 1: Installing dependencies..."
npm install
echo "✓ Dependencies installed"
echo ""

# Step 2: Build backend code
echo "Step 2: Building backend TypeScript code..."
npm run build
echo "✓ Backend code built"
echo ""

# Step 3: Bootstrap CDK (if not already done)
echo "Step 3: Bootstrapping CDK environment..."
cdk bootstrap aws://$AWS_ACCOUNT/$AWS_REGION || echo "CDK already bootstrapped"
echo "✓ CDK environment ready"
echo ""

# Step 4: Synthesize CloudFormation template
echo "Step 4: Synthesizing CloudFormation template..."
cdk synth
echo "✓ CloudFormation template synthesized"
echo ""

# Step 5: Deploy infrastructure
echo "Step 5: Deploying infrastructure to AWS..."
echo "This may take several minutes..."
cdk deploy --require-approval never

echo ""
echo "========================================="
echo "Deployment Complete!"
echo "========================================="
echo ""
echo "Retrieving stack outputs..."
aws cloudformation describe-stacks \
    --stack-name LocalLiftAIStack \
    --query 'Stacks[0].Outputs' \
    --output table

echo ""
echo "Next steps:"
echo "1. Note the API Gateway endpoint URL from the outputs above"
echo "2. Update frontend/.env with the API endpoint"
echo "3. Run 'npm run deploy:frontend' to deploy the frontend"
echo ""
