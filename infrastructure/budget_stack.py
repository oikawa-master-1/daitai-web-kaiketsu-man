from aws_cdk import CfnOutput, CfnParameter, Stack
from aws_cdk import aws_budgets as budgets
from constructs import Construct


class BudgetStack(Stack):
    """Account-wide monitoring, including global services such as CloudFront."""

    def __init__(self, scope: Construct, construct_id: str) -> None:
        super().__init__(scope, construct_id)
        amount = CfnParameter(
            self, "MonthlyBudgetUsd", type="Number", default=5, min_value=0.01,
            description="Monthly account cost budget in USD.",
        )
        email = CfnParameter(
            self, "AlertEmail", type="String", no_echo=True,
            allowed_pattern=r"[^\s@]+@[^\s@]+\.[^\s@]+",
            description="Recipient email for AWS Budgets alerts.",
        )
        subscribers = [
            budgets.CfnBudget.SubscriberProperty(
                address=email.value_as_string, subscription_type="EMAIL",
            ),
        ]
        alerts = [
            budgets.CfnBudget.NotificationWithSubscribersProperty(
                notification=budgets.CfnBudget.NotificationProperty(
                    notification_type=kind,
                    comparison_operator="GREATER_THAN",
                    threshold=threshold,
                    threshold_type="PERCENTAGE",
                ),
                subscribers=subscribers,
            )
            for kind, threshold in [
                ("ACTUAL", 50), ("ACTUAL", 80), ("ACTUAL", 100),
                ("FORECASTED", 100),
            ]
        ]
        budget = budgets.CfnBudget(
            self, "MonthlyCostBudget",
            budget=budgets.CfnBudget.BudgetDataProperty(
                budget_name="daibuman-monthly-account-cost",
                budget_type="COST", time_unit="MONTHLY",
                budget_limit=budgets.CfnBudget.SpendProperty(
                    amount=amount.value_as_number, unit="USD",
                ),
                cost_types=budgets.CfnBudget.CostTypesProperty(
                    include_credit=True, include_refund=True, include_tax=True,
                    include_subscription=True, include_support=True,
                    include_recurring=True, include_other_subscription=True,
                    include_upfront=True, use_blended=False, use_amortized=False,
                ),
            ),
            notifications_with_subscribers=alerts,
        )
        CfnOutput(self, "BudgetName", value=budget.ref)
