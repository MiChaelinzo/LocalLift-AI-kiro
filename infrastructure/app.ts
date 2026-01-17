#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { LocalLiftStack } from './stack';

const app = new cdk.App();

new LocalLiftStack(app, 'LocalLiftAIStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'us-east-1',
  },
  description: 'LocalLift AI - Community Resource Discovery System',
});

app.synth();
