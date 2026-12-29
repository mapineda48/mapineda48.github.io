# No keys or connection strings here: any stack that reads this state would copy
# them into its own plans. Fetch them with az when needed (see README.md).
# The storage account names are marked sensitive because this repository is
# public and the CDN hides its own.

output "resource_group_name" {
  description = "Name of the resource group"
  value       = azurerm_resource_group.main.name
}

output "resource_group_id" {
  description = "ID of the resource group"
  value       = azurerm_resource_group.main.id
}

output "cdn_storage_account_name" {
  description = "Name of the storage account behind the CDN"
  value       = azurerm_storage_account.cdn.name
  sensitive   = true
}

output "public_container_name" {
  description = "Name of the public blob container (private access - use SAS tokens)"
  value       = azurerm_storage_container.public.name
}

# Cloudflare Outputs
output "cloudflare_zone_id" {
  description = "Cloudflare Zone ID"
  value       = cloudflare_zone.main.id
}

output "cloudflare_zone_name" {
  description = "Cloudflare Zone Name"
  value       = cloudflare_zone.main.name
}

output "cloudflare_zone_name_servers" {
  description = "Cloudflare name servers for zone"
  value       = cloudflare_zone.main.name_servers
}

output "cloudflare_zone_status" {
  description = "Cloudflare zone status"
  value       = cloudflare_zone.main.status
}

output "cloudflare_cdn_url" {
  description = "Cloudflare CDN URL for Azure Blob Storage"
  value       = "https://cdn.${var.cloudflare_zone_name}"
}

output "cloudflare_worker_name" {
  description = "Cloudflare Worker script name"
  value       = cloudflare_workers_script.sas_gateway.script_name
}

output "cdn_example_url" {
  description = "Example URL to test CDN access to public container"
  value       = "https://cdn.${var.cloudflare_zone_name}/public/<blob-name>"
}

# Terraform states of other repositories
output "tfstate_storage_account_name" {
  description = "Account with the Terraform states of other repositories"
  value       = azurerm_storage_account.tfstate.name
  sensitive   = true
}

output "tfstate_client_id" {
  description = "Client ID that GitHub Actions uses to reach those states"
  value       = azurerm_user_assigned_identity.tfstate.client_id
  sensitive   = true
}
