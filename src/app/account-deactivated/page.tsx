export default function AccountDeactivatedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <img
          src="/branding/zivexo-logo.png"
          alt="ZIVEXO"
          className="mx-auto mb-6 h-12 w-12 object-contain"
        />
        <h1 className="text-2xl font-bold text-slate-900">
          Your Account Is Deactivated
        </h1>
        <p className="mt-4 text-sm leading-6 text-slate-600">
          Your account has been deactivated by the ZIVEXO team.
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Please contact the ZIVEXO team for assistance.
        </p>
      </section>
    </main>
  );
}
