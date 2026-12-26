# mapineda48.github.io

Personal site of Miguel Pineda, full-stack software engineer: [www.mapineda48.com](https://www.mapineda48.com/), in English and [Spanish](https://www.mapineda48.com/es/). One screen, with a logo combed into a cloth of WebGPU fibres and a contact form.

| Folder | What it has |
| --- | --- |
| [`web/`](web/README.md) | The site, made with Astro |
| [`api/`](api/README.md) | The Azure Function behind the contact form |
| [`infra/`](infra/README.md) | Terraform for DNS, CDN, storage and what the contact form needs: its gateway, the Function app and the database |

Each folder stands alone: `web/` and `api/` have their own dependencies and lock file, and there is nothing to install at the root.

## Deployment

A push to `main` deploys what it touches:

- `web/` goes to GitHub Pages, with [`deploy.yml`](.github/workflows/deploy.yml).
- `api/` goes to Azure, with [`api.yml`](.github/workflows/api.yml).
- `infra/` is only checked, with [`infra.yml`](.github/workflows/infra.yml). A person applies it with Terraform.

## License

Code is MIT. The logo and personal assets are not; see [LICENSE](LICENSE).
