variable "location" {
  description = "Azure region where resources will be created"
  type        = string
  default     = "East US"
}

variable "resource_group_name" {
  description = "Name of the resource group"
  type        = string
  default     = "rg-mapineda48-core"
}

variable "storage_account_tier" {
  description = "Tier of the storage account"
  type        = string
  default     = "Standard"
}

variable "storage_account_replication_type" {
  description = "Replication type for the storage account"
  type        = string
  default     = "LRS"
}

variable "dns_www_target" {
  description = "Target CNAME for www subdomain (e.g., username.github.io)"
  type        = string
  default     = "mapineda48.github.io"
}

# Cloudflare variables
variable "cloudflare_account_id" {
  description = "Cloudflare account ID. Set it with TF_VAR_cloudflare_account_id"
  type        = string
  sensitive   = true

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.cloudflare_account_id))
    error_message = "The Cloudflare account ID is 32 hexadecimal characters."
  }
}

variable "cloudflare_zone_name" {
  description = "Domain managed in Cloudflare; the CDN lives on its cdn subdomain"
  type        = string
  default     = "mapineda48.com"
}

# Cloudflare Worker settings
variable "worker_sas_ttl_seconds" {
  description = "SAS token TTL in seconds (how long the token is valid)"
  type        = number
  default     = 120

  validation {
    condition     = var.worker_sas_ttl_seconds >= 30 && var.worker_sas_ttl_seconds <= 3600
    error_message = "Keep the SAS between 30 seconds and 1 hour."
  }
}

variable "worker_edge_ttl_seconds" {
  description = "Edge cache TTL in seconds: how long a file deleted from Azure can still be served"
  type        = number
  default     = 3600
}

variable "worker_cache_version" {
  description = "Add 1 to empty the edge cache. Zone purges do not reach Workers Cache"
  type        = number
  default     = 1
}

variable "worker_browser_ttl_seconds" {
  description = "Browser cache TTL in seconds (Cache-Control max-age)"
  type        = number
  default     = 3600
}

# Repositories created after 15 July 2026, or renamed or transferred since then,
# have numeric IDs in this prefix, so ask GitHub instead of writing it by hand.
variable "tfstate_repositories" {
  description = "Repositories that keep their state in tfstate.tf: gh api repos/<owner>/<name>/actions/oidc/customization/sub --jq .sub_claim_prefix"
  type        = set(string)
  default     = []

  validation {
    condition     = alltrue([for prefix in var.tfstate_repositories : can(regex("^repo:[^:*/]+/[^:*/]+$", prefix))])
    error_message = "Use the prefix that GitHub gives, such as \"repo:owner/name\"."
  }
}

variable "tags" {
  description = "Tags to apply to all resources"
  type        = map(string)
  default = {
    Environment = "Production"
    ManagedBy   = "Terraform"
    Project     = "mapineda48-core"
  }
}
