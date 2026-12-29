# Maintaining this repository

## Language

Talk with the user in their language, but **everything that goes into the repository is in English**: code, comments, test data, docs, commit messages, branch names and pull requests. Watch for Spanish without accents too.

Only what visitors read stays in Spanish: the `es` copy in `web/src/i18n.ts`, the `/es/` page, `web/public/og-es.jpg` and the word "Español" in the language switcher.

## Layout

- `web/` is the site, made with Astro: [web/README.md](web/README.md)
- `api/` is the Cloudflare Worker behind the contact form, and its database migrations: [api/README.md](api/README.md)
- `infra/` has Terraform for Azure, Cloudflare and Neon, and the CDN Worker: [infra/README.md](infra/README.md)
- `infra/shared/` has the storage account that other repositories share, and its rules: [infra/shared/README.md](infra/shared/README.md)

## Checking a change

Use pnpm, never npm or yarn. `web/` and `api/` are separate projects, each with its own lock file: install each one from its own folder. The root has nothing to install.

- **`web/`**, inside it and with Node 26: `pnpm install --frozen-lockfile && pnpm build`
- **`api/`**, inside it and with Node 26: `pnpm install --frozen-lockfile && pnpm test`
- **`infra/`**, from the root and without credentials:

  ```bash
  node --test --import ./infra/test/html-modules.mjs infra/test/worker.test.mjs
  terraform -chdir=infra fmt -check -recursive
  terraform -chdir=infra init -backend=false -lockfile=readonly && terraform -chdir=infra validate
  terraform -chdir=infra/shared init -backend=false -lockfile=readonly && terraform -chdir=infra/shared validate
  ```

## Rules

- **The repository and its CI logs are public.** Never write a key, an account or subscription ID, the name of a storage account, a connection string, or the address that receives the messages. Never paste a Terraform plan: it can have all of them. The Turnstile key in `web/src/contact/config.ts` is public by design.
- **Azure, Cloudflare and Neon change only through Terraform**, and a person reads the plan before it is applied. The few steps by hand are in the READMEs.
- **Never destroy the DNS zone, the contact database or the shared storage** (`infra/shared/`). They have `prevent_destroy`, but deleting their file removes that protection too.
- **A push to `main` deploys only the site**, if `web/` or `deploy.yml` changed. A change in `api/src` or `infra/` goes live when a person runs `terraform apply`. Nothing applies the database migrations: run them by hand before that.
- **Dependencies and actions are pinned on purpose**: exact versions and a lock file, and commit SHAs for actions, also for the ones that they call. A tag or a range can start to point to code that nobody here has reviewed, and it would run with permission to deploy. Upgrade as a change of its own, never as a side effect, to versions that are at least 14 days old, and keep install scripts off.
- **Anything new in Azure stays in the free tiers**, or the pull request says what it costs. The budget in `infra/budget.tf` sends a warning, it does not stop anything.
