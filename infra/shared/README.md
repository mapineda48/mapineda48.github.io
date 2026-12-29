# Shared storage

One Azure storage account for all the demos. Each repository separates its data in containers of its own. It has its own Terraform state, apart from the rest of `infra/`, so that other repositories can read it without seeing the secrets of the site.

## Rules

1. **One account.** A demo does not create another one. It creates containers in this one.
2. **Each repository creates and deletes its own containers**, with its own Terraform. Their names start with the name of the repository: `clavis-deploy`, `clavis-attachments`. Nobody touches the containers of others.
3. **Every Terraform state goes to `tfstate`**, with the key `<repository>/<stack>.tfstate`.
4. **Everything is private.** The account does not allow public containers, because the states have secrets. Public files are served by the [CDN](../README.md#the-cdn-hides-the-storage-account).
5. **Applications never get the identity of the repository.** The deployment gives them a SAS for the containers that they use, with the fewest permissions. It lasts 7 days at most, because the account has no usable keys.
6. **The name of the account is private.** It goes in the secrets of GitHub, never in a repository or a log.
7. **Only this folder changes the account**, and who can enter.

The rules about other containers are an agreement, not a barrier: the identity of a repository can open the whole account, the states of the others included. So only trusted repositories enter, and only from an environment limited to their main branch. What each application gets, the SAS, is limited by Azure.

## Adding a repository

1. Add a line to `repositories.tf` and run `terraform apply` in this folder.
2. Put four secrets in the environment of that repository. They are not credentials, but its logs may be public.

   ```bash
   name="clavis" environment="production"
   terraform output -json client_ids | jq -r ".\"$name\"" | gh secret set AZURE_CLIENT_ID --env "$environment" --repo "mapineda48/$name"
   terraform output -raw storage_account_name | gh secret set SHARED_STORAGE_ACCOUNT --env "$environment" --repo "mapineda48/$name"
   az account show --query tenantId -o tsv | gh secret set AZURE_TENANT_ID --env "$environment" --repo "mapineda48/$name"
   az account show --query id -o tsv | gh secret set AZURE_SUBSCRIPTION_ID --env "$environment" --repo "mapineda48/$name"
   ```

3. In that repository, keep the state here, read this one, and create the containers:

   ```hcl
   terraform {
     backend "azurerm" {
       container_name   = "tfstate"
       key              = "clavis/platform.tfstate"
       use_azuread_auth = true
     }
   }

   data "terraform_remote_state" "shared" {
     backend = "azurerm"
     config = {
       storage_account_name = var.shared_storage_account
       container_name       = "tfstate"
       key                  = "core/shared.tfstate"
       use_azuread_auth     = true
     }
   }

   resource "azurerm_storage_container" "attachments" {
     name                  = "clavis-attachments"
     storage_account_id    = data.terraform_remote_state.shared.outputs.storage_account_id
     container_access_type = "private"
   }
   ```

   The job needs `id-token: write`, its environment, and `ARM_USE_OIDC`, `ARM_CLIENT_ID`, `ARM_TENANT_ID` and `ARM_SUBSCRIPTION_ID`. The provider needs `resource_provider_registrations = "none"` in version 4, because the identity cannot register anything. `terraform init` gets the account with `-backend-config="storage_account_name=..."`.

If a job dies and leaves its state locked, `terraform force-unlock <id>` opens it.

## Working here

Like the folder above, with `az login`, `ARM_SUBSCRIPTION_ID` and a `backend.hcl`:

```bash
terraform init -backend-config=backend.hcl
terraform plan
```

Old versions of a blob stay for 90 days, and deleted blobs and containers for 30. The group, the account and `tfstate` have `prevent_destroy`.

This state lives in the account that it describes. To create everything from nothing, copy the `terraform` block of `versions.tf` to `backend_override.tf`, which git ignores, with only `backend "local" {}` inside, and apply. Then delete that file, fill in `backend.hcl` and run `terraform init -migrate-state -backend-config=backend.hcl`.
