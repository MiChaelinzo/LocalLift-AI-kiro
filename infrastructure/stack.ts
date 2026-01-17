import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

export class LocalLiftStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // DynamoDB Tables
    const resourcesTable = new dynamodb.Table(this, 'ResourcesTable', {
      tableName: 'LocalLift-Resources',
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      pointInTimeRecovery: true,
    });

    // GSI for category-based queries
    resourcesTable.addGlobalSecondaryIndex({
      indexName: 'CategoryIndex',
      partitionKey: { name: 'GSI1PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'GSI1SK', type: dynamodb.AttributeType.STRING },
    });

    const sessionsTable = new dynamodb.Table(this, 'SessionsTable', {
      tableName: 'LocalLift-Sessions',
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'ttl',
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const partnersTable = new dynamodb.Table(this, 'PartnersTable', {
      tableName: 'LocalLift-Partners',
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // S3 Bucket for frontend hosting
    const websiteBucket = new s3.Bucket(this, 'WebsiteBucket', {
      bucketName: `locallift-frontend-${this.account}`,
      websiteIndexDocument: 'index.html',
      websiteErrorDocument: 'error.html',
      publicReadAccess: false,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // CloudFront Origin Access Identity
    const originAccessIdentity = new cloudfront.OriginAccessIdentity(this, 'OAI');
    websiteBucket.grantRead(originAccessIdentity);

    // CloudFront Distribution
    const distribution = new cloudfront.Distribution(this, 'Distribution', {
      defaultBehavior: {
        origin: new origins.S3Origin(websiteBucket, {
          originAccessIdentity,
        }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
        },
      ],
    });

    // IAM Role for Lambda functions
    const lambdaRole = new iam.Role(this, 'LambdaExecutionRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
      ],
    });

    // Grant DynamoDB permissions
    resourcesTable.grantReadWriteData(lambdaRole);
    sessionsTable.grantReadWriteData(lambdaRole);
    partnersTable.grantReadWriteData(lambdaRole);

    // Grant Bedrock permissions
    lambdaRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: [
        'bedrock:InvokeModel',
        'bedrock:InvokeModelWithResponseStream',
      ],
      resources: ['*'],
    }));

    // Grant Location Service permissions
    lambdaRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: [
        'geo:SearchPlaceIndexForText',
        'geo:SearchPlaceIndexForPosition',
        'geo:CalculateRoute',
      ],
      resources: ['*'],
    }));

    // Lambda Functions
    const chatHandler = new lambda.Function(this, 'ChatHandler', {
      functionName: 'LocalLift-ChatHandler',
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'chat-handler.handler',
      code: lambda.Code.fromAsset('dist/handlers'),
      role: lambdaRole,
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
      environment: {
        RESOURCES_TABLE_NAME: resourcesTable.tableName,
        SESSIONS_TABLE_NAME: sessionsTable.tableName,
        PARTNERS_TABLE_NAME: partnersTable.tableName,
        AWS_REGION_NAME: this.region,
      },
    });

    const resourceSearchHandler = new lambda.Function(this, 'ResourceSearchHandler', {
      functionName: 'LocalLift-ResourceSearchHandler',
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'resource-search-handler.handler',
      code: lambda.Code.fromAsset('dist/handlers'),
      role: lambdaRole,
      timeout: cdk.Duration.seconds(15),
      memorySize: 256,
      environment: {
        RESOURCES_TABLE_NAME: resourcesTable.tableName,
        AWS_REGION_NAME: this.region,
      },
    });

    const partnerApiHandler = new lambda.Function(this, 'PartnerApiHandler', {
      functionName: 'LocalLift-PartnerApiHandler',
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'partner-api-handler.handler',
      code: lambda.Code.fromAsset('dist/handlers'),
      role: lambdaRole,
      timeout: cdk.Duration.seconds(15),
      memorySize: 256,
      environment: {
        RESOURCES_TABLE_NAME: resourcesTable.tableName,
        PARTNERS_TABLE_NAME: partnersTable.tableName,
        AWS_REGION_NAME: this.region,
      },
    });

    // API Gateway
    const api = new apigateway.RestApi(this, 'LocalLiftAPI', {
      restApiName: 'LocalLift AI API',
      description: 'API for LocalLift AI community resource discovery',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-Partner-Id'],
      },
    });

    // API Gateway Endpoints
    // Chat endpoint
    const chat = api.root.addResource('chat');
    chat.addMethod('POST', new apigateway.LambdaIntegration(chatHandler));

    // Resource search endpoint
    const resources = api.root.addResource('resources');
    resources.addMethod('GET', new apigateway.LambdaIntegration(resourceSearchHandler));

    // Partner API endpoints
    const partner = api.root.addResource('partner');
    const partnerResources = partner.addResource('resources');
    partnerResources.addMethod('GET', new apigateway.LambdaIntegration(partnerApiHandler));
    partnerResources.addMethod('POST', new apigateway.LambdaIntegration(partnerApiHandler));

    const partnerResource = partnerResources.addResource('{resourceId}');
    partnerResource.addMethod('GET', new apigateway.LambdaIntegration(partnerApiHandler));
    partnerResource.addMethod('PUT', new apigateway.LambdaIntegration(partnerApiHandler));
    partnerResource.addMethod('DELETE', new apigateway.LambdaIntegration(partnerApiHandler));

    // Outputs
    new cdk.CfnOutput(this, 'ResourcesTableName', {
      value: resourcesTable.tableName,
      description: 'DynamoDB Resources Table Name',
    });

    new cdk.CfnOutput(this, 'SessionsTableName', {
      value: sessionsTable.tableName,
      description: 'DynamoDB Sessions Table Name',
    });

    new cdk.CfnOutput(this, 'PartnersTableName', {
      value: partnersTable.tableName,
      description: 'DynamoDB Partners Table Name',
    });

    new cdk.CfnOutput(this, 'APIEndpoint', {
      value: api.url,
      description: 'API Gateway Endpoint',
    });

    new cdk.CfnOutput(this, 'CloudFrontURL', {
      value: distribution.distributionDomainName,
      description: 'CloudFront Distribution URL',
    });

    new cdk.CfnOutput(this, 'WebsiteBucketName', {
      value: websiteBucket.bucketName,
      description: 'S3 Website Bucket Name',
    });

    new cdk.CfnOutput(this, 'ChatHandlerArn', {
      value: chatHandler.functionArn,
      description: 'Chat Handler Lambda Function ARN',
    });

    new cdk.CfnOutput(this, 'ResourceSearchHandlerArn', {
      value: resourceSearchHandler.functionArn,
      description: 'Resource Search Handler Lambda Function ARN',
    });

    new cdk.CfnOutput(this, 'PartnerApiHandlerArn', {
      value: partnerApiHandler.functionArn,
      description: 'Partner API Handler Lambda Function ARN',
    });
  }
}
