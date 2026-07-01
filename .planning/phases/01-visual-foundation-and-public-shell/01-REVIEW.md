---
phase: 01-visual-foundation-and-public-shell
reviewed: 2026-07-01T06:02:04Z
depth: standard
files_reviewed: 29
files_reviewed_list:
  - src/app/%5F%5Fskeleton/page.tsx
  - src/app/(public)/archive/page.tsx
  - src/app/(public)/layout.tsx
  - src/app/(public)/notes/page.tsx
  - src/app/(public)/page.tsx
  - src/app/(public)/search/page.tsx
  - src/app/(public)/series/page.tsx
  - src/app/__skeleton/page.tsx
  - src/app/api/skeleton-probe/route.ts
  - src/app/globals.css
  - src/app/layout.tsx
  - src/components/public/ArticlePreviewShell.tsx
  - src/components/public/ContentRouteStrip.tsx
  - src/components/public/FeaturedNoteCard.tsx
  - src/components/public/HeroIdentity.tsx
  - src/components/public/MobileNav.tsx
  - src/components/public/PublicShell.tsx
  - src/components/public/SiteFooter.tsx
  - src/components/public/SiteHeader.tsx
  - src/components/skeleton/SkeletonProbeClient.tsx
  - src/components/visual/LabBackground.tsx
  - src/components/visual/LabBackgroundClient.tsx
  - src/components/visual/SignalNetworkCanvas.tsx
  - src/config/routes.ts
  - src/config/site.ts
  - src/lib/skeleton/probe-store.ts
  - src/tests/e2e/public-shell.spec.ts
  - src/tests/e2e/skeleton.spec.ts
  - src/tests/e2e/visual-effects.spec.ts
findings:
  critical: 1
  warning: 5
  info: 0
  total: 6
status: issues_found
---

# Phase 01: Code Review Report

**Reviewed:** 2026-07-01T06:02:04Z
**Depth:** standard
**Files Reviewed:** 29
**Status:** issues_found

## Summary

Reviewed the public shell, visual background, skeleton probe route, configuration files, and Playwright coverage at standard depth. Lint, TypeScript, and `next build` all pass, but the build also confirms that the skeleton diagnostic page and write API are present in the production route manifest. The main concerns are a public unauthenticated diagnostic write surface, non-atomic probe persistence, and accessibility/responsive gaps around the mobile navigation and bilingual content.

## Narrative Findings (AI reviewer)

### Critical Issues

#### CR-01: BLOCKER - Production Exposes the Skeleton Diagnostic Write Surface

**File:** `src/app/%5F%5Fskeleton/page.tsx:1`, `src/app/api/skeleton-probe/route.ts:19`

**Issue:** The encoded `%5F%5Fskeleton` route intentionally publishes `/__skeleton`, and `next build` includes both `/__skeleton` and `/api/skeleton-probe` in the production app. The page exposes a browser control that calls an unauthenticated `POST`, and the API writes to `.next/cache/skeleton-probe.json`. "Unlisted" is not an access control boundary; deployed visitors can mutate server-side diagnostic state.

**Fix:**

```tsx
// src/app/%5F%5Fskeleton/page.tsx
import { notFound } from "next/navigation";
import SkeletonPage from "../__skeleton/page";

function skeletonProbeEnabled() {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.ENABLE_SKELETON_PROBE === "true"
  );
}

export default function EncodedSkeletonPage() {
  if (!skeletonProbeEnabled()) {
    notFound();
  }

  return <SkeletonPage />;
}
```

```ts
// src/app/api/skeleton-probe/route.ts
function skeletonProbeEnabled() {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.ENABLE_SKELETON_PROBE === "true"
  );
}

function disabledProbeResponse() {
  return new NextResponse(null, { status: 404 });
}

export async function GET() {
  if (!skeletonProbeEnabled()) {
    return disabledProbeResponse();
  }

  return probeResponse(await readProbe());
}

export async function POST() {
  if (!skeletonProbeEnabled()) {
    return disabledProbeResponse();
  }

  return probeResponse(await writeProbe());
}
```

### Warnings

#### WR-01: WARNING - Concurrent Probe Writes Lose Updates

**File:** `src/lib/skeleton/probe-store.ts:55`

**Issue:** `writeProbe()` performs a read-modify-write without serialization. Two overlapping `POST /api/skeleton-probe` calls can both read the same `count` and both write the same incremented value, so one write is lost. This also makes the Playwright skeleton contract weaker under the suite's parallel execution.

