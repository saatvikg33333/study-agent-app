"use client";

import { useState } from 'react';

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

type SubjectColor = 'Physics' | 'Biology' | 'Mathematics' | 'Computer Science' | 'Chemistry';

const subjectClasses: Record<SubjectColor, string> = {
  Physics: 'bg-sky-600 text-sky-100',
  Biology: 'bg-emerald-600 text-emerald-100',
  Mathematics: 'bg-violet-600 text-violet-100',
  'Computer Science': 'bg-orange-600 text-orange-100',
  Chemistry: 'bg-rose-600 text-rose-100',
};

const masteryScores: Record<string, number> = {
  Strong: 4,
  Proficient: 3,
  Developing: 2,
  Introduced: 1,
  'In Progress': 0,
};

function masteryLabel(level: string | null) {
  if (!level) return 'Unknown';
  return level;
}

function masteryPercent(level: string | null) {
  const score = masteryScores[level ?? ''] ?? 0;
  return Math.round((score / 4) * 100);
}

function formatDate(value: string | null) {
  if (!value) return 'Unknown';
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function ConceptCard({ concept }: { concept: ConceptRow }) {
  const [expanded, setExpanded] = useState(false);
  const subjectClass = subjectClasses[(concept.subject as SubjectColor) ?? 'Physics'] ?? subjectClasses.Physics;
  const percent = masteryPercent(concept.mastery_level);

  return (
    <div className="rounded-[2rem] border border-slate-800 bg-slate-900/90 p-6 shadow-xl shadow-slate-950/10 transition hover:border-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${subjectClass}`}>{concept.subject}</span>
          <div>
            <p className="text-xl font-semibold text-slate-100">{concept.concept}</p>
            <p className="text-sm text-slate-500">Last updated {formatDate(concept.last_updated)}</p>
          </div>
        </div>
        <div className="text-right">
          <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-300">
            {masteryLabel(concept.mastery_level)}
          </span>
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between text-sm text-slate-400">
          <span>Progress</span>
          <span>{percent}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <button
        type="button"
        onClick={() => setExpanded((current) => !current)}
        className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-200 transition hover:text-white"
      >
        {expanded ? 'Hide details' : 'View details'}
      </button>

      {expanded ? (
        <div className="mt-5 space-y-4 border-t border-slate-800 pt-5 text-sm text-slate-300">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Strong areas</p>
            <div className="flex flex-wrap gap-2">
              {(concept.strong_areas ?? []).map((area) => (
                <span key={area} className="rounded-full bg-emerald-700 px-3 py-1 text-xs text-emerald-100">
                  {area}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Weak areas</p>
            <div className="flex flex-wrap gap-2">
              {(concept.weak_areas ?? []).map((area) => (
                <span key={area} className="rounded-full bg-rose-700 px-3 py-1 text-xs text-rose-100">
                  {area}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Next steps</p>
            <div className="flex flex-wrap gap-2">
              {(concept.next_steps ?? []).map((step) => (
                <span key={step} className="rounded-full bg-sky-700 px-3 py-1 text-xs text-sky-100">
                  {step}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
