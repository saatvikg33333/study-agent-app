import { generateText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { NextResponse } from 'next/server';

type DetectConceptRequest = {
  userMessage: string;
};

type DetectConceptResult = {
  subject: string;
  concept: string;
};

function parseJsonResponse(text: string): DetectConceptResult {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return { subject: '', concept: '' };
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      subject: typeof parsed.subject === 'string' ? parsed.subject : '',
      concept: typeof parsed.concept === 'string' ? parsed.concept : '',
    };
  } catch {
    return { subject: '', concept: '' };
  }
}

export async function POST(req: Request) {
  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Request must be a JSON object' }, { status: 400 });
  }

  const userMessage = typeof (body as any).userMessage === 'string'
    ? (body as any).userMessage.trim()
    : typeof (body as any).message === 'string'
    ? (body as any).message.trim()
    : '';

  if (!userMessage) {
    return NextResponse.json({ error: 'userMessage is required' }, { status: 400 });
  }

  const prompt = `Extract the subject and concept from this study question. If it is not about studying a concept, return subject: '' and concept: ''. Respond with only valid JSON and no extra text.\n\nMessage: ${userMessage}`;

  try {
    const response = await generateText({
      model: anthropic('claude-sonnet-4-5'),
      prompt,
      providerOptions: {
        anthropic: {
          apiKey: process.env.ANTHROPIC_API_KEY,
        },
      },
    });

    const text = typeof response.output === 'string' ? response.output : '';
    const result = parseJsonResponse(text);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Anthropic detect-concept failed', error);
    return NextResponse.json({ subject: '', concept: '' });
  }
}
