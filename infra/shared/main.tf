# -----------------------------------------------------------------------------
# The storage account that the demos share
# Each repository has its own containers here, and keeps its Terraform state in
# "tfstate". README.md has the rules.
# -----------------------------------------------------------------------------
data "azurerm_client_config" "current" {}

resource "azurerm_resource_group" "shared" {
  name     = "rg-mapineda48-shared"
  location = "East US"
  tags     = local.tags

  lifecycle {
    prevent_destroy = true
  }
}

resource "random_string" "suffix" {
  length  = 14
  special = false
  upper   = false
}

resource "azurerm_storage_account" "shared" {
  name                     = "stshared${random_string.suffix.result}"
  resource_group_name      = azurerm_resource_group.shared.name
  location                 = azurerm_resource_group.shared.location
  account_tier             = "Standard"
  account_replication_type = "LRS"

  min_tls_version            = "TLS1_2"
  https_traffic_only_enabled = true

  # No container can be public, not even by mistake: the states have secrets.
  allow_nested_items_to_be_public = false

  # Only identities with a role get in. A key would open every container at once.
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

  tags = local.tags

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_storage_container" "tfstate" {
  name                  = "tfstate"
  storage_account_id    = azurerm_storage_account.shared.id
  container_access_type = "private"

  lifecycle {
    prevent_destroy = true
  }
}

# Every change writes a version, so old ones expire.
resource "azurerm_storage_management_policy" "shared" {
  storage_account_id = azurerm_storage_account.shared.id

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
resource "azurerm_role_assignment" "operator" {
  scope                = azurerm_storage_account.shared.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = data.azurerm_client_config.current.object_id
}

# -----------------------------------------------------------------------------
# One identity for each repository, for GitHub Actions and without a password
# The role covers what a repository needs here and nothing else in Azure: create
# containers, read and write blobs, and sign a SAS for its application.
# -----------------------------------------------------------------------------
resource "azurerm_user_assigned_identity" "repository" {
  for_each = local.repositories

  name                = "id-github-${each.key}"
  resource_group_name = azurerm_resource_group.shared.name
  location            = azurerm_resource_group.shared.location
  tags                = local.tags
}

resource "azurerm_federated_identity_credential" "repository" {
  for_each = local.repositories

  name                      = "github-${each.key}"
  user_assigned_identity_id = azurerm_user_assigned_identity.repository[each.key].id
  issuer                    = "https://token.actions.githubusercontent.com"
  audience                  = ["api://AzureADTokenExchange"]
  subject                   = each.value
}

resource "azurerm_role_assignment" "repository" {
  for_each = local.repositories

  scope                = azurerm_storage_account.shared.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = azurerm_user_assigned_identity.repository[each.key].principal_id
  principal_type       = "ServicePrincipal"
}
