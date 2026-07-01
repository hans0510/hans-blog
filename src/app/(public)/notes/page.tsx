import Link from "next/link";

export default function NotesPage() {
  return (
    <section className="mx-auto flex min-h-[calc(100svh-64px)] w-full max-w-[1120px] flex-col justify-center px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-[720px]">
        <p className="font-mono text-[14px] font-normal leading-[1.4] text-lab-accent">
          Notes
        </p>
        <h1
          className="mt-3 text-[40px] font-semibold leading-[1.1] text-lab-text"
          lang="zh-Hans"
        >
          笔记尚未发布
        </h1>
        <p
          className="mt-6 text-[16px] font-normal leading-[1.5] text-lab-text-muted"
          lang="zh-Hans"
        >
          写作工作流和内容系统接入后，已发布的技术笔记会出现在这里。
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-11 items-center rounded-lab border border-[var(--lab-border-hairline)] px-4 text-[14px] font-normal leading-[1.4] text-lab-text-muted transition-colors duration-150 hover:border-[var(--lab-border-active)] hover:bg-lab-surface hover:text-lab-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-accent"
        >
          Back to Lab Index
        </Link>
      </div>
    </section>
  );
}
