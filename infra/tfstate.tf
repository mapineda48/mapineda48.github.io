# -----------------------------------------------------------------------------
# Terraform states of other repositories
# Some of them create short-lived machines from GitHub Actions, and the state has
# to outlive the job that made them. The state of this folder is not here: it has
# secrets, and lives in an account that nothing here manages (see README.md).
#
# The resource group is its own, so that destroying the rest does not reach it.
# -----------------------------------------------------------------------------
resource "azurerm_resource_group" "tfstate" {
  name     = "rg-mapineda48-states"
  location = var.location
  tags     = var.tags

  lifecycle {
    prevent_destroy = true
  }
}

resource "random_string" "tfstate_suffix" {
  length  = 18
  special = false
  upper   = false
}

resource "azurerm_storage_account" "tfstate" {
  name                     = "sttf${random_string.tfstate_suffix.result}"
  resource_group_name      = azurerm_resource_group.tfstate.name
  location                 = azurerm_resource_group.tfstate.location
  account_tier             = var.storage_account_tier
  account_replication_type = var.storage_account_replication_type

  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false
  https_traffic_only_enabled      = true

  # Only identities with a role get in. A key would open every state at once.
  shared_access_key_enabled       = false
  default_to_oauth_authentication = true

  # A lost state leaves machines running that nobody can destroy with Terraform.
  blob_properties {
    versioning_enabled = true

    delete_retention_policy {
      days = 30
    }

    container_delete_retention_policy {
      days = 30
    }
  }

  tags = var.tags

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_storage_container" "tfstate" {
  name                  = "tfstate"
  storage_account_id    = azurerm_storage_account.tfstate.id
  container_access_type = "private"

  lifecycle {
    prevent_destroy = true
  }
}

# Every apply writes a version, so old ones expire.
resource "azurerm_storage_management_policy" "tfstate" {
  storage_account_id = azurerm_storage_account.tfstate.id

  rule {
    name    = "delete-old-versions"
    enabled = true

    filters {
      blob_types = ["blockBlob"]
    }

    actions {
      version {
        delete_after_days_since_creation = 90
      }
    }
  }
}

# Being Owner of the subscription does not open the blobs without a key.
resource "azurerm_role_assignment" "tfstate_operator" {
  scope                = azurerm_storage_container.tfstate.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = data.azurerm_client_config.current.object_id
}

# -----------------------------------------------------------------------------
# Access from GitHub Actions, without a stored password
# One identity for all the repositories in var.tfstate_repositories, and only for
# jobs that run in their "tfstate" environment. It reaches this container and
# nothing else in Azure.
# -----------------------------------------------------------------------------
resource "azurerm_user_assigned_identity" "tfstate" {
  name                = "id-tfstate-github"
  resource_group_name = azurerm_resource_group.tfstate.name
  location            = azurerm_resource_group.tfstate.location
  tags                = var.tags
}

resource "azurerm_federated_identity_credential" "tfstate" {
  for_each = var.tfstate_repositories

  name                      = "github-${replace(each.key, "/[^A-Za-z0-9-]/", "-")}"
  user_assigned_identity_id = azurerm_user_assigned_identity.tfstate.id
  issuer                    = "https://token.actions.githubusercontent.com"
  audience                  = ["api://AzureADTokenExchange"]
  subject                   = "${each.value}:environment:tfstate"
}

resource "azurerm_role_assignment" "tfstate_github" {
  scope                = azurerm_storage_container.tfstate.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = azurerm_user_assigned_identity.tfstate.principal_id
  principal_type       = "ServicePrincipal"
}
