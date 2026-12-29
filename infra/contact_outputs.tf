output "contact_turnstile_site_key" {
  description = "Turnstile site key for the contact form. It is public: the page includes it"
  value       = cloudflare_turnstile_widget.contact.sitekey
}
