# Credentials never go in these files:
#   Azure       az login, plus ARM_SUBSCRIPTION_ID
#   Cloudflare  CLOUDFLARE_API_TOKEN
#   Neon        NEON_API_KEY
provider "azurerm" {
  features {}

  # Since version 5 the provider registers nothing on its own.
  resource_providers_to_register = ["Microsoft.ManagedIdentity", "Microsoft.Storage"]
}

provider "cloudflare" {}

provider "neon" {}
