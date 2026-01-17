# LocalLift AI - Quick Start Guide

Get LocalLift AI up and running in minutes!

## Prerequisites

- AWS Account
- Node.js 18+ installed
- AWS CLI installed and configured
- AWS CDK installed globally: `npm install -g aws-cdk`

## 5-Minute Deployment

### Step 1: Configure AWS
```bash
aws configure
```
Enter your AWS credentials when prompted.

### Step 2: Deploy Infrastructure

**Linux/Mac:**
```bash
npm run deploy
```

**Windows:**
```powershell
npm run deploy:windows
```

Wait ~5-10 minutes for deployment to complete.

### Step 3: Deploy Frontend

**Linux/Mac:**
```bash
npm run deploy:frontend
```

**Windows:**
```powershell
npm run deploy:frontend:windows
```

Wait ~2-3 minutes for deployment to complete.

### Step 4: Seed Sample Data (Optional)
```bash
npm run seed
```

### Step 5: Access Your App

After deployment, you'll see output like:
```
Your application is now available at:
https://d1234567890.cloudfront.net
```

Open that URL in your browser!

## What You Get

✅ **Backend Infrastructure:**
- 3 Lambda functions (Chat, Resource Search, Partner API)
- 3 DynamoDB tables (Resources, Sessions, Partners)
- API Gateway with REST endpoints
- IAM roles with proper permissions

✅ **Frontend:**
- React web application
- Hosted on S3
- Delivered via CloudFront CDN
- HTTPS enabled

✅ **Sample Data:**
- 10 community resources in Seattle
- Covers all categories (food, housing, mental health, healthcare, employment)

## Test Your Deployment

### 1. Open the Frontend
Navigate to your CloudFront URL.

### 2. Try a Query
Type: "I need help finding food near me"

### 3. Provide Location
When prompted, allow location access or enter: Seattle, WA

### 4. View Results
You should see nearby food banks and soup kitchens!

## API Endpoints

Your API is available at: `https://[your-api-id].execute-api.[region].amazonaws.com/prod/`

### Chat Endpoint
```bash
curl -X POST https://[API-ENDPOINT]/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "I need help finding food",
    "location": {
      "latitude": 47.6062,
      "longitude": -122.3321
    }
  }'
```

### Resource Search Endpoint
```bash
curl "https://[API-ENDPOINT]/resources?latitude=47.6062&longitude=-122.3321&category=FOOD&radius=5"
```

## Common Issues

### "AWS credentials not configured"
Run: `aws configure`

### "CDK not found"
Install: `npm install -g aws-cdk`

### Frontend shows "Network Error"
- Wait 10-15 minutes for CloudFront to propagate
- Check that infrastructure was deployed first
- Verify API endpoint in browser console

### No resources found
Run: `npm run seed` to add sample data

## Next Steps

1. **Customize Resources**: Add real community resources for your area
2. **Configure Bedrock**: Enable Bedrock models in AWS console
3. **Set Up Location Service**: Create a Place Index in Amazon Location Service
4. **Add Authentication**: Implement Cognito for partner portal
5. **Monitor Usage**: Set up CloudWatch dashboards

## Cost Estimate

With AWS Free Tier:
- **First 12 months**: ~$5-10/month (mostly Bedrock usage)
- **After Free Tier**: ~$20-30/month for moderate usage

Most services (Lambda, DynamoDB, S3, CloudFront) stay within free tier limits for small-scale use.

## Get Help

- **Deployment Issues**: See [DEPLOYMENT.md](./DEPLOYMENT.md)
- **Script Documentation**: See [scripts/README.md](./scripts/README.md)
- **Architecture Details**: See [.kiro/specs/locallift-ai/design.md](./.kiro/specs/locallift-ai/design.md)

## Cleanup

To remove everything:
```bash
npm run cdk:destroy
```

**Warning**: This deletes all data permanently.

---

**Congratulations!** 🎉 Your LocalLift AI application is now live and helping people find community resources!
