# No keys or connection strings here: any stack that reads this state would copy
# them into its own plans. Fetch them with az when needed (see README.md).
# The storage account name is marked sensitive because the CDN hides it.

output "resource_group_name" {
  description = "Name of the resource group"
  value       = azurerm_resource_group.main.name
}

output "resource_group_id" {
  description = "ID of the resource group"
  value       = azurerm_resource_group.main.id
}

output "storage_account_name" {
  description = "Name of the storage account"
  value       = azurerm_storage_account.main.name
  sensitive   = true
}

output "storage_account_id" {
  description = "ID of the storage account"
  value       = azurerm_storage_account.main.id
  sensitive   = true
}

output "storage_account_primary_blob_endpoint" {
  description = "Primary blob endpoint of the storage account"
  value       = azurerm_storage_account.main.primary_blob_endpoint
  sensitive   = true
}

output "servicebus_namespace_name" {
  description = "Name of the Service Bus namespace"
  value       = azurerm_servicebus_namespace.main.name
}

output "servicebus_namespace_id" {
  description = "ID of the Service Bus namespace"
  value       = azurerm_servicebus_namespace.main.id
}

output "servicebus_namespace_endpoint" {
  description = "Service Bus namespace endpoint"
  value       = azurerm_servicebus_namespace.main.endpoint
}

output "servicebus_vps_control_queue_name" {
  description = "Queue name for VPS control events"
  value       = azurerm_servicebus_queue.vps_control.name
}

output "container_name" {
  description = "Name of the data blob container"
  value       = azurerm_storage_container.main.name
}

output "deploy_container_name" {
  description = "Name of the dedicated deploy blob container"
  value       = azurerm_storage_container.deploy.name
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
