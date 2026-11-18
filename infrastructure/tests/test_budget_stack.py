import unittest

from aws_cdk import App
from aws_cdk.assertions import Match, Template

from budget_stack import BudgetStack


class BudgetStackTest(unittest.TestCase):
    def test_monthly_account_budget_and_alerts(self):
        template = Template.from_stack(BudgetStack(App(analytics_reporting=False), "TestBudget"))
        template.resource_count_is("AWS::Budgets::Budget", 1)
        template.has_parameter("MonthlyBudgetUsd", {"Default": 5, "MinValue": 0.01})
        template.has_parameter("AlertEmail", {"NoEcho": True})
        template.has_resource_properties("AWS::Budgets::Budget", {
            "Budget": {
                "BudgetName": "daibuman-monthly-account-cost",
                "BudgetType": "COST", "TimeUnit": "MONTHLY",
                "BudgetLimit": {"Amount": {"Ref": "MonthlyBudgetUsd"}, "Unit": "USD"},
                "CostFilters": Match.absent(),
                "CostTypes": Match.object_like({
                    "IncludeCredit": True, "IncludeRefund": True, "IncludeTax": True,
                }),
            },
            "NotificationsWithSubscribers": [
                {
                    "Notification": {
                        "NotificationType": kind,
                        "ComparisonOperator": "GREATER_THAN",
                        "Threshold": threshold,
                        "ThresholdType": "PERCENTAGE",
                    },
                    "Subscribers": [{"SubscriptionType": "EMAIL", "Address": {"Ref": "AlertEmail"}}],
                }
                for kind, threshold in [
                    ("ACTUAL", 50), ("ACTUAL", 80), ("ACTUAL", 100), ("FORECASTED", 100),
                ]
            ],
        })
        resources = template.to_json()["Resources"].values()
        self.assertTrue(all(value["Type"] == "AWS::Budgets::Budget" for value in resources))
