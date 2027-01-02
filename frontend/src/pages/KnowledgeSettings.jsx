import { useState } from 'react';
const fields = {
  'Local models': {
    host: 'Ollama address',
    generation: 'Answer model',
    verification: 'Verification model',
    embedding: 'Embedding model',
    reranker: 'Ranking method',
    router: 'Follow-up resolver',
    ocr: 'Scan recognition',
    store: 'Vector search',
  },
  'Retrieval limits': {
    chunkSize: 'Characters per passage',
    overlap: 'Overlap in characters',
    topK: 'Initial candidates',
    rerankK: 'Final passages',
    threshold: 'Sentence relevance threshold',
    context: 'Model context in tokens',
    temperature: 'Answer temperature',
  },
  'Answer and retrieval options': {
    generate: 'Select quotations with local AI',
    stream: 'Stream progress and checked answers',
    memory: 'Use recent conversation context',
    rerank: 'Rerank candidate passages',
    prune: 'Prune unrelated sentences',
    decompose: 'Split multi-part questions',
    verify: 'Verify answers independently',
    enrich: 'Generate context labels at indexing',
    late: 'Pool tokens across passage boundaries',
    multi: 'Include sentence vectors',
  },
};
export default function KnowledgeSettings({ config, models, save, inspect }) {
  const [draft, set] = useState(config);
  const stale = ['chunkSize', 'overlap', 'enrich', 'late', 'multi', 'embedding', 'host'].some(
    (k) => config[k] !== draft[k]
  );
  function input(k) {
    const value = draft[k];
    function change(v) {
      set({ ...draft, [k]: v });
      if (k === 'host') inspect(v);
    }
    if (typeof value === 'boolean')
      return <input checked={value} type="checkbox" onChange={(e) => change(e.target.checked)} />;
    if (models.choices[k])
      return (
        <select value={value} onChange={(e) => change(e.target.value)}>
          {models.choices[k].map((v) => (
            <option key={v} value={v}>
              {v}
              {['generation', 'verification', 'embedding', 'router'].includes(k) &&
              v !== 'rules' &&
              !models.models.includes(v)
                ? ' · unavailable'
                : ''}
            </option>
          ))}
        </select>
      );
    const [min, max, step = 1] = models.ranges[k];
    return (
      <input
        required
        min={min}
        max={max}
        step={step}
        type="number"
        value={value}
        onChange={(e) => change(e.target.value === '' ? '' : Number(e.target.value))}
      />
    );
  }
  return (
    <form
      className="ka-panel"
      onSubmit={(e) => {
        e.preventDefault();
        save('settings', draft);
      }}
    >
      <h2>Department settings</h2>
      <p>These settings apply to everyone in the department. Only local models can be selected.</p>
      <div className="ka-models" role="status">
        {Object.entries({
          Ollama: models.models.length,
          'Cross-encoder': models.offline.cross,
          'Late chunking': models.offline.dense,
          LanceDB: models.offline.lance,
        }).map(([name, ok]) => (
          <span key={name}>
            {name} · {ok ? 'Ready' : 'Unavailable'}
          </span>
        ))}
      </div>
      {Object.entries(fields).map(([section, group]) => (
        <section key={section}>
          <h3>{section}</h3>
          <div className="ka-controls">
            {Object.entries(group).map(([key, name]) => (
              <label key={key}>
                {typeof config[key] === 'boolean' ? (
                  <>
                    {input(key)} {name}
                  </>
                ) : (
                  <>
                    {name}
                    {input(key)}
                  </>
                )}
              </label>
            ))}
          </div>
        </section>
      ))}
      <p>
        Experimental options can add processing time. Missing cross-encoder weights trigger
        lightweight ranking. Failed verification withholds the answer.
      </p>
      {stale && (
        <p role="alert">
          Rebuild each affected document after saving. Existing indexes remain in place until
          rebuilt.
        </p>
      )}
      <button className="btn btn-primary">Save department settings</button>
      <h3>Configuration history</h3>
      {!models.changes.length && <p>No previous versions.</p>}
      {models.changes.map((x) => (
        <div className="ka-actions" key={x.id}>
          <span>
            Before {new Date(x.created_at).toLocaleString()} · {x.prior.embedding} ·{' '}
            {x.prior.generation}
          </span>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'Restore these department settings? You may need to rebuild indexes.'
                )
              )
                save('rollback', { id: x.id });
            }}
          >
            Restore settings
          </button>
        </div>
      ))}
    </form>
  );
}
