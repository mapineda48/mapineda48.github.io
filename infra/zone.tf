# -----------------------------------------------------------------------------
# Zone settings
# They apply to the names that Cloudflare proxies: cdn, api and the bare domain.
# GitHub Pages answers for www.
# -----------------------------------------------------------------------------
resource "cloudflare_zone_setting" "always_use_https" {
  zone_id    = cloudflare_zone.main.id
  setting_id = "always_use_https"
  value      = "on"
}

resource "cloudflare_zone_setting" "min_tls_version" {
  zone_id    = cloudflare_zone.main.id
  setting_id = "min_tls_version"
  value      = "1.2"
}

# HSTS: for 180 days after a visit, browsers only use HTTPS with that name. www
# is not affected: GitHub Pages answers for it, and the bare domain does not
# speak for its subdomains. A browser that has seen the header does not forget it
# when this is removed, so these names need HTTPS for as long as max_age says.
resource "cloudflare_zone_setting" "hsts" {
  zone_id    = cloudflare_zone.main.id
  setting_id = "security_header"
  value = {
    strict_transport_security = {
      enabled            = true
      max_age            = 15552000
      include_subdomains = false
      preload            = false
      nosniff            = true
    }
  }
}
