terraform {
  required_version = "~> 1.17"

  # Exact pins: provider upgrades are deliberate commits, never a side effect of init.
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "5.14.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "3.9.1"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "5.29.0"
    }
    neon = {
      source  = "neondatabase/neon"
      version = "0.19.0-beta.5"
    }
  }

  # Settings come from backend.hcl (see backend.hcl.example).
  backend "azurerm" {}
}
