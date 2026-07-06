import Link from "next/link";
import { ArrowRight, Mail, Terminal } from "lucide-react";
import { siteConfig } from "@/config/site";

export function HeroIdentity() {
  return (
    <section className="relative flex min-h-[calc(100svh-88px)] flex-col justify-center overflow-hidden px-4 py-12 sm:px-6 md:min-h-[calc(100svh-96px)] lg:px-8">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-lab-accent/60 to-transparent" />
      <div className="pointer-events-none absolute inset-x-4 bottom-4 h-8 border-b border-[var(--lab-border-hairline)] opacity-70 sm:inset-x-6 lg:inset-x-8" />

      <div className="mx-auto w-full max-w-[1120px]">
        <div className="max-w-[720px]">
          <p className="inline-flex min-h-11 items-center gap-2 rounded-lab border border-[var(--lab-border-hairline)] bg-lab-surface/72 px-3 font-mono text-[14px] font-normal leading-[1.4] text-lab-accent">
            <Terminal size={16} aria-hidden="true" strokeWidth={1.8} />
            <span lang="zh-Hans">{siteConfig.hero.eyebrow}</span>
          </p>

          <h1
            className="mt-6 text-[40px] font-semibold leading-[1.1] text-lab-text"
            lang="zh-Hans"
          >
            {siteConfig.hero.title}
          </h1>

          <p
            className="mt-6 max-w-[68ch] text-[16px] font-normal leading-[1.5] text-lab-text-muted"
            lang="zh-Hans"
          >
            {siteConfig.hero.description}
          </p>
          <p
            className="mt-3 max-w-[68ch] text-[16px] font-normal leading-[1.5] text-lab-text-muted"
            lang="zh-Hans"
          >
            {siteConfig.hero.descriptionZh}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link
              href="/notes"
              className="lab-action-glow lab-flow-border inline-flex min-h-11 items-center justify-center gap-2 rounded-lab border border-[var(--lab-border-active)] bg-lab-surface px-4 text-[14px] font-semibold leading-[1.4] text-lab-text shadow-[0_0_30px_rgba(46,242,181,0.14)] transition-colors duration-150 hover:border-lab-accent hover:bg-lab-surface-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-accent"
            >
              <span>{siteConfig.hero.primaryCta}</span>
              <ArrowRight size={16} aria-hidden="true" strokeWidth={1.8} />
            </Link>

            <Link
              href="#lab-index"
              className="lab-action-glow inline-flex min-h-11 items-center justify-center rounded-lab border border-[var(--lab-border-hairline)] px-4 text-[14px] font-normal leading-[1.4] text-lab-text-muted transition-colors duration-150 hover:border-[var(--lab-border-active)] hover:bg-lab-surface hover:text-lab-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-accent"
            >
              {siteConfig.hero.secondaryCta}
            </Link>

            <a
              href={`mailto:${siteConfig.email}`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lab px-1 text-[14px] font-normal leading-[1.4] text-lab-text-muted transition-colors duration-150 hover:text-lab-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-accent sm:px-3"
            >
              <Mail size={16} aria-hidden="true" strokeWidth={1.8} />
              <span>邮箱 {siteConfig.email}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
