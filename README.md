# RepoMind

RepoMind turns a public GitHub repository into a navigable briefing: a repository summary, language map, detected stack, key paths, and a small set of transparent project signals.

**Status:** portfolio MVP. The web app analyzes public GitHub repositories through a same-origin Next.js route. It uses a clearly labeled metadata-based summary and does not require an API key.

## Features

- Analyze public repositories by `owner/name` or canonical GitHub URL.
- Show repository description, stars, forks, open issues, and update date.
- Map languages, detect common frameworks and project tooling from manifests, and list key paths.
- Highlight README, test, CI, truncated tree, and archived status signals.
- Generate a concise model-written brief when `OPENAI_API_KEY` is configured; fall back to a clearly labelled heuristic summary otherwise.
- Surface upstream errors and GitHub rate limits in the UI.
- Responsive interface with keyboard-accessible search and reduced-motion support.

## Screenshots

![RepoMind analyzing the public vercel/next.js repository with live GitHub metadata.](docs/screenshots/repomind-workspace.jpg)

Captured locally while analyzing `vercel/next.js`. Repository metrics in the screenshot come from GitHub at capture time.

## Technology

- Web: Next.js 16, React 19, TypeScript, Tailwind CSS 4.
- API: Python 3.12, FastAPI, Pydantic, HTTPX.
- Integrations: GitHub REST API; optional OpenAI Chat Completions API.
- Tests: pytest, ESLint, TypeScript compiler, Next.js production build.

## Architecture

The browser sends an analysis request to a same-origin Next.js route. The route validates the repository identifier, then reads public repository metadata, the default branch tree, language totals, and a small bounded set of dependency manifests from GitHub. It detects common stack markers and assembles transparent project notes. It never clones the repository or reads source code.

```text
Browser → Next.js /api/analyze → GitHub REST API
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/FEATURES.md](docs/FEATURES.md) for implementation notes and known gaps.

## Requirements

- Node.js 20.9 or later and npm for the web app.
- Python 3.12 and pip only if you want to run the standalone FastAPI service and its tests.
- Docker Compose is optional for the standalone services.
- A public GitHub repository to analyze. `GITHUB_TOKEN` is optional and raises the GitHub API rate limit. `OPENAI_API_KEY` is optional and enables AI summaries.

## Local development

1. Start the web app:

   ```bash
   cd web
   npm ci
   npm run dev
   ```

2. Open [http://localhost:3000](http://localhost:3000). The Next.js route contacts the GitHub public API directly. The standalone FastAPI service remains available under `api/` for local API experimentation and its own test suite.

From the repository root, `docker compose up --build` starts both services.

## Configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `GITHUB_TOKEN` | No | Optional server-side token to raise the GitHub REST API rate limit. Never expose it to browser code. |
| `OPENAI_API_KEY` | No | Used only by the standalone FastAPI service to produce an optional model-written brief. Never place this in browser code. |
| `OPENAI_MODEL` | No | Model name for the standalone FastAPI service; defaults to `gpt-4o-mini`. |
| `WEB_ORIGIN` | No | Allowed browser origin for direct API access; defaults to localhost:3000. |
| `REPOMIND_API_URL` | No | Legacy FastAPI base URL; the hosted Next.js route no longer depends on it. |

## Usage

Enter a public repository as `owner/name`, or paste a GitHub repository URL, then choose **Map repository**. Use the example chips to populate common public projects. A GitHub API limit or missing repository is shown inline.

## Testing

```bash
cd api
pip install -r requirements-dev.txt
python -m pytest tests

cd ../web
npm ci
npm run lint
npm run typecheck
npm run build
```

The API tests cover identifier validation, stack detection, and project signal classification. GitHub and model network calls are not part of the unit suite. GitHub Actions runs the API and web checks independently.

## Deployment

- Deploy `web/` to Netlify with `web/` as the base directory, `npm run build` as the build command, and `.next` as the publish directory. Keep Netlify's Next.js runtime enabled so the `/api/analyze` route runs as a server-side function.
- `GITHUB_TOKEN` is optional and belongs in Netlify's server-side environment settings if you choose to configure it. The public demo works without it, subject to GitHub's public API rate limits.
- The hosted web app always labels its summary as heuristic. The standalone FastAPI service can still be deployed separately with the provided Dockerfile or `render.yaml` if you want its optional OpenAI integration.

## Limitations and future work

- Only public repositories are supported; private repository authorization is intentionally out of scope.
- Hosted analysis relies on GitHub's unauthenticated API unless a server-side `GITHUB_TOKEN` is configured, so repeated requests can hit GitHub's per-IP rate limit.
- File maps are bounded to 120 returned paths. GitHub may truncate recursive trees for large repositories.
- Framework detection uses manifest and path names. It is an orientation aid, not a full dependency or security audit.
- Add repository comparison, dependency parsing, cached analyses, integration tests with mocked GitHub responses, and deployment screenshots.

## License

MIT. See [LICENSE](LICENSE).

