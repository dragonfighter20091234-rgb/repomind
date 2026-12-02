import pytest
from pydantic import ValidationError

from app.main import AnalyzeRequest, detect_stack, make_insights, select_key_paths


def test_repository_input_accepts_owner_name_and_canonical_url():
    assert AnalyzeRequest(repository="octocat/Hello-World").repository == "octocat/Hello-World"
    assert AnalyzeRequest(repository="https://github.com/octocat/Hello-World/").repository == "octocat/Hello-World"


@pytest.mark.parametrize("value", ["", "owner", "owner/name/extra", "https://evil.test/a/b", "../repo", "owner/.."])
def test_repository_input_rejects_non_github_paths(value):
    with pytest.raises(ValidationError):
        AnalyzeRequest(repository=value)


def test_stack_detection_uses_manifest_and_language_signals():
    files = ["package.json", "tsconfig.json", "prisma/schema.prisma", "Cargo.toml"]
    manifest = {"package.json": '{"dependencies":{"next":"15","react":"19","tailwindcss":"4"}}'}
    stack = detect_stack(files, {"TypeScript": 900}, manifest)
    assert stack == ["Node.js", "TypeScript", "Next.js", "React", "Tailwind CSS", "Prisma", "PostgreSQL", "Rust"]


def test_python_manifest_detects_fastapi_without_executing_manifest():
    stack = detect_stack(["pyproject.toml", "main.py"], {"Python": 100}, {"pyproject.toml": '[project]\ndependencies = ["fastapi>=0.100"]'})
    assert "FastAPI" in stack


def test_insights_are_explicit_about_missing_project_signals():
    insights = make_insights(["src/main.py"], {"archived": False}, False)
    assert [item["tone"] for item in insights] == ["note", "note", "note"]
    assert "No README" in insights[0]["title"]


def test_key_path_map_prioritizes_readme_manifests_and_ci():
    paths = select_key_paths(["src/main.ts", ".github/workflows/ci.yml", "package.json", "README.md", "src/main.test.ts", "nested/README.md"])
    assert paths[:3] == ["README.md", "package.json", ".github/workflows/ci.yml"]
