import { NextRequest, NextResponse } from "next/server";

const apiBase = process.env.REPOMIND_API_URL ?? "http://127.0.0.1:8000";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const response = await fetch(`${apiBase}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    const payload = await response.json();
    return NextResponse.json(payload, { status: response.status });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "Analysis took too long. Try a smaller repository or retry."
      : "The RepoMind API is unavailable. Start the FastAPI service on port 8000.";
    return NextResponse.json({ detail: message }, { status: 503 });
  }
}
