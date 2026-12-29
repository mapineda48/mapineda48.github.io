# Infrastructure

Terraform for everything behind `mapineda48.com`: DNS, CDN and the contact form in Cloudflare, storage in Azure, and a database in Neon.

| File | What it manages |
| --- | --- |
| `main.tf` | Azure: resource group, and the storage account and container of the CDN |
| `tfstate.tf` | Azure: where other repositories keep their Terraform state, and how GitHub Actions gets in |
| `dns.tf` | Cloudflare zone, `www`, `cdn`, the email records (Resend, SPF and DMARC), and the redirect from the bare domain to `www` |
| `zone.tf` | Zone settings for the names that Cloudflare proxies: always HTTPS, with HSTS, and TLS 1.2 or newer |
| `budget.tf` | An email when Azure costs approach 5 dollars in a month. It warns, it does not stop anything |
| `cloudflare_worker.tf` | The CDN Worker, its route and its cache |
| `worker.js`, `www/` | The code of the CDN Worker and its error pages |
| `test/` | Its tests |

## The CDN hides the storage account

`https://cdn.mapineda48.com/public/<blob>` serves a private container. The Worker signs each request to Azure with a read-only SAS that lasts two minutes, and nothing it returns or logs includes the account name or the SAS. The tests check that on every response.

The container has a storage account of its own, so the key that the Worker holds opens nothing else. Each file has one URL: query strings and other spellings are redirected to it, so `?v=2` does not get a fresh copy. Azure cannot serve a name with a part that ends in a dot, such as `notes./a.txt`: the Worker answers 404 without asking.

To keep it that way, never write the real account name in this repository, in a pull request or in a public log. That includes pasting a plan. The same goes for the address that receives the contact messages.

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

**Destroy everything except the zone, the contact database and the states of other repositories.** The three have `prevent_destroy`. Deleting the zone can change its name servers, and then the domain stops working until they are updated at the registrar. The database is the audit of the contact form. Without the states, nobody could destroy with Terraform what those repositories created. So a plain `terraform destroy` stops before deleting anything. Name everything else instead (in bash 4 or newer):

```bash
mapfile -t targets < <(terraform state list | grep -vE '^(data\..*|cloudflare_zone\.main|neon_project\.contact)$|tfstate')
terraform destroy "${targets[@]/#/-target=}"
```

Read the plan before you accept it:

- **Lost for good:** every file of the CDN, with its old versions, and the two secrets of the contact form.
- **Down until you apply again:** the site (`www` and the bare domain), the CDN, the contact form and the email records.

To create it all again, with new names, follow "From scratch" below: the contact form needs its two secrets first. Then upload the files again (Terraform only uploads the Hello World image). To recreate just the storage, use `-target=azurerm_resource_group.main`: it also takes the CDN Worker and `cdn`, but leaves the site, the contact form and the email alone.

## Things to know

- **The state holds secrets**, such as the storage key. It stays in its private container. A saved plan contains the state too, so never commit one.
- **The state lives in its own storage account**, in a separate resource group that this code does not manage. Destroying what is here does not touch it.
- **Outputs carry no keys.** Ask Azure when you need one, for example with `az storage account keys list`.
- **Upgrades are deliberate.** Versions are exact and the lock file has hashes for Linux, Windows and macOS. In December 2026 HashiCorp asked users to pause automated upgrades after an [incident in its CI](https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-9-2026/78844), so these versions predate it.

## States of other repositories

Some repositories create short-lived machines from GitHub Actions. Their state lives in the private `tfstate` container of an account that is only for this, so that a later job can destroy them. Nobody gets in with a key, only with an identity that has a role. Old versions stay for 90 days and deleted states for 30.

To let a repository in:

1. Add it to `tfstate_repositories` in `variables.tf`, with the prefix that the variable asks for, and apply. The identity reaches this container and nothing else in Azure. All the repositories share it, so each one can read the states of the others.
2. In that repository, create an environment called `tfstate`, limited to its main branch, with three secrets. They are not credentials, but its logs may be public.

   ```bash
   repo="mapineda48/<name>"
   terraform output -raw tfstate_client_id | gh secret set AZURE_CLIENT_ID --env tfstate --repo "$repo"
   terraform output -raw tfstate_storage_account_name | gh secret set TFSTATE_ACCOUNT --env tfstate --repo "$repo"
   az account show --query tenantId -o tsv | gh secret set AZURE_TENANT_ID --env tfstate --repo "$repo"
   ```

