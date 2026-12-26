# Maintaining this repository

## Language

Talk with the user in their language, but **everything that goes into the repository is in English**: code, comments, test data, docs, commit messages, branch names and pull requests. Watch for Spanish without accents too.

Only what visitors read stays in Spanish: the `es` copy in `src/i18n.ts`, the `/es/` page, `public/og-es.jpg` and the word "Español" in the language switcher.

## Layout

- The root is the site, made with Astro: [README.md](README.md)
- `api/` is the Azure Function behind the contact form: [api/README.md](api/README.md)
- `infra/` has Terraform for Azure, Cloudflare and Neon, and the Workers: [infra/README.md](infra/README.md)

## Checking a change

Use pnpm, never npm or yarn. The root and `api/` are separate projects, each with its own lock file: install each one from its own folder.

- **Site:** `pnpm install --frozen-lockfile && pnpm build`
- **`api/`**, inside it and with Node 26: `pnpm install --frozen-lockfile && pnpm build && pnpm test`
- **`infra/`**, from the root and without credentials:

  ```bash
  node --test --import ./infra/test/html-modules.mjs infra/test/worker.test.mjs
  node --test infra/test/contact-gateway.test.mjs
  terraform -chdir=infra fmt -check -recursive
  terraform -chdir=infra init -backend=false -lockfile=readonly && terraform -chdir=infra validate
  ```

## Rules

- **The repository and its CI logs are public.** Never write a key, an account or subscription ID, the name of a storage account or of the Function app, or the address that receives the messages. Never paste a Terraform plan: it can have all of them. The Turnstile key in `src/contact/config.ts` is public by design.
- **Azure, Cloudflare and Neon change only through Terraform**, and a person reads the plan before it is applied. The few steps by hand are in the READMEs.
- **Never destroy the DNS zone or the contact database.** Both have `prevent_destroy`, but deleting their file removes that protection too.
- **A push to `main` deploys.** The site goes out unless the push only touches `api/`, `infra/` or their workflows, and the Function goes out if `api/` changed. Nothing applies the database migrations: run them by hand before that push.
- **Dependencies and actions are pinned on purpose**: exact versions or a lock file, and commit SHAs for actions. A tag or a range can start to point to code that nobody here has reviewed, and it would run with permission to deploy. Upgrade as a change of its own, never as a side effect, and keep install scripts off in `api/`.
- **Anything new in Azure stays in the free tiers**, or the pull request says what it costs. The budget in `infra/budget.tf` sends a warning, it does not stop anything.
