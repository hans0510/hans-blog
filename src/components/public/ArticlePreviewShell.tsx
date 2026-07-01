export function ArticlePreviewShell() {
  return (
    <section
      className="px-4 py-16 sm:px-6 lg:px-8"
      aria-label="Generic reading preview"
    >
      <div className="lab-reading-surface mx-auto w-full max-w-[840px] rounded-lab border border-[var(--lab-border-hairline)] bg-lab-surface/76 p-5 sm:p-6">
        <p className="font-mono text-[14px] font-normal leading-[1.4] text-lab-accent">
          reading surface
        </p>
        <h2 className="mt-3 text-[24px] font-semibold leading-[1.2] text-lab-text">
          Reading Surface Preview
        </h2>
        <div className="mt-6 max-w-[720px] space-y-4 text-[16px] font-normal leading-[1.5] text-lab-text-muted">
          <p>
            This generic technical-note typography preview shows how prose,
            headings, inline code, and code blocks sit on a calmer reading
            surface before real content is connected.
          </p>
          <p lang="zh-Hans">
            中文段落会保持稳定行高和足够对比度，长代码只在代码块内部横向滚动，
            不扩大页面宽度。
          </p>
          <p>
            inline code such as{" "}
            <code className="rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base px-1.5 py-0.5 font-mono text-[14px] text-lab-text">
              draft.status
            </code>{" "}
            stays readable without turning the prose into a console panel.
          </p>
        </div>

        <pre className="mt-6 overflow-x-auto rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base p-4 text-[14px] leading-[1.4] text-lab-text">
          <code>{`type DraftState = "sketch" | "review" | "ready";

function canConnectPreview(draft: { status: DraftState }) {
  return draft.status === "ready";
}`}</code>
        </pre>
      </div>
    </section>
  );
}
