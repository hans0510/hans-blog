import Link from "next/link";
import { contentRoutes } from "@/config/routes";
import { siteConfig } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-[var(--lab-border-hairline)] bg-lab-base/92">
      <div className="mx-auto grid w-full max-w-[1120px] gap-6 px-4 py-8 sm:px-6 md:grid-cols-[1fr_auto] lg:px-8">
        <div className="max-w-[68ch]">
          <p className="text-[16px] font-semibold leading-[1.5] text-lab-text">
            {siteConfig.brand.en}
          </p>
          <p className="mt-1 text-[14px] font-normal leading-[1.4] text-lab-text-muted">
            {siteConfig.brand.zh}
          </p>
          <p className="mt-3 text-[14px] font-normal leading-[1.4] text-lab-muted">
            {siteConfig.footer.tagline}
          </p>
          <a
            href={`mailto:${siteConfig.email}`}
            className="mt-4 inline-flex min-h-11 items-center rounded-lab border border-[var(--lab-border-hairline)] px-3 text-[14px] font-normal leading-[1.4] text-lab-text-muted transition-colors duration-150 hover:border-[var(--lab-border-active)] hover:text-lab-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-accent"
          >
            Email {siteConfig.email}
          </a>
        </div>

        <nav aria-label="Footer navigation">
          <ul className="grid gap-2 sm:grid-cols-4 md:grid-cols-1">
            {contentRoutes.map((route) => (
              <li key={route.key}>
                <Link
                  href={route.href}
                  className="flex min-h-11 items-center rounded-lab px-2 text-[14px] font-normal leading-[1.4] text-lab-text-muted transition-colors duration-150 hover:bg-lab-surface hover:text-lab-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-accent"
                >
                  {route.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
