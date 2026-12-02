# Feature notes

| Feature | Current behavior | Boundary |
| --- | --- | --- |
| Repository lookup | Accepts public `owner/name` or a github.com repository URL. | Private repositories are not supported. |
| Repository statistics | Reads stars, forks, open issues, default branch, description, and update time. | Values reflect GitHub API data at request time. |
| Language map | Displays GitHub language byte totals and percentage bars. | Unknown or empty language maps show no percentages. |
| Stack signals | Reads manifests and file extensions for common technologies. | Heuristic; not a dependency graph. |
| File map | Lists a bounded sample of blob paths from the default branch. | Large GitHub trees may be truncated upstream. |
| Project notes | Checks root README, test/spec-looking paths, Actions workflows, and archived status. | Presence by filename does not measure test or workflow quality. |
| Repository brief | Uses a configured model or a deterministic metadata summary. | Model access requires the user's own key and may incur their API charges. |

## Error behavior

- Invalid repository format: request validation message.
- Unknown or private repository: 404 with a public-repository hint.
- GitHub rate limit: 429 and a note to configure `GITHUB_TOKEN`.
- GitHub upstream failures: 502.
- Next.js cannot reach FastAPI: 503 with a local startup hint.
- Optional model failure: fall back to a labelled heuristic summary.
