# What the steps after the first apply need (see README.md). The names are
# sensitive because each one leads to a private hostname.

output "contact_turnstile_site_key" {
  description = "Turnstile site key for the contact form. It is public: the page includes it"
  value       = cloudflare_turnstile_widget.contact.sitekey
}

output "contact_key_vault_name" {
  description = "Vault where database-url and resend-api-key are loaded"
  value       = azurerm_key_vault.contact.name
  sensitive   = true
}

output "contact_function_app_name" {
  description = "Function app where GitHub Actions deploys api/"
  value       = azurerm_function_app_flex_consumption.contact.name
  sensitive   = true
}

output "contact_function_app_id" {
  description = "Resource ID of the Function app, to refresh its Key Vault references"
  value       = azurerm_function_app_flex_consumption.contact.id
  sensitive   = true
}

output "contact_deploy_client_id" {
  description = "Client ID of the identity that GitHub Actions uses to deploy"
  value       = azurerm_user_assigned_identity.contact_deploy.client_id
  sensitive   = true
}
