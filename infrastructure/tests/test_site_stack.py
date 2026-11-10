import unittest

from aws_cdk import App
from aws_cdk.assertions import Match, Template

from site_stack import SiteStack


class SiteStackTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.template = Template.from_stack(SiteStack(App(analytics_reporting=False), "TestStack"))

    def test_bucket_and_cloudfront_access_are_private(self):
        self.template.has_resource("AWS::S3::Bucket", {
            "DeletionPolicy": "Retain",
            "UpdateReplacePolicy": "Retain",
            "Properties": {
                "PublicAccessBlockConfiguration": {
                    "BlockPublicAcls": True,
                    "BlockPublicPolicy": True,
                    "IgnorePublicAcls": True,
                    "RestrictPublicBuckets": True,
                },
                "OwnershipControls": {"Rules": [{"ObjectOwnership": "BucketOwnerEnforced"}]},
                "WebsiteConfiguration": Match.absent(),
            },
        })
        self.template.has_resource_properties("AWS::CloudFront::OriginAccessControl", {
            "OriginAccessControlConfig": {
                "OriginAccessControlOriginType": "s3",
                "SigningBehavior": "always",
                "SigningProtocol": "sigv4",
            },
        })
        statements = next(iter(self.template.find_resources("AWS::S3::BucketPolicy").values()))[
            "Properties"]["PolicyDocument"]["Statement"]
        cloudfront_actions = set()
        for statement in statements:
            if statement["Effect"] != "Allow":
                continue
            self.assertEqual(statement["Principal"], {"Service": "cloudfront.amazonaws.com"})
            self.assertIn("AWS:SourceArn", statement["Condition"]["StringEquals"])
            action = statement["Action"]
            cloudfront_actions.update([action] if isinstance(action, str) else action)
        self.assertEqual(cloudfront_actions, {"s3:GetObject", "s3:ListBucket"})

    def test_distribution_rewrites_pages_and_separates_cache_policy(self):
        self.template.has_resource_properties("AWS::CloudFront::Distribution", {
            "DistributionConfig": {
                "Aliases": Match.absent(),
                "DefaultRootObject": "index.html",
                "DefaultCacheBehavior": {
                    "AllowedMethods": ["GET", "HEAD"],
                    "ViewerProtocolPolicy": "redirect-to-https",
                    "CachePolicyId": "4135ea2d-6df8-44a3-9df3-4b5a84be39ad",
                    "FunctionAssociations": [{"EventType": "viewer-request", "FunctionARN": Match.any_value()}],
                },
                "CacheBehaviors": [{
                    "PathPattern": "/_next/static/*",
                    "AllowedMethods": ["GET", "HEAD"],
                    "ViewerProtocolPolicy": "redirect-to-https",
                    "CachePolicyId": "658327ea-f89d-4fab-a63d-7e88639e58f6",
                }],
                "CustomErrorResponses": [{
                    "ErrorCode": 404,
                    "ErrorCachingMinTTL": 0,
                    "ResponseCode": 404,
                    "ResponsePagePath": "/404.html",
                }],
            },
        })
        self.template.has_resource_properties("AWS::CloudFront::Function", {
            "AutoPublish": True,
            "FunctionConfig": {"Runtime": "cloudfront-js-2.0"},
        })

    def test_outputs_identify_publish_target(self):
        for output in ("SiteUrl", "SiteBucketName", "DistributionId"):
            self.template.has_output(output, {"Value": Match.any_value()})


if __name__ == "__main__":
    unittest.main()
