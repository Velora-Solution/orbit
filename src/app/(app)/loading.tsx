/** Affiché instantanément pendant le chargement d’une page : la navigation réagit tout de suite. */
export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Chargement">
      <div className="h-9 w-56 rounded-xl bg-white/[0.06]" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-3xl bg-white/[0.05]" />)}
      </div>
      <div className="h-72 rounded-3xl bg-white/[0.04]" />
    </div>
  );
}
