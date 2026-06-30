const scaffoldModules = [
  {
    label: "App Router",
    value: "Server-rendered shell",
  },
  {
    label: "Tailwind v4",
    value: "Lab tokens online",
  },
  {
    label: "Playwright",
    value: "Browser proof pending",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-[1120px] flex-col px-4 py-12 sm:px-6 lg:px-8">
      <section className="flex min-h-[calc(100svh-96px)] flex-col justify-center gap-8">
        <div className="max-w-[720px]">
          <p className="font-mono text-[14px] leading-[1.4] text-lab-accent">
            Hans 的技术实验室 / scaffold baseline
          </p>
          <h1 className="mt-4 text-[40px] font-semibold leading-[1.1] text-lab-text">
            Hans&apos; Tech Lab
          </h1>
          <p className="mt-6 max-w-[68ch] text-[16px] leading-[1.5] text-lab-text-muted">
            A quiet technical lab for programming notes, system sketches, and
            implementation logs. This slice establishes the app foundation,
            visual tokens, and browser verification path before content systems
            are connected.
          </p>
        </div>

        <div
          id="lab-foundation"
          className="grid gap-4 border-y border-[var(--lab-border-hairline)] py-6 md:grid-cols-3"
          aria-label="Scaffold status"
        >
          {scaffoldModules.map((module) => (
            <div
              key={module.label}
              className="rounded-lab border border-[var(--lab-border-hairline)] bg-lab-surface/72 p-4"
            >
              <p className="font-mono text-[14px] leading-[1.4] text-lab-muted">
                {module.label}
              </p>
              <p className="mt-2 text-[16px] leading-[1.5] text-lab-text">
                {module.value}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
