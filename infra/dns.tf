# -----------------------------------------------------------------------------
# DNS zone
# -----------------------------------------------------------------------------
resource "cloudflare_zone" "main" {
  account = {
    id = var.cloudflare_account_id
  }
  name = var.cloudflare_zone_name
  type = "full"

  lifecycle {
    prevent_destroy = true
  }
}

# www -> GitHub Pages (this site)
resource "cloudflare_dns_record" "www" {
  zone_id = cloudflare_zone.main.id
  name    = "www"
  type    = "CNAME"
  content = var.dns_www_target
  ttl     = 3600
  proxied = false
  comment = "Managed by Terraform - points to external site"
}

# cdn -> always answered by the Worker in cloudflare_worker.tf, which builds the
# Azure URL itself. There is no origin here: see 100:: below.
# A record cannot change its type, so Terraform deletes the old CNAME and creates
# this one. depends_on puts the Worker route first: without it, Cloudflare would
# try to reach 100:: and answer with an error.
resource "cloudflare_dns_record" "cdn" {
  zone_id = cloudflare_zone.main.id
  name    = "cdn"
  type    = "AAAA"
  content = "100::"
  ttl     = 1 # Automatic, required when proxied
  proxied = true
  comment = "Managed by Terraform - answered by the CDN Worker"

  depends_on = [cloudflare_workers_route.sas_gateway]
}

# -----------------------------------------------------------------------------
# Bare domain -> www
# 100:: is the IPv6 discard prefix: there is no origin, Cloudflare answers with
# the redirect before anything is sent there.
# -----------------------------------------------------------------------------
resource "cloudflare_dns_record" "apex" {
  zone_id = cloudflare_zone.main.id
  name    = var.cloudflare_zone_name
  type    = "AAAA"
  content = "100::"
  ttl     = 1
  proxied = true
  comment = "Managed by Terraform - redirected to www"
}

resource "cloudflare_ruleset" "apex_redirect" {
  zone_id     = cloudflare_zone.main.id
  name        = "Redirect bare domain to www"
  description = "Permanent redirect that keeps the path and the query string"
  kind        = "zone"
  phase       = "http_request_dynamic_redirect"

  rules = [
    {
      ref         = "apex_to_www"
      action      = "redirect"
      expression  = "(http.host eq \"${var.cloudflare_zone_name}\")"
      description = "Bare domain to www"
      enabled     = true
      action_parameters = {
        from_value = {
          status_code           = 301
          preserve_query_string = true
          target_url = {
            expression = "concat(\"https://www.${var.cloudflare_zone_name}\", http.request.uri.path)"
          }
        }
      }
    }
  ]

  depends_on = [cloudflare_dns_record.apex]
}

# -----------------------------------------------------------------------------
# Email sending through Resend (send.<domain>)
# Created by hand in July 2026 and imported later. The values are public DNS.
# -----------------------------------------------------------------------------
resource "cloudflare_dns_record" "resend_mx" {
  zone_id  = cloudflare_zone.main.id
  name     = "send.${var.cloudflare_zone_name}"
  type     = "MX"
  content  = "feedback-smtp.us-east-1.amazonses.com"
  priority = 10
  ttl      = 3600
  proxied  = false
}

resource "cloudflare_dns_record" "resend_spf" {
  zone_id = cloudflare_zone.main.id
  name    = "send.${var.cloudflare_zone_name}"
  type    = "TXT"
  content = "\"v=spf1 include:amazonses.com ~all\""
  ttl     = 3600
  proxied = false
}

resource "cloudflare_dns_record" "resend_dkim" {
  zone_id = cloudflare_zone.main.id
  name    = "resend._domainkey.${var.cloudflare_zone_name}"
  type    = "TXT"
  content = "\"p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDJKKUWeGWWRFVLF24uGDDJXF3NPDacVGbXoFnQHlMP1yqDNDF7GKbPaDBD7tMbl2IkBg+BZqccRmzM7KuAAcdtV3W2DMhOINB0cXtFq4VpfdJ96o+eCCAqrRWYGOz0nxRvUj0QmMIZl7f5tcn8G3SRYpYE7DHuMl+iBu582bhU4wIDAQAB\""
  ttl     = 3600
  proxied = false
}

# No mail server may use the bare domain as envelope sender. Resend is not
# affected: it uses send.<domain>, which has its own record above, and an SPF
# record does not reach subdomains.
resource "cloudflare_dns_record" "spf" {
  zone_id = cloudflare_zone.main.id
  name    = var.cloudflare_zone_name
  type    = "TXT"
  content = "\"v=spf1 -all\""
  ttl     = 3600
  proxied = false
}

# Mail that fails DMARC goes to spam. Resend signs with the key above, so its
# signature is for the bare domain and matches the From address. SPF passes for
# send.<domain>, which also counts: alignment is relaxed unless told otherwise.
resource "cloudflare_dns_record" "dmarc" {
  zone_id = cloudflare_zone.main.id
  name    = "_dmarc.${var.cloudflare_zone_name}"
  type    = "TXT"
  content = "\"v=DMARC1; p=quarantine;\""
  ttl     = 3600
  proxied = false
}

# The zone is no longer optional, so count is gone. Same resources, new address.
moved {
  from = cloudflare_zone.main[0]
  to   = cloudflare_zone.main
}

moved {
  from = cloudflare_dns_record.www[0]
  to   = cloudflare_dns_record.www
}

moved {
  from = cloudflare_dns_record.cdn[0]
  to   = cloudflare_dns_record.cdn
}
