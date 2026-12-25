# Infrastructure

Terraform for everything behind `mapineda48.com`: DNS and CDN in Cloudflare, storage in Azure. It came from the `core` folder of the old `devops` repository, history included.

| File | What it manages |
| --- | --- |
| `main.tf` | Azure: resource group, storage account and containers |
| `dns.tf` | Cloudflare zone, `www`, `cdn`, the Resend email records, and the redirect from the bare domain to `www` |
| `cloudflare_worker.tf` | The CDN Worker, its route and its cache |
| `worker.js`, `www/` | The Worker code and its error pages |
| `test/` | Tests for the Worker |

## The CDN hides the storage account

`https://cdn.mapineda48.com/public/<blob>` serves a private container. The Worker signs each request to Azure with a read-only SAS that lasts two minutes, and nothing it returns or logs includes the account name or the SAS. The tests check that on every response.

To keep it that way, never write the real account name in this repository, in a pull request or in a public log. That includes pasting a plan.

## Setup

You need Terraform 1.17 and the Azure CLI.

1. Copy `backend.hcl.example` to `backend.hcl` and fill it in. Git ignores it.
2. Sign in and export the settings. Nothing is saved in the repository.

   ```bash
   az login
   export ARM_SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
   export TF_VAR_cloudflare_account_id="..."
   export CLOUDFLARE_API_TOKEN="..."
   ```

   The token needs Workers Scripts edit on the account, and Zone, DNS, Workers Routes and Single Redirect edit on the zone.
3. Run it from this folder.

   ```bash
   terraform init -backend-config=backend.hcl
   terraform plan
   terraform apply
   ```

To check that the CDN works, open <https://cdn.mapineda48.com/public/hello/hello-world.png>. Terraform uploads that image.

Tests, from the root of the repository:

```bash
node --test --import ./infra/test/html-modules.mjs infra/test/worker.test.mjs
```

## Things to know

- **The state holds secrets**, such as the storage key. It stays in its private container. A saved plan contains the state too, so never commit one.
- **The state lives in its own storage account**, in a separate resource group that this code does not manage. That way everything here can be destroyed and created again without losing the state.
- **Some resources refuse to be destroyed.** The storage account, its containers and the zone have `prevent_destroy`. Deleting the zone can change its name servers, and then the domain stops working until they are updated at the registrar.
- **Outputs carry no keys.** Ask Azure when you need one, for example with `az storage account keys list`.
- **Upgrades are deliberate.** Versions are exact and the lock file has hashes for Linux, Windows and macOS. In December 2026 HashiCorp asked users to pause automated upgrades after an [incident in its CI](https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-9-2026/78844), so these versions predate it.
