from aws_cdk import App

from github_oidc import GitHubOidcStack, repository_subject


app = App(analytics_reporting=False)
repository = repository_subject(app, required=True)
assert repository is not None
reuse_provider = app.node.try_get_context("github_oidc_existing_provider")
if reuse_provider not in (None, "true", "false", True, False):
    raise ValueError("github_oidc_existing_provider must be true or false.")
GitHubOidcStack(
    app,
    "DaitaiWebGitHubOidc",
    repository=repository,
    reuse_provider=reuse_provider in ("true", True),
)
app.synth()
