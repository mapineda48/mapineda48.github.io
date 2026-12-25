# -----------------------------------------------------------------------------
# Random Strings for Unique Names
# Storage account names must be 3-24 characters, lowercase letters and numbers only
# Container names must be 3-63 characters, lowercase letters, numbers and hyphens
# -----------------------------------------------------------------------------
resource "random_string" "storage_account_suffix" {
  length  = 8
  special = false
  upper   = false
  numeric = true
}

resource "random_string" "container_suffix" {
  length  = 8
  special = false
  upper   = false
  numeric = true
}

resource "random_string" "deploy_container_suffix" {
  length  = 8
  special = false
  upper   = false
  numeric = true
}

resource "random_string" "servicebus_namespace_suffix" {
  length  = 8
  special = false
  upper   = false
  numeric = true
}

# -----------------------------------------------------------------------------
# Resource Group
# -----------------------------------------------------------------------------
resource "azurerm_resource_group" "main" {
  name     = var.resource_group_name
  location = var.location
  tags     = var.tags
}

# -----------------------------------------------------------------------------
# Service Bus Namespace (Basic - lowest cost)
# -----------------------------------------------------------------------------
resource "azurerm_servicebus_namespace" "main" {
  name                = "sb-mapineda48-${random_string.servicebus_namespace_suffix.result}"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name

  sku                 = "Basic"
  minimum_tls_version = "1.2"

  tags = var.tags
}

# -----------------------------------------------------------------------------
# Service Bus Queue: VPS control plane
# -----------------------------------------------------------------------------
resource "azurerm_servicebus_queue" "vps_control" {
  name         = "vps-control"
  namespace_id = azurerm_servicebus_namespace.main.id

  # Keep defaults minimal for Basic tier.
}

# Separate policies for least-privilege (send vs listen)
resource "azurerm_servicebus_queue_authorization_rule" "vps_control_sender" {
  name     = "vps-control-sender"
  queue_id = azurerm_servicebus_queue.vps_control.id

  listen = false
  send   = true
  manage = false
}

resource "azurerm_servicebus_queue_authorization_rule" "vps_control_listener" {
  name     = "vps-control-listener"
  queue_id = azurerm_servicebus_queue.vps_control.id

  listen = true
  send   = false
  manage = false
}

# -----------------------------------------------------------------------------
# Storage Account
# Security configuration:
# - TLS 1.2 minimum (Azure requires 1.2+ starting Aug 2025)
# - No public blob access allowed (blobs remain private)
# - Versioning enabled for data protection
# - Soft delete enabled for recovery
# -----------------------------------------------------------------------------
resource "azurerm_storage_account" "main" {
  name                     = "st${random_string.storage_account_suffix.result}"
  resource_group_name      = azurerm_resource_group.main.name
  location                 = azurerm_resource_group.main.location
  account_tier             = var.storage_account_tier
  account_replication_type = var.storage_account_replication_type

  # Security best practices
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false
  https_traffic_only_enabled      = true

  blob_properties {
    versioning_enabled       = true
    last_access_time_enabled = true
    change_feed_enabled      = true

    delete_retention_policy {
      days = 7
    }

    container_delete_retention_policy {
      days = 7
    }
  }

  tags = var.tags

  lifecycle {
    prevent_destroy = true
  }
}

# -----------------------------------------------------------------------------
# Blob Containers
# -----------------------------------------------------------------------------
resource "azurerm_storage_container" "main" {
  name                  = "data-${random_string.container_suffix.result}"
  storage_account_id    = azurerm_storage_account.main.id
  container_access_type = "private"

  lifecycle {
    prevent_destroy = true
  }
}

# Dedicated deploy container for VM runtime artifacts (certs, acme, etc.)
resource "azurerm_storage_container" "deploy" {
  name                  = "data-${random_string.deploy_container_suffix.result}"
  storage_account_id    = azurerm_storage_account.main.id
  container_access_type = "private"

  lifecycle {
    prevent_destroy = true
  }
}

# Public container - kept private for security
# Access should be controlled via SAS tokens or Azure AD authentication
resource "azurerm_storage_container" "public" {
  name                  = "public"
  storage_account_id    = azurerm_storage_account.main.id
  container_access_type = "private"

  lifecycle {
    prevent_destroy = true
  }
}
