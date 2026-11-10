from aws_cdk import App

from github_oidc import SITE_STACK_NAME, repository_subject
from site_stack import SiteStack

app = App(analytics_reporting=False)
SiteStack(app, SITE_STACK_NAME, github_repository=repository_subject(app))
app.synth()
