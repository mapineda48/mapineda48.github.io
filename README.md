# mapineda48.github.io

Personal site of Miguel Pineda, full-stack software engineer: [www.mapineda48.com](https://www.mapineda48.com/), in English and [Spanish](https://www.mapineda48.com/es/). One screen, with a logo combed into a cloth of WebGPU fibres and a contact form.

| Folder | What it has |
| --- | --- |
| [`web/`](web/README.md) | The site, made with Astro |
| [`api/`](api/README.md) | The Worker behind the contact form, and its database |
| [`infra/`](infra/README.md) | Terraform for DNS, CDN, storage and what the contact form needs |

Each folder stands alone: `web/` and `api/` have their own dependencies and lock file, and there is nothing to install at the root.

## Deployment

A push to `main` that touches `web/` deploys it to GitHub Pages, with [`deploy.yml`](.github/workflows/deploy.yml).

`api/` and `infra/` are only checked, with [`api.yml`](.github/workflows/api.yml) and [`infra.yml`](.github/workflows/infra.yml). A person applies both with Terraform.

## License

Code is MIT. The logo and personal assets are not; see [LICENSE](LICENSE).
