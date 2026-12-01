export default function DashboardPage() {
  return (
    <main className="relative flex min-h-[calc(100vh-2rem)] items-center justify-center overflow-hidden rounded-2xl bg-slate-50 px-5 py-12">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-blue-100/60 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-indigo-100/60 blur-3xl" />
      </div>

      <section className="relative w-full max-w-2xl text-center">
        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-3xl bg-blue-600 text-white shadow-xl shadow-blue-600/20">
          <svg viewBox="0 0 24 24" fill="none" className="h-10 w-10" aria-hidden="true">
            <path d="M4 17.5 9.2 12l3.3 3.2L20 7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M14.5 7.5H20V13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-blue-700 shadow-sm">
          <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" />
          Something new is on the way
        </div>

        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
          Coming <span className="text-blue-600">Soon.</span>
        </h1>

        <p className="mx-auto mt-6 max-w-lg text-base leading-7 text-slate-600 sm:text-lg">
          We’re building a smarter dashboard experience for your business.
          A fresh ZIVEXO experience is coming soon.
        </p>

        <div className="mx-auto mt-10 h-1.5 w-48 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full w-2/3 rounded-full bg-blue-600" />
        </div>

        <p className="mt-10 text-sm font-semibold tracking-[0.25em] text-slate-400">
          ZIVEXO CRM
        </p>
      </section>
    </main>
  );
}
