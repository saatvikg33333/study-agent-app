import { createClient } from '@supabase/supabase-js';
import ConceptCard from './concept-card';
import TopNav from '../components/top-nav';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
);

type ConceptRow = {
  id: number;
  subject: string;
  concept: string;
  mastery_level: string | null;
  weak_areas: string[] | null;
  strong_areas: string[] | null;
  next_steps: string[] | null;
  last_updated: string | null;
};

const masteryScores: Record<string, number> = {
  Strong: 4,
  Proficient: 3,
  Developing: 2,
  Introduced: 1,
  'In Progress': 0,
};

async function getConcepts() {
  const { data } = await supabase.from('concepts').select('*');
  return (data ?? []) as ConceptRow[];
}

export default async function DashboardPage() {
  const concepts = await getConcepts();
  const uniqueSubjects = new Set(concepts.map((item) => item.subject)).size;
  const totalConcepts = concepts.length;
  const averagePercent = totalConcepts === 0
    ? 0
    : Math.round(
        concepts.reduce((sum, item) => sum + (masteryScores[item.mastery_level ?? ''] ?? 0), 0) /
          (totalConcepts * 4) *
          100,
      );

  return (
    <main className="mx-auto flex min-h-[calc(100vh-96px)] max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
      <TopNav />
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-lg shadow-slate-950/20">
          <p className="text-sm uppercase tracking-[0.24em] text-slate-500">Concepts studied</p>
          <p className="mt-4 text-4xl font-semibold text-slate-50">{totalConcepts}</p>
        </div>
        <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-lg shadow-slate-950/20">
          <p className="text-sm uppercase tracking-[0.24em] text-slate-500">Unique subjects</p>
          <p className="mt-4 text-4xl font-semibold text-slate-50">{uniqueSubjects}</p>
        </div>
        <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-lg shadow-slate-950/20">
          <p className="text-sm uppercase tracking-[0.24em] text-slate-500">Average mastery</p>
          <p className="mt-4 text-4xl font-semibold text-slate-50">{averagePercent}%</p>
        </div>
      </section>

      <section className="space-y-4">
        {concepts.map((concept) => (
          <ConceptCard key={concept.id} concept={concept} />
        ))}
      </section>
    </main>
  );
}
