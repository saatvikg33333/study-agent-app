import { streamText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
);

type ConceptRow = {
  mastery_level?: string | null;
  weak_areas?: string | string[] | null;
  strong_areas?: string | string[] | null;
};

function normalizeAreaField(field: string | string[] | null | undefined) {
  if (!field) return '';
  if (Array.isArray(field)) return field.filter(Boolean).join(', ');
  return field.trim();
}

function buildSystemPrompt(
  row: ConceptRow | null,
  subject: string,
  concept: string,
): string {
  const topicLabel = subject || concept ? `the learner's topic is ${subject || 'the subject'}${concept ? ` and concept is ${concept}` : ''}` : 'a topic the learner wants to understand';

  if (!row) {
    return `You are a patient tutor explaining ${topicLabel}. Use a beginner-friendly tone, lead with an analogy, and define all terms clearly so a new learner can follow each step.`;
  }

  const weakAreas = normalizeAreaField(row.weak_areas);
  const strongAreas = normalizeAreaField(row.strong_areas);
  const contextLines = [`The learner is studying ${subject || 'the subject'}${concept ? ` and concept ${concept}` : ''}.`];

  if (weakAreas) {
    contextLines.push(`Weak areas to address: ${weakAreas}.`);
  }

  if (strongAreas) {
    contextLines.push(`Strong areas to build on: ${strongAreas}.`);
  }

  if (!weakAreas && !strongAreas) {
    contextLines.push('There are no recorded weak or strong areas for this learner.');
  }

  const masteryLevel = row.mastery_level?.trim() ?? '';
  const modePrompt =
    masteryLevel === 'Introduced' || masteryLevel === 'Developing'
      ? 'Reference prior knowledge, mention weak areas when relevant, and maintain a moderate pace that supports steady progress.'
      : masteryLevel === 'Proficient' || masteryLevel === 'Strong'
      ? 'Use a technical tone, skip basic definitions, and focus on nuance and deeper insight for this learner.'
      : 'Match the learner with a balanced explanation that is clear and supportive, while remaining precise.';

  return `${contextLines.join(' ')} ${modePrompt}`;
}

export async function POST(req: Request) {
  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== 'object' ||
    body === null ||
    typeof (body as any).userMessage !== 'string'
  ) {
    return NextResponse.json({ error: 'Request must include userMessage as a string' }, { status: 400 });
  }

  const userMessage = ((body as any).userMessage as string).trim();
  const subject = typeof (body as any).subject === 'string' ? (body as any).subject.trim() : '';
  const concept = typeof (body as any).concept === 'string' ? (body as any).concept.trim() : '';

  if (!userMessage) {
    return NextResponse.json({ error: 'userMessage cannot be empty' }, { status: 400 });
  }

  let row: ConceptRow | null = null;

  if (subject && concept) {
    const { data, error } = await supabase
      .from('concepts')
      .select('mastery_level, weak_areas, strong_areas')
      .eq('subject', subject)
      .eq('concept', concept)
      .maybeSingle();

    if (error) {
      console.error('Supabase query failed', error);
      return NextResponse.json({ error: 'Failed to query Supabase' }, { status: 500 });
    }

    row = data ?? null;
  }

  const systemPrompt = buildSystemPrompt(row, subject, concept);

  const result = await streamText({
    model: anthropic('claude-sonnet-4-5'),
    system: systemPrompt,
    prompt: userMessage,
    providerOptions: {
      anthropic: {
        apiKey: process.env.ANTHROPIC_API_KEY,
      },
    },
  });

  return new NextResponse(result.textStream.pipeThrough(new TextEncoderStream()), {
    status: 200,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
    },
  });
}
