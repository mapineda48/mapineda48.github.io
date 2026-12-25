# -----------------------------------------------------------------------------
# Budget alert for the whole subscription
# It only sends emails: Azure stops nothing when the budget runs out. What limits
# the bill is each resource, such as the single instance of the Function.
# -----------------------------------------------------------------------------
resource "azurerm_consumption_budget_subscription" "monthly" {
  name            = "monthly"
  subscription_id = "/subscriptions/${data.azurerm_client_config.current.subscription_id}"
  amount          = 5 # In the currency of the subscription, US dollars
  time_grain      = "Monthly"

  time_period {
    start_date = "2026-12-01T00:00:00Z" # Has to be the first day of a month
  }

  dynamic "notification" {
    for_each = {
      half     = { threshold = 50, type = "Actual" }
      all      = { threshold = 100, type = "Actual" }
      forecast = { threshold = 100, type = "Forecasted" }
    }
    content {
      operator       = "GreaterThanOrEqualTo"
      threshold      = notification.value.threshold
      threshold_type = notification.value.type
      contact_emails = [var.contact_to]
      contact_roles  = ["Owner"]
    }
  }
}
