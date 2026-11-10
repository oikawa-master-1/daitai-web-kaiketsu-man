import re

from aws_cdk import ArnFormat, CfnOutput, Stack
from aws_cdk import aws_iam as iam
from constructs import Construct


GITHUB_OIDC_HOST = "token.actions.githubusercontent.com"
GITHUB_OIDC_AUDIENCE = "sts.amazonaws.com"
INFRASTRUCTURE_ENVIRONMENT = "beta-infrastructure"
SITE_ENVIRONMENT = "beta-site"
SITE_STACK_NAME = "DaitaiWebBeta"
BOOTSTRAP_QUALIFIER = "hnb659fds"


def repository_subject(scope: Construct, *, required: bool = False) -> str | None:
    repository = scope.node.try_get_context("github_repository")
    owner_id = scope.node.try_get_context("github_owner_id")
    repository_id = scope.node.try_get_context("github_repository_id")

    if repository is None and not required and owner_id is None and repository_id is None:
        return None
    if not isinstance(repository, str) or not re.fullmatch(r"[A-Za-z0-9-]+/[A-Za-z0-9_.-]+", repository):
        raise ValueError("github_repository must use the OWNER/REPO form.")
    if owner_id is None and repository_id is None:
        return repository
    if not all(isinstance(value, str) and re.fullmatch(r"[1-9][0-9]*", value) for value in (owner_id, repository_id)):
        raise ValueError("github_owner_id and github_repository_id must both be positive IDs.")
    owner, name = repository.split("/")
    return f"{owner}@{owner_id}/{name}@{repository_id}"


def provider_arn(stack: Stack) -> str:
    return stack.format_arn(
        service="iam",
        region="",
        resource="oidc-provider",
        resource_name=GITHUB_OIDC_HOST,
        arn_format=ArnFormat.SLASH_RESOURCE_NAME,
    )


def github_environment_principal(arn: str, repository: str, environment: str) -> iam.WebIdentityPrincipal:
    return iam.WebIdentityPrincipal(
        arn,
        conditions={
            "StringEquals": {
                f"{GITHUB_OIDC_HOST}:aud": GITHUB_OIDC_AUDIENCE,
                f"{GITHUB_OIDC_HOST}:sub": f"repo:{repository}:environment:{environment}",
            },
        },
    )


def stack_read_arn(stack: Stack, stack_name: str) -> str:
    return stack.format_arn(
        service="cloudformation",
        resource="stack",
        resource_name=f"{stack_name}/*",
        arn_format=ArnFormat.SLASH_RESOURCE_NAME,
    )


class GitHubOidcStack(Stack):
    def __init__(
        self,
        scope: Construct,
        construct_id: str,
        *,
        repository: str,
        reuse_provider: bool = False,
    ) -> None:
        super().__init__(scope, construct_id)

        if reuse_provider:
            oidc_arn = provider_arn(self)
        else:
            provider = iam.CfnOIDCProvider(
                self,
                "GitHubProvider",
                url=f"https://{GITHUB_OIDC_HOST}",
                client_id_list=[GITHUB_OIDC_AUDIENCE],
            )
            oidc_arn = provider.ref

        # CDK deploy uploads the synthesized template to the bootstrap asset bucket.
        role_arns = [
            self.format_arn(
                service="iam",
                region="",
                resource="role",
                resource_name=f"cdk-{BOOTSTRAP_QUALIFIER}-{purpose}-role-{self.account}-{self.region}",
                arn_format=ArnFormat.SLASH_RESOURCE_NAME,
            )
            for purpose in ("deploy", "file-publishing")
        ]
        bootstrap_version_arn = self.format_arn(
            service="ssm",
            resource="parameter",
            resource_name=f"cdk-bootstrap/{BOOTSTRAP_QUALIFIER}/version",
            arn_format=ArnFormat.SLASH_RESOURCE_NAME,
        )
        infrastructure_role = iam.Role(
            self,
            "InfrastructureRole",
            assumed_by=github_environment_principal(oidc_arn, repository, INFRASTRUCTURE_ENVIRONMENT),
            inline_policies={
                "DeploySiteStack": iam.PolicyDocument(statements=[
                    iam.PolicyStatement(actions=["sts:AssumeRole"], resources=role_arns),
                    iam.PolicyStatement(
                        actions=["cloudformation:DescribeStacks", "cloudformation:GetTemplate"],
                        resources=[stack_read_arn(self, SITE_STACK_NAME)],
                    ),
                    iam.PolicyStatement(actions=["ssm:GetParameter"], resources=[bootstrap_version_arn]),
                ]),
            },
        )

        CfnOutput(self, "GitHubOidcProviderArn", value=oidc_arn)
        CfnOutput(self, "InfrastructureRoleArn", value=infrastructure_role.role_arn)
