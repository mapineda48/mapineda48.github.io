# Infrastructure

Terraform for everything behind `mapineda48.com`: DNS and CDN in Cloudflare, storage in Azure. It came from the `core` folder of the old `devops` repository, history included.

| File | What it manages |
| --- | --- |
| `main.tf` | Azure: resource group, two storage accounts (private data and CDN) and their containers |
| `dns.tf` | Cloudflare zone, `www`, `cdn`, the email records (Resend, SPF and DMARC), and the redirect from the bare domain to `www` |
| `zone.tf` | Zone settings for the names that Cloudflare proxies: always HTTPS, with HSTS, and TLS 1.2 or newer |
| `budget.tf` | An email when Azure costs approach 5 dollars in a month. It warns, it does not stop anything |
| `cloudflare_worker.tf` | The CDN Worker, its route and its cache |
| `worker.js`, `www/` | The Worker code and its error pages |
| `test/` | Tests for the Worker |

## The CDN hides the storage account

`https://cdn.mapineda48.com/public/<blob>` serves a private container. The Worker signs each request to Azure with a read-only SAS that lasts two minutes, and nothing it returns or logs includes the account name or the SAS. The tests check that on every response.

The container has a storage account of its own, so the key that the Worker holds does not open the private data. Each file has one URL: query strings and other spellings are redirected to it, so `?v=2` does not get a fresh copy. Azure cannot serve a name with a part that ends in a dot, such as `notes./a.txt`: the Worker answers 404 without asking.

To keep it that way, never write the real account name in this repository, in a pull request or in a public log. That includes pasting a plan.

## Setup

You need Terraform 1.17 and the Azure CLI.

1. Copy `backend.hcl.example` to `backend.hcl` and fill it in. Git ignores it. It works with the key of the state account, which Terraform gets through `az login`. The file says how to use your own identity instead, which is better: that key opens the whole account.
2. Sign in and export the settings. Nothing is saved in the repository.

   ```bash
   az login
   export ARM_SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
   export TF_VAR_cloudflare_account_id="..."
   export CLOUDFLARE_API_TOKEN="..."
   ```

   The token needs Workers Scripts and Turnstile edit on the account, and Zone, Zone Settings, DNS, Workers Routes and Single Redirect edit on the zone.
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

**Destroy everything except the zone and the contact database.** Both have `prevent_destroy`. Deleting the zone can change its name servers, and then the domain stops working until they are updated at the registrar. The database is the audit of the contact form. So a plain `terraform destroy` stops before deleting anything. Name everything else instead (in bash 4 or newer):

```bash
mapfile -t targets < <(terraform state list | grep -vxE 'cloudflare_zone\.main|neon_project\.contact')
terraform destroy "${targets[@]/#/-target=}"
```

Read the plan before you accept it:

- **Lost for good:** every file in the storage accounts, with its old versions, and the secrets in the Key Vault.
- **Down until you apply again:** the site (`www` and the bare domain), the CDN, the contact form and the email records.

`terraform apply` creates it all again, with new names. Then upload the files again (Terraform only uploads the Hello World image) and repeat the steps in "Once, after the first apply". To recreate just the storage, use `-target=azurerm_resource_group.main`: it also takes both Workers, `cdn` and the contact form, but leaves the site and the email alone.

## Things to know

- **The state holds secrets**, such as the storage key. It stays in its private container. A saved plan contains the state too, so never commit one.
- **The state lives in its own storage account**, in a separate resource group that this code does not manage. Destroying what is here does not touch it.
- **Outputs carry no keys.** Ask Azure when you need one, for example with `az storage account keys list`.
- **Upgrades are deliberate.** Versions are exact and the lock file has hashes for Linux, Windows and macOS. In December 2026 HashiCorp asked users to pause automated upgrades after an [incident in its CI](https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-9-2026/78844), so these versions predate it.

## Contact form

The form on the site posts to `https://api.mapineda48.com/contact`. A Worker checks each message and hands it to an Azure Function, which stores it in Neon and sends the email with Resend.