**Fix:** Serialize writes in-process for the local probe, and use a real transactional store or file lock if this ever survives beyond local diagnostics.

```ts
let writeQueue: Promise<void> = Promise.resolve();

export async function writeProbe(): Promise<ProbeState> {
  const operation = writeQueue.then(async () => {
    const current = await readProbe();
    const next = {
      count: current.count + 1,
      updatedAt: new Date().toISOString(),
    };

    await mkdir(dirname(probePath), { recursive: true });
    await writeFile(probePath, JSON.stringify(next), "utf8");

    return next;
  });

  writeQueue = operation.then(
    () => undefined,
    () => undefined,
  );

  return operation;
}
```

#### WR-02: WARNING - Mobile Menu Can Leave the Page Scroll-Locked After Responsive Resize

**File:** `src/components/public/MobileNav.tsx:36`, `src/components/public/MobileNav.tsx:94`

**Issue:** Opening the mobile menu sets `document.body.style.overflow = "hidden"`, but the whole component is hidden at the `md` breakpoint. If the menu is open during a resize or orientation change to desktop width, the dialog disappears via `md:hidden` while `open` remains true and body scrolling remains locked with no visible close control.

**Fix:** Preserve the previous overflow value and close the menu when the desktop breakpoint matches.

```tsx
useEffect(() => {
  const desktopQuery = window.matchMedia("(min-width: 768px)");
  const handleBreakpointChange = () => {
    if (desktopQuery.matches) {
      setOpen(false);
    }
  };

  handleBreakpointChange();
  desktopQuery.addEventListener("change", handleBreakpointChange);
  return () =>
    desktopQuery.removeEventListener("change", handleBreakpointChange);
}, []);

useEffect(() => {
  if (!open) {
    return;
  }

  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";

  return () => {
    document.body.style.overflow = previousOverflow;
  };
}, [open]);
```

#### WR-03: WARNING - Modal Navigation Does Not Make Background Content Inert

**File:** `src/components/public/MobileNav.tsx:111`

**Issue:** The mobile panel declares `role="dialog"` and `aria-modal="true"`, but the rest of the page remains active in the DOM. The local Tab trap handles keyboard cycling inside the panel, but assistive technology virtual navigation and programmatic focus can still reach the underlying `main` and `footer` content.

**Fix:** While the dialog is open, render it through a portal and inert the app shell, or at minimum inert/restore the known outside landmarks.

```tsx
useEffect(() => {
  if (!open) {
    return;
  }

  const outside = [
    document.getElementById("main-content"),
    document.querySelector("footer"),
  ].filter((element): element is HTMLElement => element instanceof HTMLElement);

  outside.forEach((element) => {
    element.inert = true;
    element.setAttribute("aria-hidden", "true");
  });

  return () => {
    outside.forEach((element) => {
      element.inert = false;
      element.removeAttribute("aria-hidden");
    });
  };
}, [open]);
```

#### WR-04: WARNING - Chinese-Language Text Is Announced Under an English Document Language

**File:** `src/app/layout.tsx:16`

**Issue:** The root document is declared as `lang="en"`, but core user-visible copy includes Chinese brand text, Chinese route headings, and Chinese paragraphs. Screen readers and translation tooling will treat those runs as English unless they are locally marked, which is an accessibility regression for the mixed-language public shell.

**Fix:** Keep the document default if English is the primary language, but mark Chinese runs with `lang="zh-Hans"` in the public components and placeholder pages.

```tsx
<span lang="zh-Hans">{siteConfig.brand.zh}</span>
<p lang="zh-Hans">{siteConfig.hero.descriptionZh}</p>
<h1 lang="zh-Hans">笔记尚未发布</h1>
```

#### WR-05: WARNING - WebGL Ban Test Misses Subpath Imports

**File:** `src/tests/e2e/visual-effects.spec.ts:62`

**Issue:** The banned-package regex only matches exact package specifiers such as `"three"`. A source import like `import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"` would not match the regex. If the package is available through a hoisted transitive dependency, this test can pass while forbidden WebGL code ships.

**Fix:** Match exact packages and their subpaths, then add a small fixture/assertion for a subpath string.

```ts
const importPattern = new RegExp(
  `(?:from\\s+["']|import\\s*\\(\\s*["']|require\\s*\\(\\s*["'])(${bannedWebGlPackages
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})(?:/[^"']*)?["']`,
);
```

---

_Reviewed: 2026-07-01T06:02:04Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
