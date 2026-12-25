# Credentials never go in these files:
#   Azure       az login, plus ARM_SUBSCRIPTION_ID
#   Cloudflare  CLOUDFLARE_API_TOKEN
#   Neon        NEON_API_KEY
provider "azurerm" {
  features {}

  # Since version 5 the provider registers nothing on its own. These are the
  # services that the contact form uses, spelled exactly as Azure lists them.
  resource_providers_to_register = [
    "Microsoft.KeyVault",
    "Microsoft.ManagedIdentity",
    "Microsoft.OperationalInsights",
    "Microsoft.Storage",
    "Microsoft.Web",
    "microsoft.insights",
  ]
}

provider "cloudflare" {}

provider "neon" {}
