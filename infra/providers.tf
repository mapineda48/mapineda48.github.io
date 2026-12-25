# Credentials never go in these files:
#   Azure       az login, plus ARM_SUBSCRIPTION_ID
#   Cloudflare  CLOUDFLARE_API_TOKEN
provider "azurerm" {
  features {}
}

provider "cloudflare" {}
