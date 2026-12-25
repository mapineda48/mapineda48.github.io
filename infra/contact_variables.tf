# Settings of the contact form. The first two have no default because they are
# private: terraform.tfvars.example explains how to set them.

variable "neon_org_id" {
  description = "Neon organization that owns the project. Set it with TF_VAR_neon_org_id"
  type        = string
  sensitive   = true

  validation {
    condition     = can(regex("^org-[a-z0-9-]+$", var.neon_org_id))
    error_message = "The Neon organization ID starts with \"org-\"."
  }
}

variable "contact_to" {
  description = "Address that receives the messages of the contact form. Set it with TF_VAR_contact_to"
  type        = string
  sensitive   = true

  validation {
    condition     = can(regex("^[^@\\s<>,;]+@[^@\\s<>,;]+\\.[^@\\s<>,;]+$", var.contact_to))
    error_message = "Use one plain email address, without a name."
  }
}

variable "contact_from" {
  description = "Sender of the messages. Its domain must be verified in Resend"
  type        = string
  default     = "mapineda48.com <contact@mapineda48.com>"

  validation {
    condition     = can(regex("^([^<>\\r\\n]+ <[^@\\s<>]+@[^@\\s<>]+>|[^@\\s<>]+@[^@\\s<>]+)$", var.contact_from))
    error_message = "Use \"address@domain\" or \"Name <address@domain>\"."
  }
}
