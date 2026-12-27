export function ComingSoonScreen({ title }: { title: string }) {
  return (
    <section className="rounded border border-slate-300 bg-white px-6 py-10 text-center">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="mt-3 text-slate-600">Coming soon</p>
    </section>
  );
}
