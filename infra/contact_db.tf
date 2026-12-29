# -----------------------------------------------------------------------------
# Contact form: database (Neon, free plan)
# The project brings its default branch, database and owner role. The tables and
# the restricted role that the Worker uses are created by api/db/migrations. Do
# not use neon_role for that one: a role made by Neon's API gets extra rights.
#
# The state gets host names and the owner's name, but no password and no
# connection string: this resource has no attribute for them.
# -----------------------------------------------------------------------------
resource "neon_project" "contact" {
  name       = "contact"
  org_id     = var.neon_org_id
  region_id  = "aws-us-east-1" # A project cannot move to another region
  pg_version = 17

  history_retention_seconds = 21600 # 6 hours, the most that the free plan keeps

  # The audit of every message lives here.
  lifecycle {
    prevent_destroy = true
  }
}
