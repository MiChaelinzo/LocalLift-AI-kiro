# LocalLift AI Deployment Guide

This guide walks you through deploying the LocalLift AI application to AWS.

## Prerequisites

Before deploying, ensure you have:

1. **AWS Account**: An active AWS account with appropriate permissions
2. **AWS CLI**: Installed and configured with your credentials
   ```bash
   aws configure
   ```
3. **Node.js**: Version 18 or higher
4. **AWS CDK**: Installed globally
   ```bash
   npm install -g aws-cdk
   ```

## Deployment Steps

### Step 1: Install Dependencies

```bash
npm install
```

### Step 2: Configure AWS Credentials

Make sure your AWS credentials are configured:

```bash
aws configure
```

You'll need:
- AWS Access Key ID
- AWS Secret Access Key
- Default region (e.g., `us-east-1`)
- Default output format (e.g., `json`)

### Step 3: Bootstrap CDK (First Time Only)

If this is your first time using CDK in this AWS account/region:

```bash
npm run cdk:bootstrap
```

### Step 4: Deploy Infrastructure

**On Linux/Mac:**
```bash
npm run deploy
```

**On Windows:**
```powershell
npm run deploy:windows
```

This will:
- Build the TypeScript backend code
- Create DynamoDB tables (Resources, Sessions, Partners)
- Deploy Lambda functions (Chat Handler, Resource Search, Partner API)
- Set up API Gateway with endpoints
- Create S3 bucket for frontend hosting
- Configure CloudFront distribution

The deployment takes approximately 5-10 minutes.

### Step 5: Note the Stack Outputs

After deployment completes, you'll see outputs like:

```
Outputs:
LocalLiftAIStack.APIEndpoint = https://xxxxxxxxxx.execute-api.us-east-1.amazonaws.com/prod/
LocalLiftAIStack.CloudFrontURL = dxxxxxxxxxx.cloudfront.net
LocalLiftAIStack.WebsiteBucketName = locallift-frontend-xxxxxxxxxxxx
```

**Important**: Save these values, especially the API endpoint.

### Step 6: Deploy Frontend

**On Linux/Mac:**
```bash
npm run deploy:frontend
```

**On Windows:**
```powershell
npm run deploy:frontend:windows
```

This will:
- Create a `.env` file in the frontend directory with the API endpoint
- Build the frontend production bundle
- Upload the built files to S3
- Invalidate the CloudFront cache

### Step 7: Seed Initial Resource Data (Optional)

To populate the database with sample resources for testing:

```bash
npm run seed
```

This creates sample resources across all categories (food, housing, mental health, healthcare, employment) in the Seattle area.

### Step 8: Access Your Application

Your application is now live! Access it at:

```
https://[CloudFrontURL from outputs]
```

## API Endpoints

After deployment, your API will be available at the API Gateway endpoint:

### Chat Endpoint
```
POST https://[API-ENDPOINT]/chat
```

Request body:
```json
{
  "sessionId": "optional-session-id",
  "message": "I need help finding food",
  "location": {
    "latitude": 47.6062,
    "longitude": -122.3321
  },
  "language": "en"
}
```

### Resource Search Endpoint
```
GET https://[API-ENDPOINT]/resources?latitude=47.6062&longitude=-122.3321&category=FOOD&radius=5
```

### Partner API Endpoints
```
GET    https://[API-ENDPOINT]/partner/resources
POST   https://[API-ENDPOINT]/partner/resources
GET    https://[API-ENDPOINT]/partner/resources/{resourceId}
PUT    https://[API-ENDPOINT]/partner/resources/{resourceId}
DELETE https://[API-ENDPOINT]/partner/resources/{resourceId}
```

Headers required:
- `X-API-Key`: Your partner API key
- `X-Partner-Id`: Your partner ID

## Monitoring and Logs

### View Lambda Logs

```bash
# Chat Handler logs
aws logs tail /aws/lambda/LocalLift-ChatHandler --follow

# Resource Search Handler logs
aws logs tail /aws/lambda/LocalLift-ResourceSearchHandler --follow

# Partner API Handler logs
aws logs tail /aws/lambda/LocalLift-PartnerApiHandler --follow
```

