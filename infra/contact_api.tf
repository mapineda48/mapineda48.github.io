# -----------------------------------------------------------------------------
# Contact form: Azure Function
# The Worker in contact_gateway.tf calls it. Its hostname is private, so never
# write the real name in this repository (see README.md). What protects it is the
# secret below, not the name.
# -----------------------------------------------------------------------------
data "azurerm_client_config" "current" {}

resource "random_string" "contact_suffix" {
  length  = 8
  special = false
  upper   = false
}

# Shared by the Worker and the Function, which answers 404 to anyone without it.
resource "random_password" "contact_gateway" {
  length  = 64
  special = false # It travels in a header
}

# -----------------------------------------------------------------------------
# Deployment storage
# The Function keeps its package and its own keys here. It is a separate account
# so that the key it holds does not open the files of the CDN.
# -----------------------------------------------------------------------------
resource "azurerm_storage_account" "contact" {
  name                     = "stfn${random_string.contact_suffix.result}"
  resource_group_name      = azurerm_resource_group.main.name
  location                 = azurerm_resource_group.main.location
  account_tier             = "Standard"
  account_replication_type = "LRS"

  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false
  https_traffic_only_enabled      = true

  tags = var.tags
}

resource "azurerm_storage_container" "contact" {
  name                  = "deploy"
  storage_account_id    = azurerm_storage_account.contact.id
  container_access_type = "private"
}

# -----------------------------------------------------------------------------
# Logs: 30 days, and a daily cap that stays inside the 5 GB free each month
# -----------------------------------------------------------------------------
resource "azurerm_log_analytics_workspace" "contact" {
  name                = "log-contact"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  sku                 = "PerGB2018"
  retention_in_days   = 30
  daily_quota_gb      = 0.1
  tags                = var.tags
}

resource "azurerm_application_insights" "contact" {
  name                 = "appi-contact"
  resource_group_name  = azurerm_resource_group.main.name
  location             = azurerm_resource_group.main.location
  application_type     = "web"
  workspace_id         = azurerm_log_analytics_workspace.contact.id
  retention_in_days    = 30
  daily_data_cap_in_gb = 0.1
  tags                 = var.tags
}

# -----------------------------------------------------------------------------
# Key Vault
# Terraform creates the vault and says who can use it, but not the secrets. They
# are loaded once with az, so they never reach the state (see README.md).
# -----------------------------------------------------------------------------
resource "azurerm_key_vault" "contact" {
  name                       = "kv-contact-${random_string.contact_suffix.result}"
  resource_group_name        = azurerm_resource_group.main.name
  location                   = azurerm_resource_group.main.location
  tenant_id                  = data.azurerm_client_config.current.tenant_id
  sku_name                   = "standard"
  rbac_authorization_enabled = true
  soft_delete_retention_days = 7
  tags                       = var.tags
}

# Even the owner of the subscription needs a role to write secrets.
resource "azurerm_role_assignment" "contact_vault_operator" {
  scope                = azurerm_key_vault.contact.id
  role_definition_name = "Key Vault Secrets Officer"
  principal_id         = data.azurerm_client_config.current.object_id
}

resource "azurerm_role_assignment" "contact_vault_function" {
  scope                = azurerm_key_vault.contact.id
  role_definition_name = "Key Vault Secrets User"
  principal_id         = azurerm_function_app_flex_consumption.contact.identity[0].principal_id
  principal_type       = "ServicePrincipal"
}

# -----------------------------------------------------------------------------
# Function app (Flex Consumption: it scales to zero)
# -----------------------------------------------------------------------------
resource "azurerm_service_plan" "contact" {
  name                = "asp-contact"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  os_type             = "Linux"
  sku_name            = "FC1"
  tags                = var.tags
}

resource "azurerm_function_app_flex_consumption" "contact" {
  name                = "func-contact-${random_string.contact_suffix.result}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.contact.id

  storage_container_type      = "blobContainer"
  storage_container_endpoint  = "${azurerm_storage_account.contact.primary_blob_endpoint}${azurerm_storage_container.contact.name}"
  storage_authentication_type = "StorageAccountConnectionString"
  storage_access_key          = azurerm_storage_account.contact.primary_access_key

  # The smallest size and a single instance: a cap on the bill, not a target.
  # The Function mostly waits for others, so one instance can take 10 at a time.
  runtime_name           = "node"
  runtime_version        = "26"
  instance_memory_in_mb  = 512
  maximum_instance_count = 1
  http_concurrency       = 10

  https_only                                     = true
  webdeploy_publish_basic_authentication_enabled = false

  identity {
    type = "SystemAssigned"
  }

  # No CORS: browsers talk to the Worker, never to this app.
  site_config {
    minimum_tls_version                    = "1.2"
    scm_minimum_tls_version                = "1.2"
    application_insights_connection_string = azurerm_application_insights.contact.connection_string
  }

  # On the first apply the two references cannot be resolved: the secrets do not
  # exist yet, and the identity has no role until the app exists. README.md has
  # the command that makes Azure try again.
  app_settings = {
    DATABASE_URL   = "@Microsoft.KeyVault(VaultName=${azurerm_key_vault.contact.name};SecretName=database-url)"
    RESEND_API_KEY = "@Microsoft.KeyVault(VaultName=${azurerm_key_vault.contact.name};SecretName=resend-api-key)"
    GATEWAY_SECRET = random_password.contact_gateway.result
    CONTACT_FROM   = var.contact_from
    CONTACT_TO     = var.contact_to

    # The default is 100 MB. The Worker sends 16 KB and what it knows of the visitor.
    FUNCTIONS_REQUEST_BODY_SIZE_LIMIT = "65536"
  }

  tags = var.tags
}

# -----------------------------------------------------------------------------
# Deployment from GitHub Actions, without a stored password
# Azure trusts jobs of this repository that run in the "contact-api" environment.
# -----------------------------------------------------------------------------
resource "azurerm_user_assigned_identity" "contact_deploy" {
  name                = "id-contact-deploy"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  tags                = var.tags
}

# Repositories created after 15 July 2026, or renamed or transferred since then,
# put numeric IDs in the subject. This one is older and does not. To check it:
# gh api repos/mapineda48/mapineda48.github.io/actions/oidc/customization/sub
resource "azurerm_federated_identity_credential" "contact_deploy" {
  name                      = "github-contact-api"
  user_assigned_identity_id = azurerm_user_assigned_identity.contact_deploy.id
  issuer                    = "https://token.actions.githubusercontent.com"
  audience                  = ["api://AzureADTokenExchange"]
  subject                   = "repo:mapineda48/mapineda48.github.io:environment:contact-api"
}

resource "azurerm_role_assignment" "contact_deploy" {
  scope                = azurerm_function_app_flex_consumption.contact.id
  role_definition_name = "Website Contributor"
  principal_id         = azurerm_user_assigned_identity.contact_deploy.principal_id
  principal_type       = "ServicePrincipal"
}