| File | What it manages |
| --- | --- |
| `contact_gateway.tf`, `contact-gateway.js` | Cloudflare: the Worker on `api`, its rate limit and the Turnstile widget |
| `contact_api.tf` | Azure: the Function app, its storage, Key Vault, logs, and the identity that GitHub Actions deploys with |
| `contact_db.tf` | The Neon project |
| `contact_variables.tf`, `contact_outputs.tf` | Its settings, and the values that the steps below need |

The name of the Function app is as private as the storage account: do not write it in the repository, a pull request or a public log. Whoever learns it can reach the Function without the Worker, but gets an empty 404 without the secret that the two share. The same goes for the address that receives the messages. The Worker gives constant answers and logs only a random id and the outcome. The tests check that:

```bash
node --test infra/test/contact-gateway.test.mjs
```

### Before the first apply

- Check that the Cloudflare token has every permission listed under Setup.
- Make sure that your Azure user can assign roles, for example as Owner of the subscription.
- Create an API key in the Neon Console, and set the two private variables. From now on every plan needs the three. `terraform.tfvars.example` explains how to keep the variables in a file instead.

  ```bash
  export NEON_API_KEY="..."
  export TF_VAR_neon_org_id="org-..."
  export TF_VAR_contact_to="..."
  ```

### Once, after the first apply

Run these from this folder, in Bash.

1. Create the tables with the migrations in `api/db/migrations`. They need the connection string of the owner, from the Neon Console. They also create `app_writer`, the restricted role that the Function uses.

2. Load the two secrets. Terraform never sees them, so they are not in the state. `database-url` is the connection string of `app_writer`, not the one of the owner.

   ```bash
   vault="$(terraform output -raw contact_key_vault_name)"
   for name in database-url resend-api-key; do
     read -rsp "$name: " value && echo
     az keyvault secret set --vault-name "$vault" --name "$name" --value "$value" --output none
   done
   unset value
   ```

   If Azure answers `Forbidden`, the role that Terraform just gave you is still spreading. Wait a few minutes and try again.

3. Make the Function read them. It looked for the secrets when it was created, before they existed, and on its own it looks again only once a day. Both should end up as `Resolved`.

   ```bash
   refs="https://management.azure.com$(terraform output -raw contact_function_app_id)/config/configreferences/appsettings"
   az rest --method post --url "$refs/refresh?api-version=2022-03-01" --output none
   az rest --method get --url "$refs?api-version=2022-03-01" \
     --query "value[].{setting:name, status:properties.status}" --output table
   ```

   Do the same whenever you change one of the secrets.

4. Create the GitHub environment that can deploy `api/`, only from `main`. The values are secrets, not variables, so that GitHub hides them in its public logs.

   ```bash
   environment="repos/mapineda48/mapineda48.github.io/environments/contact-api"
   gh api -X PUT "$environment" --silent \
     -F "deployment_branch_policy[protected_branches]=false" \
     -F "deployment_branch_policy[custom_branch_policies]=true"
   gh api -X POST "$environment/deployment-branch-policies" --silent -f name=main -f type=branch

   terraform output -raw contact_deploy_client_id | gh secret set AZURE_CLIENT_ID --env contact-api
   terraform output -raw contact_function_app_name | gh secret set FUNCTION_APP_NAME --env contact-api
   az account show --query tenantId -o tsv | gh secret set AZURE_TENANT_ID --env contact-api
   az account show --query id -o tsv | gh secret set AZURE_SUBSCRIPTION_ID --env contact-api
   ```

5. Give the site its Turnstile key, which is public: `terraform output -raw contact_turnstile_site_key`.

### Removing it

`prevent_destroy` stops `terraform destroy` from deleting the Neon project. It does **not** help if you delete `contact_db.tf`: the protection goes away with the file, and then so does the audit. Save it first with `pg_dump`.

To remove only the contact form, delete the `contact_*.tf` files and apply. Leave `versions.tf` and `providers.tf` alone until that is done, because Terraform needs the Neon provider to delete the project. The vault is purged, so its secrets cannot be recovered. Then delete the GitHub environment.

To keep the database, put this in place of `contact_db.tf`. Terraform then forgets the project without touching it.

```hcl
removed {
  from = neon_project.contact
  lifecycle {
    destroy = false
  }
}
```
