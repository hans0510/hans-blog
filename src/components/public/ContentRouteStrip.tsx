import Link from "next/link";
import {
  Archive,
  BookOpenText,
  Layers,
  Search,
  type LucideIcon,
} from "lucide-react";
import { contentRoutes, type ContentRoute } from "@/config/routes";

const routeIcons = {
  notes: BookOpenText,
  series: Layers,
  archive: Archive,
  search: Search,
} satisfies Record<ContentRoute["key"], LucideIcon>;

export function ContentRouteStrip() {
  return (
    <section
      id="lab-index"
      className="lab-section-divider scroll-mt-24 border-y border-[var(--lab-border-hairline)] bg-lab-base/52 px-4 py-10 sm:px-6 lg:px-8"
      aria-labelledby="lab-index-heading"
    >
      <div className="mx-auto grid w-full max-w-[1120px] gap-6 lg:grid-cols-[280px_1fr]">
        <div>
          <p className="font-mono text-[14px] font-normal leading-[1.4] text-lab-accent">
            content routes
          </p>
          <h2
            id="lab-index-heading"
            className="mt-3 text-[24px] font-semibold leading-[1.2] text-lab-text"
          >
            Lab Index
          </h2>
          <p
            className="mt-3 text-[16px] font-normal leading-[1.5] text-lab-text-muted"
            lang="zh-Hans"
          >
            笔记、系列、归档和搜索会在内容系统接入后连接到真实技术记录。
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {contentRoutes.map((route) => {
            const Icon = routeIcons[route.key];

            return (
              <div
                key={route.key}
                className="lab-glow-card rounded-lab border border-[var(--lab-border-hairline)] bg-lab-surface/76 p-4"
              >
                <div className="flex min-h-11 items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lab border border-[var(--lab-border-active)] text-lab-accent">
                    <Icon size={18} aria-hidden="true" strokeWidth={1.8} />
                  </span>
                  <Link
                    href={route.href}
                    className="inline-flex min-h-11 items-center rounded-lab text-[16px] font-semibold leading-[1.5] text-lab-text transition-colors duration-150 hover:text-lab-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-accent"
                  >
                    {route.label}
                  </Link>
                </div>
                <p className="mt-3 text-[14px] font-normal leading-[1.4] text-lab-text-muted">
                  {route.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
