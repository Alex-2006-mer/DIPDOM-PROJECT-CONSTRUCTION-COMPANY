export default function DataState({ error = false, children }) {
  return <div className="card" role={error ? 'alert' : 'status'}>{children}</div>;
}
