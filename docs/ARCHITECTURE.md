# Architecture

## Request flow

1. `web/src/app/page.tsx` submits an `owner/name` value to the same-origin Next.js route.
2. `web/src/app/api/analyze/route.ts` forwards JSON to `REPOMIND_API_URL` and maps timeouts or unavailable API responses to a user-readable error.
3. `api/app/main.py` validates the public repository identifier and requests repository metadata, the recursive default-branch tree, language byte totals, and a bounded set of root or workspace dependency manifests (package.json, requirements.txt, pyproject.toml).
4. Pure helper functions infer a short stack list from those manifests and paths, and project signals from returned names and metadata. No source files are fetched or executed.
5. If `OPENAI_API_KEY` is configured, a bounded prompt requests a concise overview from metadata and filenames. If no key is configured or the model request fails, the API returns a deterministic metadata summary.
6. The browser renders the result, source label, and any upstream error.

## Trust and data boundaries

- The service never clones repositories or reads source file contents.
- Only public GitHub repository API endpoints are requested. `GITHUB_TOKEN` is an optional server-side rate-limit token.
- Repository names are validated before they are used in fixed GitHub API paths; callers cannot provide arbitrary URLs to the API.
- Repository descriptions and paths are external data. When sent to the model, they are bounded and identified as untrusted data.
- API keys are read from server environment variables and are not exposed in client JavaScript.
- File and signal heuristics are explicitly labelled; they are not security, quality, or maintainability certification.

## Deployment topology

The Next.js app can run on Vercel. The stateless FastAPI service can run as a Docker web service on Render or a similar platform. Configure the API CORS origin and the Next.js API base URL to the deployed origins. No database is required by the current MVP.