### View DynamoDB Tables

```bash
# List tables
aws dynamodb list-tables

# Scan resources table
aws dynamodb scan --table-name LocalLift-Resources --max-items 10
```

## Updating the Application

### Update Backend Code

1. Make your code changes
2. Build the code: `npm run build`
3. Redeploy: `npm run deploy` (or `npm run deploy:windows`)

### Update Frontend Code

1. Make your code changes in the `frontend/` directory
2. Redeploy: `npm run deploy:frontend` (or `npm run deploy:frontend:windows`)

## Cost Optimization

LocalLift AI is designed to run on AWS Free Tier:

- **Lambda**: 1M free requests/month, 400,000 GB-seconds compute
- **DynamoDB**: 25 GB storage, 25 read/write capacity units
- **API Gateway**: 1M API calls/month (first 12 months)
- **S3**: 5 GB storage, 20,000 GET requests, 2,000 PUT requests
- **CloudFront**: 1 TB data transfer out, 10M HTTP/HTTPS requests
- **Bedrock**: Pay per use (not included in free tier)
- **Location Service**: Pay per use (not included in free tier)

**Note**: Bedrock and Location Service will incur charges. Monitor usage in AWS Cost Explorer.

## Troubleshooting

### Deployment Fails

1. **Check AWS credentials**: `aws sts get-caller-identity`
2. **Check CDK version**: `cdk --version` (should be 2.x)
3. **Check Node.js version**: `node --version` (should be 18+)
4. **View detailed errors**: Check CloudFormation console in AWS

### Lambda Function Errors

1. **Check CloudWatch Logs**: See "Monitoring and Logs" section above
2. **Check environment variables**: Ensure table names are correct
3. **Check IAM permissions**: Lambda role needs DynamoDB, Bedrock, Location Service access

### Frontend Not Loading

1. **Check S3 bucket**: Verify files were uploaded
2. **Check CloudFront**: May take 10-15 minutes to propagate
3. **Check browser console**: Look for CORS or API errors
4. **Verify API endpoint**: Check frontend/.env file

### Bedrock Access Denied

1. **Enable Bedrock models**: Go to AWS Bedrock console → Model access
2. **Request access**: Some models require explicit access request
3. **Check region**: Bedrock may not be available in all regions

## Cleanup

To remove all deployed resources:

```bash
# Delete CloudFormation stack
npm run cdk:destroy

# Or manually delete from AWS Console
aws cloudformation delete-stack --stack-name LocalLiftAIStack
```

**Warning**: This will delete all data in DynamoDB tables. Export any important data first.

## Security Considerations

### Production Deployment

For production use, consider:

1. **Enable authentication**: Add Cognito or API Gateway authorizers
2. **Use custom domain**: Configure Route 53 and ACM certificate
3. **Enable WAF**: Protect against common web exploits
4. **Encrypt data**: Enable encryption at rest for DynamoDB
5. **Implement rate limiting**: Protect against abuse
6. **Set up monitoring**: CloudWatch alarms for errors and usage
7. **Regular backups**: Enable point-in-time recovery for DynamoDB
8. **Secure API keys**: Use AWS Secrets Manager for partner API keys

### Environment Variables

Never commit sensitive data to version control:
- API keys
- AWS credentials
- Database connection strings

Use AWS Systems Manager Parameter Store or Secrets Manager for production secrets.

## Support

For issues or questions:
1. Check CloudWatch Logs for error details
2. Review AWS service quotas and limits
3. Consult AWS documentation for specific services
4. Check the GitHub repository for known issues

## Next Steps

After successful deployment:

1. **Test the application**: Try different queries and locations
2. **Add real resource data**: Replace sample data with actual community resources
3. **Configure partner access**: Set up partner organizations and API keys
4. **Monitor usage**: Set up CloudWatch dashboards and alarms
5. **Optimize costs**: Review AWS Cost Explorer and adjust resources as needed
6. **Enhance features**: Add new capabilities based on user feedback

---

**Congratulations!** Your LocalLift AI application is now deployed and ready to help people find community resources.
