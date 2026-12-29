# Who uses the shared storage: the name of each repository, and the jobs that
# Azure trusts. The first part comes from GitHub, because newer repositories have
# numeric IDs in it:
# gh api repos/<owner>/<name>/actions/oidc/customization/sub --jq .sub_claim_prefix
# Always end it with an environment that only the main branch can use.
locals {
  repositories = {
    clavis = "repo:mapineda48@44409361/clavis@1319656285:environment:production"
  }

  tags = {
    Environment = "Production"
    ManagedBy   = "Terraform"
    Project     = "mapineda48-shared"
  }
}
