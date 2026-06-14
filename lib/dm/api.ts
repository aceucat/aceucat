// lib/dm/api.ts
// Read Decision Making content from Supabase via the PostgREST endpoint.
//
// Reads use the public anon key — `dm_questions`, `dm_mocks` and
// `dm_mock_questions` all have a `SELECT … USING (true)` RLS policy, so no
// login is needed to fetch questions. The URL + anon key are public by design
// (RLS protects the data); we read them from env when present and fall back to
// the known public values so the deployed site works without extra config.

import type {
  DMExam,
  DMMockSummary,
  DMQuestion,
} from "./types";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "https://jpccpybrauzfrfjjreov.supabase.co";

// Legacy anon JWT (public, anon role) — widely compatible with PostgREST.
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpwY2NweWJyYXV6ZnJmampyZW92Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA4Mzg4MjYsImV4cCI6MjA5NjQxNDgyNn0.-lLDC6e4G1iIJsMRuf3etmW57EOhElLqooyELaw2UbA";

const REST = `${SUPABASE_URL.replace(/\/$/, "")}/rest/v1`;

async function rest<T>(path: string): Promise<T> {
  const res = await fetch(`${REST}/${path}`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  }
  return res.json() as Promise<T>;
}

/** Published Decision Making mini/full mocks, ordered for display. */
export async function getPublishedDmMocks(): Promise<DMMockSummary[]> {
  type Row = {
    id: string;
    title: string;
    kind: "mini" | "full";
    time_limit_s: number | null;
    position: number;
    dm_mock_questions: { count: number }[];
  };
  const rows = await rest<Row[]>(
    "dm_mocks?status=eq.published" +
      "&select=id,title,kind,time_limit_s,position,dm_mock_questions(count)" +
      "&order=position.asc",
  );
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    kind: r.kind,
    timeLimitS: r.time_limit_s ?? 2220,
    position: r.position,
    questionCount: r.dm_mock_questions?.[0]?.count ?? 0,
  }));
}

/** A single mock plus its questions, in order. */
export async function getDmExam(mockId: string): Promise<DMExam | null> {
  const id = encodeURIComponent(mockId);

  type MockRow = { id: string; title: string; time_limit_s: number | null };
  const mocks = await rest<MockRow[]>(
    `dm_mocks?id=eq.${id}&select=id,title,time_limit_s&limit=1`,
  );
  const mock = mocks[0];
  if (!mock) return null;

  type LinkRow = { position: number; dm_questions: DMQuestion | null };
  const links = await rest<LinkRow[]>(
    `dm_mock_questions?mock_id=eq.${id}` +
      "&select=position,dm_questions(id,type,format,passage,payload,correct,explanation)" +
      "&order=position.asc",
  );

  const questions = links
    .map((l) => l.dm_questions)
    .filter((q): q is DMQuestion => q != null);

  return {
    id: mock.id,
    title: mock.title,
    timeLimitS: mock.time_limit_s ?? 2220,
    questions,
  };
}
