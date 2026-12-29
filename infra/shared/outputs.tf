# What the other repositories read from this state. No keys here, and nothing
# about the site, the CDN or the contact form.

output "resource_group_name" {
  description = "Resource group of the shared storage"
  value       = azurerm_resource_group.shared.name
}

output "storage_account_name" {
  description = "Shared storage account. Private: never write it in a repository or in a log"
  value       = azurerm_storage_account.shared.name
  sensitive   = true
}

output "storage_account_id" {
  description = "Its resource ID, to create containers in it"
  value       = azurerm_storage_account.shared.id
  sensitive   = true
}

output "client_ids" {
  description = "Client ID of the identity of each repository"
  value       = { for name, identity in azurerm_user_assigned_identity.repository : name => identity.client_id }
  sensitive   = true
}
