from pathlib import Path

from aws_cdk import CfnOutput, Duration, RemovalPolicy, Stack
from aws_cdk import aws_cloudfront as cloudfront
from aws_cdk import aws_cloudfront_origins as origins
from aws_cdk import aws_iam as iam
from aws_cdk import aws_s3 as s3
from constructs import Construct

from github_oidc import SITE_ENVIRONMENT, github_environment_principal, provider_arn, stack_read_arn


class SiteStack(Stack):
    def __init__(self, scope: Construct, construct_id: str, *, github_repository: str | None = None) -> None:
        super().__init__(scope, construct_id)

        bucket = s3.Bucket(
            self,
            "SiteBucket",
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
            object_ownership=s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
            encryption=s3.BucketEncryption.S3_MANAGED,
            enforce_ssl=True,
            removal_policy=RemovalPolicy.RETAIN,
        )
        # LIST lets S3 distinguish missing objects (404) from denied requests (403).
        origin = origins.S3BucketOrigin.with_origin_access_control(
            bucket,
            origin_access_levels=[cloudfront.AccessLevel.READ, cloudfront.AccessLevel.LIST],
        )
        route_function = cloudfront.Function(
            self,
            "StaticRouteRewrite",
            code=cloudfront.FunctionCode.from_file(
                file_path=str(Path(__file__).with_name("viewer-request.js")),
            ),
            runtime=cloudfront.FunctionRuntime.JS_2_0,
        )

        distribution = cloudfront.Distribution(
            self,
            "SiteDistribution",
            default_root_object="index.html",
            default_behavior=cloudfront.BehaviorOptions(
                origin=origin,
                allowed_methods=cloudfront.AllowedMethods.ALLOW_GET_HEAD,
                viewer_protocol_policy=cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                cache_policy=cloudfront.CachePolicy.CACHING_DISABLED,
                function_associations=[
                    cloudfront.FunctionAssociation(
                        function=route_function,
                        event_type=cloudfront.FunctionEventType.VIEWER_REQUEST,
                    ),
                ],
            ),
            additional_behaviors={
                "/_next/static/*": cloudfront.BehaviorOptions(
                    origin=origin,
                    allowed_methods=cloudfront.AllowedMethods.ALLOW_GET_HEAD,
                    viewer_protocol_policy=cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                    cache_policy=cloudfront.CachePolicy.CACHING_OPTIMIZED,
                ),
            },
            error_responses=[
                cloudfront.ErrorResponse(
                    http_status=404,
                    response_http_status=404,
                    response_page_path="/404.html",
                    ttl=Duration.seconds(0),
                ),
            ],
        )

        CfnOutput(self, "SiteUrl", value=f"https://{distribution.distribution_domain_name}")
        CfnOutput(self, "SiteBucketName", value=bucket.bucket_name)
        CfnOutput(self, "DistributionId", value=distribution.distribution_id)

        if github_repository is not None:
            publish_role = iam.Role(
                self,
                "SitePublishRole",
                assumed_by=github_environment_principal(provider_arn(self), github_repository, SITE_ENVIRONMENT),
                inline_policies={
                    "PublishSiteFiles": iam.PolicyDocument(statements=[
                        iam.PolicyStatement(actions=["s3:ListBucket"], resources=[bucket.bucket_arn]),
                        iam.PolicyStatement(
                            actions=["s3:GetObject", "s3:PutObject", "s3:AbortMultipartUpload"],
                            resources=[bucket.arn_for_objects("*")],
                        ),
                        iam.PolicyStatement(
                            actions=["cloudformation:DescribeStacks"],
                            resources=[stack_read_arn(self, self.stack_name)],
                        ),
                    ]),
                },
            )
            CfnOutput(self, "SitePublishRoleArn", value=publish_role.role_arn)
