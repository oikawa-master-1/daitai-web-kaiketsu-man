from aws_cdk import App

from budget_stack import BudgetStack

app = App(analytics_reporting=False)
BudgetStack(app, "DaitaiWebCostMonitoring")
app.synth()
