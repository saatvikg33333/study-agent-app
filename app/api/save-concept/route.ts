import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
);

type SaveConceptRequest = {
  subject: string;
  concept: string;
  masteryLevel: string;
  overviewGist: string;
  deepDiveGist: string[];
  strongAreas: string[];
  weakAreas: string[];
  nextSteps: string[];
  notes: string;
};

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export async function POST(req: Request) {
  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Request body must be an object' }, { status: 400 });
  }

  const {
    subject,
    concept,
    masteryLevel,
    overviewGist,
    deepDiveGist,
    strongAreas,
    weakAreas,
    nextSteps,
    notes,
  } = body as Record<string, unknown>;

  if (typeof subject !== 'string' || !subject.trim()) {
    return NextResponse.json({ error: 'subject is required and must be a non-empty string' }, { status: 400 });
  }

  if (typeof concept !== 'string' || !concept.trim()) {
    return NextResponse.json({ error: 'concept is required and must be a non-empty string' }, { status: 400 });
  }

  if (typeof masteryLevel !== 'string') {
    return NextResponse.json({ error: 'masteryLevel must be a string' }, { status: 400 });
  }

  if (typeof overviewGist !== 'string') {
    return NextResponse.json({ error: 'overviewGist must be a string' }, { status: 400 });
  }

  if (!isStringArray(deepDiveGist)) {
    return NextResponse.json({ error: 'deepDiveGist must be an array of strings' }, { status: 400 });
  }

  if (!isStringArray(strongAreas)) {
    return NextResponse.json({ error: 'strongAreas must be an array of strings' }, { status: 400 });
  }

  if (!isStringArray(weakAreas)) {
    return NextResponse.json({ error: 'weakAreas must be an array of strings' }, { status: 400 });
  }

  if (!isStringArray(nextSteps)) {
    return NextResponse.json({ error: 'nextSteps must be an array of strings' }, { status: 400 });
  }

  if (typeof notes !== 'string') {
    return NextResponse.json({ error: 'notes must be a string' }, { status: 400 });
  }

  const payload = {
    subject: subject.trim(),
    concept: concept.trim(),
    mastery_level: masteryLevel.trim(),
    overview_gist: overviewGist.trim(),
    deep_dive_gist: deepDiveGist,
    strong_areas: strongAreas,
    weak_areas: weakAreas,
    next_steps: nextSteps,
    notes: notes.trim(),
    last_updated: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('concepts')
    .upsert(payload, { onConflict: 'subject,concept' })
    .select('*')
    .single();

  if (error) {
    console.error('Supabase upsert failed', error);
    return NextResponse.json({ error: 'Failed to save concept' }, { status: 500 });
  }

  return NextResponse.json({ success: true, concept: data });
}
