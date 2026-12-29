# -----------------------------------------------------------------------------
# Contact form: the Worker on api.<domain>
# It stores each message in Neon and sends it with Resend. The code and what it
# guarantees are described in api/src/worker.js.
# -----------------------------------------------------------------------------
locals {
  contact_source  = "${path.module}/../api/src"
  contact_modules = setsubtract(fileset(local.contact_source, "*.js"), ["worker.js"])
}

resource "cloudflare_turnstile_widget" "contact" {
  account_id = var.cloudflare_account_id
  name       = "Contact form"
  domains    = ["www.${var.cloudflare_zone_name}"]
  mode       = "managed"
}

resource "cloudflare_workers_script" "contact_gateway" {
  account_id  = var.cloudflare_account_id
  script_name = "contact-gateway"

  main_module = "worker.js"
  content     = file("${local.contact_source}/worker.js")

  files = {
    for name in local.contact_modules : name => {
      content_file = "${local.contact_source}/${name}"
      content_type = "application/javascript+module"
    }
  }

  # For the provider bug explained in cloudflare_worker.tf.
  annotations = {
    workers_tag = substr(sha256(join("", [
      for name in sort(fileset(local.contact_source, "*.js")) : filesha256("${local.contact_source}/${name}")
    ])), 0, 24)
  }

  # The values of the two "inherit" bindings are loaded once with the API, so
  # they never reach the state (see README.md). With "strict", an apply that does
  # not find them fails instead of deploying a Worker without them.
  bindings_inherit = "strict"

  bindings = [
    {
      name = "DATABASE_URL"
      type = "inherit"
    },
    {
      name = "RESEND_API_KEY"
      type = "inherit"
    },
    {
      name = "CONTACT_FROM"
      type = "plain_text"
      text = var.contact_from
    },
    {
      # Not a password, but private: a secret binding hides it in the dashboard too.
      name = "CONTACT_TO"
      type = "secret_text"
      text = var.contact_to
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
      # and approximate. The limits that count for all locations together are in
      # the database. The period can only be 10 or 60 seconds.
      name         = "RATE_LIMITER"
      type         = "ratelimit"
      namespace_id = "1001" # Any number that no other limit of the account uses
      simple = {
        limit  = 5
        period = 60
      }
    },
    {
      # Emails sent while the database cannot count them: one key for everybody.
      name         = "UNCOUNTED_LIMITER"
      type         = "ratelimit"
      namespace_id = "1002"
      simple = {
        limit  = 1
        period = 60
      }
    },
  ]

  compatibility_date = "2026-12-01"

  cache_options = {
    enabled = false
  }

  # No traces and no invocation logs: both keep data of the visitor, such as the
  # browser and the location. What the Worker writes itself has none.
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

# Every day at 08:00 UTC, when it is night in Colombia: deletes the old messages.
resource "cloudflare_workers_cron_trigger" "contact_purge" {
  account_id  = var.cloudflare_account_id
  script_name = cloudflare_workers_script.contact_gateway.script_name
  schedules   = [{ cron = "0 8 * * *" }]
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
