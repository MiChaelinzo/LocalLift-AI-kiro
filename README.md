# LocalLift AI

A conversational AI assistant that helps people in crisis quickly discover and access community resources such as food banks, shelters, mental health services, and job centers.

## Overview

LocalLift AI uses natural language understanding powered by Amazon Bedrock to interpret user needs and provides personalized, location-based recommendations with actionable next steps. The system is built on AWS serverless architecture optimized for the AWS Free Tier.

## Architecture

- **Frontend**: React web application hosted on S3/CloudFront
- **Backend**: AWS Lambda functions with API Gateway
- **Database**: Amazon DynamoDB for resource listings and session management
- **AI**: Amazon Bedrock for natural language understanding
- **Location**: Amazon Location Service for geocoding and proximity search

## Prerequisites

- Node.js 18+ and npm
- AWS Account with appropriate permissions
- AWS CLI configured with credentials
- AWS CDK CLI installed (`npm install -g aws-cdk`)

## Quick Start

Get up and running in 5 minutes! See [QUICK_START.md](./QUICK_START.md) for the fastest path to deployment.

## Setup and Deployment

### Prerequisites

- Node.js 18+ and npm
- AWS Account with appropriate permissions
- AWS CLI configured with credentials (`aws configure`)
- AWS CDK CLI installed (`npm install -g aws-cdk`)

### Option 1: Automated Deployment (Recommended)

**Linux/Mac:**
```bash
# Deploy infrastructure
npm run deploy

# Deploy frontend
npm run deploy:frontend

# Seed sample data (optional)
npm run seed
```

**Windows:**
```powershell
# Deploy infrastructure
npm run deploy:windows

# Deploy frontend
npm run deploy:frontend:windows

# Seed sample data (optional)
npm run seed
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment instructions.

### Option 2: Manual Deployment

#### 1. Install Dependencies

```bash
npm install
```

#### 2. Build Backend Code

```bash
npm run build
```

#### 3. Bootstrap CDK (First Time Only)

If you haven't used CDK in your AWS account/region before:

```bash
npm run cdk:bootstrap
```

#### 4. Deploy Infrastructure

```bash
npm run synth    # Synthesize CloudFormation template
cdk deploy       # Deploy to AWS
```

This creates:
- DynamoDB tables (Resources, Sessions, Partners)
- Lambda functions (Chat Handler, Resource Search, Partner API)
- API Gateway with REST endpoints
- S3 bucket for frontend hosting
- CloudFront distribution
- IAM roles and policies

#### 5. Deploy Frontend

```bash
cd frontend
npm install
npm run build
aws s3 sync dist/ s3://[your-bucket-name]/ --delete
```

#### 6. Seed Sample Data (Optional)

```bash
npm run seed
```

### Accessing Your Application

After deployment, your application will be available at:
- **Frontend**: `https://[CloudFrontURL]` (from stack outputs)
- **API**: `https://[APIEndpoint]` (from stack outputs)

View stack outputs:
```bash
aws cloudformation describe-stacks \
  --stack-name LocalLiftAIStack \
  --query 'Stacks[0].Outputs' \
  --output table
```

## Project Structure

```
locallift-ai/
├── .kiro/specs/            # Feature specifications
│   └── locallift-ai/       # LocalLift AI spec
│       ├── requirements.md # Requirements document
│       ├── design.md       # Design document
│       └── tasks.md        # Implementation tasks
├── infrastructure/         # AWS CDK infrastructure code
│   ├── app.ts             # CDK app entry point
│   └── stack.ts           # Stack definition (DynamoDB, Lambda, API Gateway, S3, CloudFront)
├── src/                   # Backend application source code
│   ├── config/            # Configuration management
│   ├── types/             # TypeScript type definitions
│   ├── repositories/      # Data access layer (DynamoDB)
│   ├── services/          # Business logic (conversation, matching, location)
│   ├── handlers/          # Lambda function handlers
│   └── utils/             # Utility functions (validation, formatting, language)
├── frontend/              # React frontend application
│   ├── src/
│   │   ├── api/          # API client
│   │   ├── components/   # React components
│   │   ├── styles/       # CSS styles
│   │   └── types/        # TypeScript types
│   └── dist/             # Production build output
├── scripts/               # Deployment and utility scripts
│   ├── deploy.sh         # Infrastructure deployment (Linux/Mac)
│   ├── deploy.ps1        # Infrastructure deployment (Windows)
│   ├── deploy-frontend.sh # Frontend deployment (Linux/Mac)
│   ├── deploy-frontend.ps1 # Frontend deployment (Windows)
│   ├── seed-data.ts      # Database seeding script
│   └── README.md         # Scripts documentation
├── package.json           # Dependencies and scripts
├── tsconfig.json          # TypeScript configuration
├── jest.config.js         # Jest test configuration
├── cdk.json              # CDK configuration
├── DEPLOYMENT.md         # Detailed deployment guide
├── QUICK_START.md        # Quick start guide
└── README.md             # This file
```

## Development

### Build

```bash
npm run build
```

### Run Tests

```bash
npm test              # Run all tests
npm run test:watch    # Run tests in watch mode
```

### Local Development

For local development, you can run the frontend locally:

```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at `http://localhost:3000`.

**Note**: You'll need to deploy the backend infrastructure first, as the frontend needs to connect to the Lambda functions via API Gateway.

### Deploy Changes

After making changes:

**Backend changes:**
```bash
npm run build
npm run deploy          # or npm run deploy:windows
```

