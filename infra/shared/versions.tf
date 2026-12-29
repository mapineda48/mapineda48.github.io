terraform {
  required_version = "~> 1.17"

  # The same exact pins as in the folder above, for the same reason.
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "5.14.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "3.9.1"
    }
  }

  # This state lives in the account that it describes, so that other repositories
  # can read it. Settings come from backend.hcl (see README.md).
  backend "azurerm" {}
}

provider "azurerm" {
  features {}

  resource_providers_to_register = ["Microsoft.ManagedIdentity", "Microsoft.Storage"]
}
