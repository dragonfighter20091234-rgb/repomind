import { NextRequest, NextResponse } from "next/server";

const GITHUB_API = "https://api.github.com";
const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
const MAX_TREE_FILES = 120;
type GitHubRepository = {
  name: string;
  owner: { login: string };
  description: string | null;
  html_url: string;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  default_branch: string;
  updated_at: string;
  archived: boolean;
};

function errorResponse(detail: string, status: number) {
  return NextResponse.json({ detail }, { status });
}

function normalizeRepository(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const repository = value.trim().replace(/^https:\/\/github\.com\//i, "").replace(/\/?$/, "").replace(/\.git$/i, "");
  if (!REPOSITORY_PATTERN.test(repository)) return null;
  const [owner, name] = repository.split("/");
  if (owner === "." || owner === ".." || name === "." || name === "..") return null;
  return repository;
}

function rankPath(path: string): [number, number, string] {
  const lower = path.toLowerCase();
  const leaf = lower.split("/").at(-1) ?? lower;
  let priority = 6;
  if (leaf.startsWith("readme") && !lower.includes("/")) priority = 0;
  else if (["package.json", "pyproject.toml", "requirements.txt", "go.mod", "cargo.toml", "pom.xml", "composer.json"].includes(leaf) && !lower.includes("/")) priority = 1;
  else if (lower.startsWith(".github/workflows/")) priority = 2;
  else if (["dockerfile", "makefile", "tsconfig.json", "next.config.ts", "vite.config.ts"].includes(leaf)) priority = 3;
  else if (["package.json", "pyproject.toml", "requirements.txt", "go.mod", "cargo.toml", "pom.xml", "composer.json"].includes(leaf) || leaf.startsWith("readme")) priority = 4;
  else if (["/test", "/tests", "/spec", "/docs/"].some((segment) => lower.includes(segment))) priority = 5;
  return [priority, (path.match(/\//g) ?? []).length, lower];
}

function selectKeyPaths(paths: string[]) {
  return [...new Set(paths)].sort((left, right) => {
    const a = rankPath(left);
    const b = rankPath(right);
    return a[0] - b[0] || a[1] - b[1] || a[2].localeCompare(b[2]);
  }).slice(0, MAX_TREE_FILES);
}

function detectStack(paths: string[], languages: Record<string, number>, manifests: Record<string, string>) {
  const lowered = new Set(paths.map((path) => path.toLowerCase()));
  const rootFiles = new Set([...lowered].filter((path) => !path.includes("/")));
  const dependencies: Record<string, string> = {};
  for (const [path, content] of Object.entries(manifests)) {
    if (!path.toLowerCase().endsWith("package.json")) continue;
    try {
      const parsed = JSON.parse(content) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
      Object.assign(dependencies, parsed.dependencies, parsed.devDependencies);
    } catch { /* Ignore a malformed public manifest and continue with path signals. */ }
  }
  const stack: string[] = [];
  if (rootFiles.has("package.json") || Object.keys(dependencies).length) {
    stack.push("Node.js");
    if (lowered.has("tsconfig.json") || Object.keys(languages).some((name) => name.toLowerCase() === "typescript")) stack.push("TypeScript");
    if (dependencies.next || ["next.config.js", "next.config.mjs", "next.config.ts"].some((name) => rootFiles.has(name)) || Object.keys(manifests).some((name) => name.toLowerCase().includes("/next/"))) stack.push("Next.js");
    if (dependencies.react || stack.includes("Next.js")) stack.push("React");
    if (lowered.has("vite.config.ts") || lowered.has("vite.config.js") || dependencies.vite) stack.push("Vite");
    if (dependencies.tailwindcss || lowered.has("tailwind.config.js") || lowered.has("postcss.config.mjs")) stack.push("Tailwind CSS");
  }
  const pythonManifest = Object.entries(manifests).filter(([name]) => /(?:requirements\.txt|pyproject\.toml)$/i.test(name)).map(([, content]) => content).join("\n").toLowerCase();
  if (["requirements.txt", "pyproject.toml", "setup.py"].some((name) => lowered.has(name)) || Object.keys(languages).some((name) => name.toLowerCase() === "python")) {
    stack.push("Python");
    if (lowered.has("requirements.txt") || lowered.has("pyproject.toml")) stack.push("Python tooling");
    if (/(^|[\s\["'=])fastapi([\s<>=~!;"']|$)/.test(pythonManifest)) stack.push("FastAPI");
  }
  if (rootFiles.has("dockerfile")) stack.push("Docker");
  if (lowered.has("prisma/schema.prisma")) stack.push("Prisma", "PostgreSQL");
  else if ([...lowered].some((path) => path.includes("postgres") && /\.(sql|toml|ya?ml)$/.test(path))) stack.push("PostgreSQL");
  if (lowered.has("cargo.toml")) stack.push("Rust");
  return [...new Set(stack)].slice(0, 8);
}

function makeInsights(paths: string[], repository: GitHubRepository, truncated: boolean) {
  const lower = paths.map((path) => path.toLowerCase());
  const hasReadme = lower.some((path) => (path.split("/").at(-1) ?? "").startsWith("readme"));
  const hasTests = lower.some((path) => /test|spec/.test(path));
  const hasCi = lower.some((path) => path.startsWith(".github/workflows/"));
  const insights = [
    { title: hasReadme ? "Project guide found" : "No README detected", detail: hasReadme ? "A README is present in the repository tree." : "Add a root README to explain how to run the project.", tone: hasReadme ? "good" : "note" },
    { title: hasTests ? "Test files detected" : "Tests not obvious", detail: hasTests ? "File names include a test or spec path." : "No test or spec paths were found in the default branch tree.", tone: hasTests ? "good" : "note" },
    { title: hasCi ? "Automated checks found" : "No CI workflow detected", detail: hasCi ? "A GitHub Actions workflow is present." : "A checked-in CI workflow can make changes easier to verify.", tone: hasCi ? "good" : "note" },
  ];
  if (truncated) insights.push({ title: "Large repository tree", detail: "GitHub truncated the recursive tree response; file signals cover the returned paths only.", tone: "note" });
  if (repository.archived) insights.push({ title: "Repository archived", detail: "GitHub marks this repository as archived.", tone: "note" });
  return insights.slice(0, 4);
}

async function githubGet(path: string) {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "RepoMind-Portfolio",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return fetch(`${GITHUB_API}${path}`, { headers, cache: "no-store", signal: AbortSignal.timeout(20_000) });
}

export async function POST(request: NextRequest) {
  let body: { repository?: unknown };
  try { body = await request.json() as { repository?: unknown }; }
  catch { return errorResponse("Request body must be valid JSON.", 400); }

  const repositoryName = normalizeRepository(body.repository);
  if (!repositoryName) return errorResponse("Enter a public GitHub repository as owner/name.", 400);
  const [owner, name] = repositoryName.split("/");

  try {
    const repositoryResponse = await githubGet(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`);
    if (repositoryResponse.status === 404) return errorResponse("Repository not found. Check the owner/name and make sure it is public.", 404);
    if (repositoryResponse.status === 403 || repositoryResponse.status === 429) return errorResponse("GitHub's public API limit was reached. Try again later.", 429);
    if (!repositoryResponse.ok) return errorResponse("GitHub could not return repository metadata right now.", 502);

    const repository = await repositoryResponse.json() as GitHubRepository;
    const branch = repository.default_branch;
    const encodedBranch = encodeURIComponent(branch);
    const [treeResponse, languagesResponse] = await Promise.all([
      githubGet(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/git/trees/${encodedBranch}?recursive=1`),
      githubGet(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/languages`),
    ]);
    if (treeResponse.status === 403 || languagesResponse.status === 403) return errorResponse("GitHub's public API limit was reached. Try again later.", 429);
    if (!treeResponse.ok || !languagesResponse.ok) return errorResponse("GitHub could not return this repository's file map.", 502);

    const tree = await treeResponse.json() as { tree?: { path: string; type: string }[]; truncated?: boolean };
    const allFiles = (tree.tree ?? []).filter((item) => item.type === "blob").map((item) => item.path);
    const languages = await languagesResponse.json() as Record<string, number>;
    const rootManifests = allFiles.filter((path) => !path.includes("/") && ["package.json", "requirements.txt", "pyproject.toml"].includes(path.toLowerCase()));
    const packageManifests = allFiles.filter((path) => path.toLowerCase().endsWith("/package.json") && path.split("/").length <= 4 && /^(packages|apps)\//i.test(path)).sort((a, b) => a.split("/").length - b.split("/").length || a.toLowerCase().localeCompare(b.toLowerCase())).slice(0, 3);
    const pythonManifests = allFiles.filter((path) => /(?:requirements\.txt|pyproject\.toml)$/i.test(path) && path.split("/").length <= 3 && /^(api|backend|server)\//i.test(path)).sort((a, b) => a.split("/").length - b.split("/").length || a.toLowerCase().localeCompare(b.toLowerCase())).slice(0, 2);
    const manifestPaths = [...new Set([...rootManifests, ...packageManifests, ...pythonManifests])].slice(0, 6);
    const manifestResponses = await Promise.all(manifestPaths.map((path) => githubGet(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodedBranch}`)));
    const manifests: Record<string, string> = {};
    for (const [index, response] of manifestResponses.entries()) {
      if (!response.ok) continue;
      const file = await response.json() as { content?: string };
      if (file.content) manifests[manifestPaths[index]] = Buffer.from(file.content, "base64").toString("utf-8");
    }

    const keyPaths = selectKeyPaths(allFiles);
    const description = repository.description ?? "";
    const languageNames = Object.keys(languages).slice(0, 5).join(", ") || "not reported";
    const topPaths = keyPaths.slice(0, 8).join(", ") || "no paths returned";
    const descriptor = description ? ` Its repository description is: ${description.slice(0, 220)}.` : "";

    return NextResponse.json({
      repository: {
        name: repository.name,
        owner: repository.owner.login,
        description,
        url: repository.html_url,
        stars: repository.stargazers_count,
        forks: repository.forks_count,
        open_issues: repository.open_issues_count,
        default_branch: branch,
        updated_at: repository.updated_at,
      },
      summary: `${repositoryName} is a public repository.${descriptor} GitHub reports ${languageNames}. Its default branch includes paths such as ${topPaths}. This summary is based on repository metadata and file names.`,
      summary_source: "heuristic",
      languages,
      files: keyPaths,
      stack: detectStack(allFiles, languages, manifests),
      insights: makeInsights(allFiles, repository, Boolean(tree.truncated)),
    });
  } catch (error) {
    const detail = error instanceof Error && error.name === "TimeoutError"
      ? "GitHub took too long to respond. Try again."
      : "The GitHub analysis service is temporarily unavailable. Try again later.";
    return errorResponse(detail, 503);
  }
}

