import json
import unittest

from aws_cdk import App
from aws_cdk.assertions import Template

from github_oidc import GitHubOidcStack, repository_subject
from site_stack import SiteStack


REPOSITORY = "example-owner/example-repo"
ISSUER = "token.actions.githubusercontent.com"


def role_properties(template: Template) -> dict:
    (role,) = template.find_resources("AWS::IAM::Role").values()
    return role["Properties"]


class GitHubOidcTest(unittest.TestCase):
    def assert_trust(self, properties: dict, environment: str):
        (trust,) = properties["AssumeRolePolicyDocument"]["Statement"]
        self.assertEqual(trust["Action"], "sts:AssumeRoleWithWebIdentity")
        self.assertEqual(trust["Condition"]["StringEquals"], {
            f"{ISSUER}:aud": "sts.amazonaws.com",
            f"{ISSUER}:sub": f"repo:{REPOSITORY}:environment:{environment}",
        })

    def test_infrastructure_role_uses_bootstrap_roles_in_the_same_environment(self):
        template = Template.from_stack(GitHubOidcStack(App(), "Oidc", repository=REPOSITORY))
        template.has_resource_properties("AWS::IAM::OIDCProvider", {
            "Url": f"https://{ISSUER}",
            "ClientIdList": ["sts.amazonaws.com"],
        })
        properties = role_properties(template)
        self.assert_trust(properties, "beta-infrastructure")
        statements = properties["Policies"][0]["PolicyDocument"]["Statement"]
        (assume_role, read_stack, read_bootstrap) = statements
        self.assertEqual(assume_role["Action"], "sts:AssumeRole")
        self.assertEqual(len(assume_role["Resource"]), 2)
        for arn, purpose in zip(assume_role["Resource"], ("deploy", "file-publishing")):
            parts = arn["Fn::Join"][1]
            self.assertIn(f":role/cdk-hnb659fds-{purpose}-role-", parts)
            self.assertIn({"Ref": "AWS::AccountId"}, parts)
            self.assertIn({"Ref": "AWS::Region"}, parts)
        self.assertEqual(read_stack["Action"], ["cloudformation:DescribeStacks", "cloudformation:GetTemplate"])
        self.assertIn(":stack/DaitaiWebBeta/*", json.dumps(read_stack["Resource"]))
        self.assertEqual(read_bootstrap["Action"], "ssm:GetParameter")
        self.assertIn(":parameter/cdk-bootstrap/hnb659fds/version", json.dumps(read_bootstrap["Resource"]))
        self.assertIn("InfrastructureRoleArn", template.to_json()["Outputs"])

    def test_existing_provider_is_referenced_without_creating_another(self):
        template = Template.from_stack(GitHubOidcStack(App(), "Oidc", repository=REPOSITORY, reuse_provider=True))
        template.resource_count_is("AWS::IAM::OIDCProvider", 0)
        self.assertIn(f":oidc-provider/{ISSUER}", json.dumps(role_properties(template)["AssumeRolePolicyDocument"]))

    def test_publish_role_can_only_publish_objects_and_read_the_site_stack(self):
        site = SiteStack(App(), "DaitaiWebBeta", github_repository=REPOSITORY)
        template = Template.from_stack(site)
        properties = role_properties(template)
        self.assert_trust(properties, "beta-site")
        statements = properties["Policies"][0]["PolicyDocument"]["Statement"]
        (bucket,) = template.find_resources("AWS::S3::Bucket")
        self.assertEqual(statements[0]["Action"], "s3:ListBucket")
        self.assertEqual(statements[0]["Resource"], {"Fn::GetAtt": [bucket, "Arn"]})
        self.assertEqual(set(statements[1]["Action"]), {"s3:GetObject", "s3:PutObject", "s3:AbortMultipartUpload"})
        self.assertEqual(statements[1]["Resource"], {"Fn::Join": ["", [{"Fn::GetAtt": [bucket, "Arn"]}, "/*"]]})
        self.assertEqual(statements[2]["Action"], "cloudformation:DescribeStacks")
        self.assertIn(":stack/DaitaiWebBeta/*", json.dumps(statements[2]["Resource"]))
        self.assertIn("SitePublishRoleArn", template.to_json()["Outputs"])

    def test_default_synth_has_no_oidc_role(self):
        self.assertIsNone(repository_subject(App()))
        Template.from_stack(SiteStack(App(), "Local")).resource_count_is("AWS::IAM::Role", 0)

    def test_repository_context_limits_subject_to_a_repository_name_and_optional_immutable_ids(self):
        self.assertEqual(repository_subject(App(context={"github_repository": REPOSITORY})), REPOSITORY)
        self.assertEqual(repository_subject(App(context={
            "github_repository": REPOSITORY,
            "github_owner_id": "123",
            "github_repository_id": "456",
        })), "example-owner@123/example-repo@456")
        with self.assertRaisesRegex(ValueError, "positive IDs"):
            repository_subject(App(context={"github_repository": REPOSITORY, "github_owner_id": "123"}))
        with self.assertRaisesRegex(ValueError, "OWNER/REPO"):
            repository_subject(App(context={"github_repository": "example-owner/*"}))


if __name__ == "__main__":
    unittest.main()
