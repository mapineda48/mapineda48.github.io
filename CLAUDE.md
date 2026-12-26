# Maintaining this repository

## Language

Talk with the user in their language, but **everything that goes into the repository is in English**: code, comments, test data, docs, commit messages, branch names and pull requests. Watch for Spanish without accents too.

Only what visitors read stays in Spanish: the `es` copy in `web/src/i18n.ts`, the `/es/` page, `web/public/og-es.jpg` and the word "Español" in the language switcher.

## Layout

- `web/` is the site, made with Astro: [web/README.md](web/README.md)
- `api/` is the Azure Function behind the contact form: [api/README.md](api/README.md)
- `infra/` has Terraform for Azure, Cloudflare and Neon, and the Workers: [infra/README.md](infra/README.md)

## Checking a change

Use pnpm, never npm or yarn. `web/` and `api/` are separate projects, each with its own lock file: install each one from its own folder. The root has nothing to install.

- **`web/`**, inside it and with Node 26: `pnpm install --frozen-lockfile && pnpm build`
- **`api/`**, inside it and with Node 26: `pnpm install --frozen-lockfile && pnpm build && pnpm test`
- **`infra/`**, from the root and without credentials:

  ```bash
  node --test --import ./infra/test/html-modules.mjs infra/test/worker.test.mjs
  node --test infra/test/contact-gateway.test.mjs
  terraform -chdir=infra fmt -check -recursive
  terraform -chdir=infra init -backend=false -lockfile=readonly && terraform -chdir=infra validate
  ```

## Rules

- **The repository and its CI logs are public.** Never write a key, an account or subscription ID, the name of a storage account or of the Function app, or the address that receives the messages. Never paste a Terraform plan: it can have all of them. The Turnstile key in `web/src/contact/config.ts` is public by design.
- **Azure, Cloudflare and Neon change only through Terraform**, and a person reads the plan before it is applied. The few steps by hand are in the READMEs.
- **Never destroy the DNS zone or the contact database.** Both have `prevent_destroy`, but deleting their file removes that protection too.
- **A push to `main` deploys.** The site goes out if `web/` or `deploy.yml` changed, and the Function goes out if `api/` changed. Nothing applies the database migrations: run them by hand before that push.
- **Dependencies and actions are pinned on purpose**: exact versions and a lock file, and commit SHAs for actions, also for the ones that they call. A tag or a range can start to point to code that nobody here has reviewed, and it would run with permission to deploy. Upgrade as a change of its own, never as a side effect, to versions that are at least 14 days old, and keep install scripts off.
- **Anything new in Azure stays in the free tiers**, or the pull request says what it costs. The budget in `infra/budget.tf` sends a warning, it does not stop anything.
