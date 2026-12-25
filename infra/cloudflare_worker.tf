# -----------------------------------------------------------------------------
# CDN gateway: serves the private "public" container on cdn.<domain>.
# The code and what it guarantees are described in worker.js.
# -----------------------------------------------------------------------------
locals {
  worker_pages = fileset("${path.module}/www", "*.html")
}

resource "cloudflare_workers_script" "sas_gateway" {
  account_id  = var.cloudflare_account_id
  script_name = "sas-gateway"

  main_module = "worker.js"
  content     = file("${path.module}/worker.js")

  # Error pages, imported by worker.js as text modules
  files = {
    for page in local.worker_pages : page => {
      content_file = "${path.module}/www/${page}"
      content_type = "text/plain"
    }
  }

  # Provider 5.29.0 uploads a change made only in "files" but then fails on the
  # etag. Tagging the version with a hash of everything avoids it.
  # https://github.com/cloudflare/terraform-provider-cloudflare/issues/7532
  # The cache belongs to one Worker version, so a new worker_cache_version
  # changes the tag, deploys a new version and starts with an empty cache.
  annotations = {
    workers_tag = substr(sha256(join("", concat(
      [tostring(var.worker_cache_version)],
      [filesha256("${path.module}/worker.js")],
      [for page in sort(local.worker_pages) : filesha256("${path.module}/www/${page}")],
    ))), 0, 24)
  }

  bindings = [
    {
      name = "AZ_STORAGE_ACCOUNT"
      type = "secret_text"
      text = azurerm_storage_account.cdn.name
    },
    {
      name = "AZ_STORAGE_ACCOUNT_KEY"
      type = "secret_text"
      text = azurerm_storage_account.cdn.primary_access_key
    },
    {
      name = "AZ_SAS_TTL_SECONDS"
      type = "plain_text"
      text = tostring(var.worker_sas_ttl_seconds)
    },
    {
      name = "AZ_EDGE_TTL_SECONDS"
      type = "plain_text"
      text = tostring(var.worker_edge_ttl_seconds)
    },
    {
      name = "AZ_BROWSER_TTL_SECONDS"
      type = "plain_text"
      text = tostring(var.worker_browser_ttl_seconds)
    },
  ]

  compatibility_date = "2026-12-01"

  # Workers Cache answers before the Worker runs: tiered, and Range-aware.
  cache_options = {
    enabled = true
  }

  # No traces: their fetch spans record the full origin URL, SAS included.
  # The sampling values are Cloudflare's defaults, written down to avoid a permanent diff.
  observability = {
    enabled            = true
    head_sampling_rate = 1
    logs = {
      enabled            = true
      invocation_logs    = true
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

resource "cloudflare_workers_route" "sas_gateway" {
  zone_id = cloudflare_zone.main.id
  pattern = "cdn.${var.cloudflare_zone_name}/*"
  script  = cloudflare_workers_script.sas_gateway.script_name
}

# Only the route above may reach the Worker, not a *.workers.dev address.
resource "cloudflare_workers_script_subdomain" "sas_gateway" {
  account_id       = var.cloudflare_account_id
  script_name      = cloudflare_workers_script.sas_gateway.script_name
  enabled          = false
  previews_enabled = false
}

moved {
  from = cloudflare_workers_script.sas_gateway[0]
  to   = cloudflare_workers_script.sas_gateway
}

moved {
  from = cloudflare_workers_route.sas_gateway[0]
  to   = cloudflare_workers_route.sas_gateway
}
