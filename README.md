# RepoMind

RepoMind turns a public GitHub repository into a navigable briefing: a repository summary, language map, detected stack, key paths, and a small set of transparent project signals.

**Status:** portfolio MVP. The interface is backed by a FastAPI service that reads GitHub's public API. An OpenAI API key is optional; without one, the app labels its metadata-based summary as a heuristic.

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

The browser sends an analysis request to a same-origin Next.js route. That route forwards it to the FastAPI service. The API validates the repository identifier, reads repository metadata, the default branch tree, language totals, and a small bounded set of dependency manifests from GitHub, detects common stack markers, and assembles project notes. It sends only repository metadata and a bounded set of file paths to the optional model API. It never clones the repository or reads source code.

```text
Browser → Next.js /api/analyze → FastAPI /api/analyze → GitHub REST API
                                                   ↘ optional OpenAI API
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/FEATURES.md](docs/FEATURES.md) for implementation notes and known gaps.

## Requirements

- Node.js 20.9 or later and npm.
- Python 3.12 and pip.
- Docker Compose is optional.
- A public GitHub repository to analyze. `GITHUB_TOKEN` is optional and raises the GitHub API rate limit. `OPENAI_API_KEY` is optional and enables AI summaries.

## Local development

1. Copy `.env.example` to `.env` and add optional API credentials if desired.
2. Start the API:

   ```bash
   cd api
   python -m venv .venv
   # Windows: .venv\Scripts\activate
   # macOS/Linux: source .venv/bin/activate
   pip install -r requirements-dev.txt
   uvicorn app.main:app --reload --port 8000
   ```

3. In another terminal, start the web app:

   ```bash
   cd web
   npm ci
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000). The API health check is at [http://localhost:8000/health](http://localhost:8000/health).

From the repository root, `docker compose up --build` starts both services.

## Configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `GITHUB_TOKEN` | No | Raises the GitHub REST API rate limit for public repositories. |
| `OPENAI_API_KEY` | No | Enables a model-written repository brief. Never place this in browser code. |
| `OPENAI_MODEL` | No | Model name; defaults to `gpt-4o-mini`. |
| `WEB_ORIGIN` | No | Allowed browser origin for direct API access; defaults to localhost:3000. |
| `REPOMIND_API_URL` | No | FastAPI base URL used by Next.js; defaults to localhost:8000. |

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

- Deploy `web/` to Vercel and set `REPOMIND_API_URL` to the deployed FastAPI URL.
- Deploy the API using the provided Dockerfile or `render.yaml`; set `WEB_ORIGIN` to the exact web origin.
- Store `GITHUB_TOKEN` and `OPENAI_API_KEY` in the deployment secret manager, never in the repository.
- The API needs outbound HTTPS access to `api.github.com` and, when configured, `api.openai.com`.

## Limitations and future work

- Only public repositories are supported; private repository authorization is intentionally out of scope.
- File maps are bounded to 120 returned paths. GitHub may truncate recursive trees for large repositories.
- Framework detection uses manifest and path names. It is an orientation aid, not a full dependency or security audit.
- Add repository comparison, dependency parsing, cached analyses, integration tests with mocked GitHub responses, and deployment screenshots.

## License

MIT. See [LICENSE](LICENSE).
