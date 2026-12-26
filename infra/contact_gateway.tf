# -----------------------------------------------------------------------------
# Contact form: gateway on api.<domain>
# The way in for the form. Whoever learns the Function's hostname can reach it
# without passing here, but without the secret below it only answers an empty 404.
# The code and what it guarantees are described in contact-gateway.js.
# -----------------------------------------------------------------------------
resource "cloudflare_turnstile_widget" "contact" {
  account_id = var.cloudflare_account_id
  name       = "Contact form"
  domains    = ["www.${var.cloudflare_zone_name}"]
  mode       = "managed"
}

resource "cloudflare_workers_script" "contact_gateway" {
  account_id  = var.cloudflare_account_id
  script_name = "contact-gateway"

  main_module = "contact-gateway.js"
  content     = file("${path.module}/contact-gateway.js")

  bindings = [
    {
      # Not a password, but private: a secret binding hides it in the dashboard too.
      name = "FUNCTION_URL"
      type = "secret_text"
      text = "https://${azurerm_function_app_flex_consumption.contact.default_hostname}"
    },
    {
      name = "GATEWAY_SECRET"
      type = "secret_text"
      text = random_password.contact_gateway.result
    },
    {
      name = "TURNSTILE_SECRET"
      type = "secret_text"
      text = cloudflare_turnstile_widget.contact.secret
    },
    {
      name = "ALLOWED_ORIGIN"
      type = "plain_text"
      text = "https://www.${var.cloudflare_zone_name}"
    },
    {
      # Per visitor (an IPv4 address or an IPv6 /64) and per Cloudflare location,
      # and approximate. The Function has limits of its own, for all locations
      # together. The period can only be 10 or 60 seconds.
      name         = "RATE_LIMITER"
      type         = "ratelimit"
      namespace_id = "1001" # Any number that no other limit of the account uses
      simple = {
        limit  = 5
        period = 60
      }
    },
  ]

  compatibility_date = "2026-12-01"

  cache_options = {
    enabled = false
  }

  # No traces: their fetch spans record the Function's URL. No invocation logs
  # either: they keep the visitor's IP address and browser. What the Worker
  # writes itself has neither.
  observability = {
    enabled            = true
    head_sampling_rate = 1
    logs = {
      enabled            = true
      invocation_logs    = false
      head_sampling_rate = 1
      persist            = true
    }
    traces = {
      enabled            = false
      head_sampling_rate = 1
      persist            = true
    }
  }
}

# There is no origin: 100:: is the IPv6 discard prefix, and the route below
# answers everything.
resource "cloudflare_dns_record" "api" {
  zone_id = cloudflare_zone.main.id
  name    = "api.${var.cloudflare_zone_name}"
  type    = "AAAA"
  content = "100::"
  ttl     = 1 # Automatic, required when proxied
  proxied = true
  comment = "Managed by Terraform - contact form gateway"
}

resource "cloudflare_workers_route" "contact_gateway" {
  zone_id = cloudflare_zone.main.id
  pattern = "api.${var.cloudflare_zone_name}/*"
  script  = cloudflare_workers_script.contact_gateway.script_name
}

# Only the route above may reach the Worker, not a *.workers.dev address.
resource "cloudflare_workers_script_subdomain" "contact_gateway" {
  account_id       = var.cloudflare_account_id
  script_name      = cloudflare_workers_script.contact_gateway.script_name
  enabled          = false
  previews_enabled = false
}