3. Give it this backend, with a key of its own:

   ```hcl
   terraform {
     backend "azurerm" {
       container_name   = "tfstate"
       key              = "<repository>/<stack>.tfstate"
       use_azuread_auth = true
     }
   }
   ```

   and a job that signs in with it:

   ```yaml
   environment: tfstate
   permissions:
     contents: read
     id-token: write
   concurrency: # Two jobs at once would fight for the lock
     group: terraform
     cancel-in-progress: false
   env:
     ARM_USE_OIDC: "true"
     ARM_CLIENT_ID: ${{ secrets.AZURE_CLIENT_ID }}
     ARM_TENANT_ID: ${{ secrets.AZURE_TENANT_ID }}
   steps:
     - run: terraform init -backend-config="storage_account_name=${{ secrets.TFSTATE_ACCOUNT }}"
   ```

If a job dies and leaves the state locked, `terraform force-unlock <id>` opens it. From a computer, `az login` is enough: whoever applied this folder has access.

## Contact form

The form on the site posts to `https://api.mapineda48.com/contact`. A Worker stores each message in Neon and sends it with Resend. Its code is in [`api/`](../api/README.md), but **it goes live from here, with `terraform apply`**.

| File | What it manages |
| --- | --- |
| `contact_gateway.tf` | The Worker on `api`, its limits, its daily run and the Turnstile widget |
| `contact_db.tf` | The Neon project |
| `contact_variables.tf`, `contact_outputs.tf` | Its settings, and the Turnstile key |

Every plan needs three more values. The first is an API key from the Neon Console, and the other two are private. `terraform.tfvars.example` explains how to keep the variables in a file instead.

```bash
export NEON_API_KEY="..."
export TF_VAR_neon_org_id="org-..."
export TF_VAR_contact_to="..."
```

### The two secrets

`DATABASE_URL` is the connection string of `app_writer`, not the one of the owner, and `RESEND_API_KEY` can be a key that only sends. Terraform never sees them, so they are not in the state: each new version of the Worker inherits them from the last one. If they are missing, the apply fails with error 10057.

This loads them, or changes them later, and they are live at once. Run it in Bash, with the settings above. Nothing secret is in the arguments of a process.

```bash
script="https://api.cloudflare.com/client/v4/accounts/$TF_VAR_cloudflare_account_id/workers/scripts/contact-gateway"
for name in DATABASE_URL RESEND_API_KEY; do
  read -rsp "$name: " value && echo
  printf 'header = "Authorization: Bearer %s"\ndata = {"name":"%s","text":"%s","type":"secret_text"}\n' \
    "$CLOUDFLARE_API_TOKEN" "$name" "$value" |
    curl --config - --request PUT --header "Content-Type: application/json" \
      --silent --show-error --output /dev/null --write-out "%{http_code}\n" "$script/secrets"
done
unset value
```

### From scratch

The Worker inherits the secrets, so it has to exist with them before the first full apply.

1. Create the database: `terraform apply -target=neon_project.contact`. If it was kept, skip this step and the next one.
2. Create the tables and the password of `app_writer`, as [`api/README.md`](../api/README.md#migrations) explains.
3. Upload a placeholder with the name of the Worker. It needs `$script` from the block above.

   ```bash
   printf 'header = "Authorization: Bearer %s"\n' "$CLOUDFLARE_API_TOKEN" |
     curl --config - --request PUT --silent --show-error --output /dev/null --write-out "%{http_code}\n" \
       --form 'metadata={"main_module":"worker.js"};type=application/json' \
       --form 'worker.js=export default { fetch: () => new Response(null, { status: 503 }) };filename=worker.js;type=application/javascript+module' "$script"
   ```

4. Load the two secrets, and run `terraform apply`.
5. Give the site its Turnstile key, which is public: `terraform output -raw contact_turnstile_site_key`.

### Removing it

`prevent_destroy` stops `terraform destroy` from deleting the Neon project. It does **not** help if you delete `contact_db.tf`: the protection goes away with the file, and then so does the audit. Save it first with `pg_dump`.

To remove only the contact form, delete `contact_gateway.tf`, `contact_db.tf` and `contact_outputs.tf`, and apply. Leave `contact_variables.tf`, because the budget uses `contact_to`. Leave `versions.tf` and `providers.tf` alone until that is done, because Terraform needs the Neon provider to delete the project.

To keep the database, put this in place of `contact_db.tf`. Terraform then forgets the project without touching it.

```hcl
removed {
  from = neon_project.contact
  lifecycle {
    destroy = false
  }
}
```
