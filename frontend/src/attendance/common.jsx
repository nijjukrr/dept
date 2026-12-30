import { useState } from 'react';
import { rate } from './data';
export function Wait({ error }) {
  return error ? (
    <p role="alert" className="att-warning">
      {error}
    </p>
  ) : (
    <div className="skeleton" role="status" style={{ height: 110 }} aria-label="Loading attendance" />
  );
}
export function Metrics({ values }) {
  return (
    <div className="att-metrics">
      {Object.entries(values).map(([k, v]) => (
        <div className="card" key={k}>
          <span>{k}</span>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
export function Trend({ data, title }) {
  const keys = Object.keys(data).sort();
  const [active, set] = useState(null);
  const key = keys.includes(active) ? active : keys.at(-1),
    item = data[key];
  return (
    <div className="card att-graph">
      <h3>{title}</h3>
      {item ? (
        <>
          <p aria-live="polite">
            {key} · {rate(item.n ? Math.round((item.credited * 1000) / item.n) / 10 : null)} credited ·{' '}
            {item.absent} counted absent
          </p>
          <div className="att-bars">
            {keys.map((k) => {
              const v = data[k],
                height = (100 * v.credited) / v.n;
              return (
                <button
                  key={k}
                  title={k + ' ' + height.toFixed(1) + '%'}
                  aria-label={k + ' ' + height.toFixed(1) + '%'}
                  aria-pressed={k === key}
                  onFocus={() => set(k)}
                  onMouseEnter={() => set(k)}
                  onClick={() => set(k)}
                >
                  <span style={{ height: Math.max(3, height) + '%' }} />
                </button>
              );
            })}
          </div>
          <footer>
            {keys[0]}
            <span>{keys.at(-1)}</span>
          </footer>
        </>
      ) : (
        <p>No submitted days in this period.</p>
      )}
    </div>
  );
}
export function Select({ label, value, options, onChange, empty, disabled }) {
  return (
    <label>
      {label}
      <select disabled={disabled} value={value || ''} onChange={(e) => onChange(e.target.value)}>
        {empty && <option value="">{empty}</option>}
        {options.map((x) =>
          typeof x === 'string' ? (
            <option key={x}>{x}</option>
          ) : (
            <option key={x[0]} value={x[0]}>
              {x[1]}
            </option>
          ),
        )}
      </select>
    </label>
  );
}
