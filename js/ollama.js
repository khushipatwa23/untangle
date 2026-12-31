// Optional: sort with a free model running on your own computer through Ollama (https://ollama.com).
// Off by default. If it fails for any reason the built-in engine takes over.

const COLS_HELP = {
  other: 'a task that belongs to none of the goals',
  habits: 'something to repeat regularly',
  notes: 'information or an idea worth keeping, not an action',
  someday: 'a far-off wish, not for these twelve weeks',
  delete: 'a worry or rumination to let go of',
};

const base = (url) => String(url || 'http://localhost:11434').replace(/\/+$/, '');

export async function testOllama(cfg) {
  const res = await fetch(`${base(cfg.url)}/api/tags`, { method: 'GET' });
  if (!res.ok) throw new Error(`Ollama answered ${res.status}`);
  const data = await res.json();
  return (data.models || []).map((m) => m.name);
}

/**
 * Ask the local model to place each thought in a column.
 * Returns Map(thoughtId -> column) for the answers it could validate.
 */
export async function ollamaSort(thoughts, goals, cfg, { timeoutMs = 60000 } = {}) {
  const goalKeys = goals.map((g, i) => [`goal${i + 1}`, g]);
  const columns = [
    ...goalKeys.map(([k, g]) => `"${k}": a step towards the goal "${g.title}"`),
    ...Object.entries(COLS_HELP).map(([k, v]) => `"${k}": ${v}`),
  ];
  const prompt = `You sort a person's brain dump into columns for a twelve-week planner.
Columns:
${columns.join('\n')}

Thoughts:
${thoughts.map((t, i) => `${i + 1}. ${t.text}`).join('\n')}

Answer with JSON only, shaped like {"items":[{"n":1,"column":"goal1"}]}, one entry per thought, using only the column keys above.`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${base(cfg.url)}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: cfg.model,
        stream: false,
        format: 'json',
        options: { temperature: 0 },
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Ollama answered ${res.status}`);
    const data = await res.json();
    const parsed = JSON.parse(data?.message?.content || '{}');
    const keyToCol = new Map([...goalKeys.map(([k, g]) => [k, g.id]), ...Object.keys(COLS_HELP).map((k) => [k, k])]);
    const out = new Map();
    for (const row of parsed.items || []) {
      const t = thoughts[Number(row.n) - 1];
      const col = keyToCol.get(String(row.column || '').trim());
      if (t && col) out.set(t.id, col);
    }
    return out;
  } finally {
    clearTimeout(timer);
  }
}
