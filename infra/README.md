# Infrastructure

Terraform for everything behind `mapineda48.com`: DNS and CDN in Cloudflare, storage in Azure. It came from the `core` folder of the old `devops` repository, history included.

| File | What it manages |
| --- | --- |
| `main.tf` | Azure: resource group, two storage accounts (private data and CDN) and their containers |
| `dns.tf` | Cloudflare zone, `www`, `cdn`, the email records (Resend and DMARC), and the redirect from the bare domain to `www` |
| `zone.tf` | Zone settings: always HTTPS, TLS 1.2 or newer |
| `cloudflare_worker.tf` | The CDN Worker, its route and its cache |
| `worker.js`, `www/` | The Worker code and its error pages |
| `test/` | Tests for the Worker |

## The CDN hides the storage account

`https://cdn.mapineda48.com/public/<blob>` serves a private container. The Worker signs each request to Azure with a read-only SAS that lasts two minutes, and nothing it returns or logs includes the account name or the SAS. The tests check that on every response.

The container has a storage account of its own, so the key that the Worker holds does not open the private data. Each file has one URL: query strings and other spellings are redirected to it, so `?v=2` does not get a fresh copy.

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

   The token needs Workers Scripts edit on the account, and Zone, Zone Settings, DNS, Workers Routes and Single Redirect edit on the zone.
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

## Common tasks

**Purge a file from the CDN.** A file deleted or replaced in Azure can stay at the edge for up to an hour (`worker_edge_ttl_seconds`), and a purge from the Cloudflare dashboard does not touch it. To remove it now, add 1 to `worker_cache_version` in `variables.tf` and apply. That empties the whole edge cache. Browsers keep their own copy for up to an hour.

**Rotate the storage key.** The Worker has a copy of the primary key of the CDN account, so run `terraform apply` right after rotating it. Until then, files that are not cached answer 502.

```bash
az storage account keys renew --key primary --account-name "$(terraform output -raw cdn_storage_account_name)"
terraform apply
```

**Destroy everything except the zone.** The zone has `prevent_destroy`: deleting it can change its name servers, and then the domain stops working until they are updated at the registrar. So a plain `terraform destroy` stops before deleting anything. Name everything else instead (in bash 4 or newer):

```bash
mapfile -t targets < <(terraform state list | grep -vx 'cloudflare_zone\.main')
terraform destroy "${targets[@]/#/-target=}"
```

Read the plan before you accept it:

- **Lost for good:** every file in both storage accounts, with its old versions.
- **Down until you apply again:** the site (`www` and the bare domain), the CDN and the email records.

`terraform apply` creates it all again, with new storage names. Then upload the files again; Terraform only uploads the Hello World image. To recreate just the storage, use `-target=azurerm_resource_group.main`: it also takes the Worker and `cdn`, but leaves the site and the email alone.

## Things to know

- **The state holds secrets**, such as the storage key. It stays in its private container. A saved plan contains the state too, so never commit one.
- **The state lives in its own storage account**, in a separate resource group that this code does not manage. Destroying what is here does not touch it.
- **Outputs carry no keys.** Ask Azure when you need one, for example with `az storage account keys list`.
- **Upgrades are deliberate.** Versions are exact and the lock file has hashes for Linux, Windows and macOS. In December 2026 HashiCorp asked users to pause automated upgrades after an [incident in its CI](https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-9-2026/78844), so these versions predate it.