**Frontend changes:**
```bash
npm run deploy:frontend          # or npm run deploy:frontend:windows
```

**Infrastructure changes:**
```bash
# Edit infrastructure/stack.ts
npm run deploy          # or npm run deploy:windows
```

## API Endpoints

After deployment, your API will be available at the API Gateway endpoint.

### Chat Endpoint
```
POST /chat
```

Request body:
```json
{
  "message": "I need help finding food",
  "sessionId": "optional-session-id",
  "location": {
    "latitude": 47.6062,
    "longitude": -122.3321
  },
  "language": "en"
}
```

### Resource Search Endpoint
```
GET /resources?latitude=47.6062&longitude=-122.3321&category=FOOD&radius=5
```

Query parameters:
- `latitude` (required): User's latitude
- `longitude` (required): User's longitude
- `category` (required): One of FOOD, HOUSING, MENTAL_HEALTH, HEALTHCARE, EMPLOYMENT
- `radius` (optional): Search radius in miles (default: 5)
- `page` (optional): Page number for pagination (default: 1)
- `pageSize` (optional): Results per page (default: 10)

### Partner API Endpoints

Requires authentication headers:
- `X-API-Key`: Partner API key
- `X-Partner-Id`: Partner organization ID

```
GET    /partner/resources              # List partner's resources
POST   /partner/resources              # Create new resource
GET    /partner/resources/{resourceId} # Get specific resource
PUT    /partner/resources/{resourceId} # Update resource
DELETE /partner/resources/{resourceId} # Delete resource
```

## Testing

The project uses Jest for unit testing and fast-check for property-based testing. All tests are located alongside source files with `.test.ts` extension.

### Run All Tests
```bash
npm test
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

### Test Coverage
The test suite includes:
- Unit tests for all services, repositories, and handlers
- Property-based tests for correctness properties
- Integration tests for Lambda handlers
- Frontend component tests

## Monitoring and Logs

### View Lambda Logs
```bash
# Chat Handler
aws logs tail /aws/lambda/LocalLift-ChatHandler --follow

# Resource Search Handler
aws logs tail /aws/lambda/LocalLift-ResourceSearchHandler --follow

# Partner API Handler
aws logs tail /aws/lambda/LocalLift-PartnerApiHandler --follow
```

### View DynamoDB Data
```bash
# List tables
aws dynamodb list-tables

# Scan resources
aws dynamodb scan --table-name LocalLift-Resources --max-items 10
```

### Monitor Costs
```bash
aws ce get-cost-and-usage \
  --time-period Start=2024-01-01,End=2024-01-31 \
  --granularity MONTHLY \
  --metrics BlendedCost \
  --group-by Type=SERVICE
```

## Environment Variables

### Backend (Lambda Functions)
Configured automatically via CDK:
- `RESOURCES_TABLE_NAME`: DynamoDB resources table name
- `SESSIONS_TABLE_NAME`: DynamoDB sessions table name
- `PARTNERS_TABLE_NAME`: DynamoDB partners table name
- `AWS_REGION_NAME`: AWS region

### Frontend
Configured automatically by deployment script:
- `VITE_API_ENDPOINT`: API Gateway endpoint URL

See `.env.example` and `frontend/.env.example` for templates.

## AWS Free Tier Optimization

This application is designed to run within AWS Free Tier limits:
- **Lambda**: 1M free requests/month, 400,000 GB-seconds compute
- **DynamoDB**: 25 GB storage, 25 read/write capacity units
- **API Gateway**: 1M API calls/month (first 12 months)
- **S3**: 5 GB storage, 20,000 GET requests, 2,000 PUT requests
- **CloudFront**: 1 TB data transfer out, 10M HTTP/HTTPS requests
- **Bedrock**: Pay per use (not included in free tier)
- **Location Service**: Pay per use (not included in free tier)

**Estimated Monthly Cost**: $5-10 for light usage (mostly Bedrock and Location Service)

## Cleanup

To remove all deployed resources:

```bash
npm run cdk:destroy
```

Or manually:
```bash
aws cloudformation delete-stack --stack-name LocalLiftAIStack
```

**Warning**: This will permanently delete all data in DynamoDB tables. Export any important data first.

## Documentation

- **[QUICK_START.md](./QUICK_START.md)**: Get started in 5 minutes
- **[DEPLOYMENT.md](./DEPLOYMENT.md)**: Detailed deployment guide
- **[scripts/README.md](./scripts/README.md)**: Deployment scripts documentation
- **[SETUP.md](./SETUP.md)**: Development environment setup
- **[.kiro/specs/locallift-ai/](./kiro/specs/locallift-ai/)**: Feature specifications
  - `requirements.md`: System requirements
  - `design.md`: Architecture and design
  - `tasks.md`: Implementation tasks

## Features

- ✅ Natural language understanding powered by Amazon Bedrock
- ✅ Location-based resource search with proximity ranking
- ✅ Multi-language support (English and Spanish)
- ✅ Session management with conversation history
- ✅ Partner portal for resource management
- ✅ Responsive web interface
- ✅ Serverless architecture optimized for AWS Free Tier
- ✅ Property-based testing for correctness guarantees
- ✅ Comprehensive error handling and logging

## Contributing

This project follows a spec-driven development methodology. See the `.kiro/specs/` directory for feature specifications.

## Support

For issues or questions:
1. Check [DEPLOYMENT.md](./DEPLOYMENT.md) for deployment issues
2. Review CloudWatch Logs for runtime errors
3. Consult AWS documentation for service-specific issues
4. Check the GitHub repository for known issues

## License

MIT
