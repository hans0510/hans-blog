<!-- GSD:project-start source:PROJECT.md -->

## Project

**Personal Tech Lab Blog**

A programmer-focused personal blog for publishing and organizing technical notes. The public experience should feel like a "technical lab": a strong personal technical identity on the homepage, immersive visual effects, and interactive ambience that makes the site memorable.

The product is not just a static blog. v1 includes a single-admin writing backend with a Markdown editor and live preview, so articles can be drafted, edited, published, searched, grouped into series, and archived from the app itself.

**Core Value:** Publish technical notes through a visually distinctive developer blog that feels memorable on entry and remains useful for reading, searching, and revisiting technical content.

### Constraints

- **Audience**: The primary user is the site owner as writer; public visitors are readers of technical notes - v1 should optimize for this single-author loop.
- **Content format**: Markdown is the default writing format - because technical notes need code blocks, headings, structure, and low-friction editing.
- **Admin access**: One protected administrator account is enough - because multi-user roles are out of scope.
- **Performance**: Visual effects must remain responsive and degrade gracefully - because a blog must stay readable on common desktop and mobile devices.
- **Scope**: v1 includes a real backend/admin workflow - because the user selected browser-based article management instead of repository-only Markdown files.

<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->

## Technology Stack

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Next.js | 16.2.9 | Full-stack React framework | One app can host public pages, admin routes, server actions/API routes, metadata, image handling, and cache revalidation. Good fit because v1 needs a real backend but should still feel like a fast content site. |
| React | 19.2.7 | UI runtime | Required by current Next.js. Server/client component split is useful for keeping article pages mostly server-rendered while isolating animations and editor widgets as client components. |
| TypeScript | 6.0.3 | Type safety | Reduces schema, route, and CMS form mistakes as the project grows from blog UI into admin publishing workflows. |
| Tailwind CSS | 4.3.2 | Styling system | Fast iteration on a distinctive dark technical-lab visual system, with CSS variables for glow, grid, and prose tokens. |
| PostgreSQL | Current managed provider | Primary data store | Relational modeling fits posts, tags, categories, series, related posts, auth accounts, and publishing states without needing a separate CMS. |
| Prisma ORM | 7.8.0 | Database schema and typed queries | Strong migration story, typed models, and well-known Next.js integration. Helps keep the custom CMS maintainable. |
| Auth.js / NextAuth | next-auth 4.24.14, @auth/prisma-adapter 2.11.2 | Single-admin authentication | Mature auth flow for Next.js. Use credentials or provider login with an allowlist so v1 remains single-admin. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @uiw/react-md-editor | 4.1.1 | Markdown editor with preview | Use in the admin editor for the confirmed Markdown + live preview requirement. Keep it admin-only. |
| react-markdown | 10.1.0 | Public article Markdown renderer | Use for public article rendering, combined with remark/rehype plugins and custom components. |
| remark-gfm | 4.0.1 | GitHub-flavored Markdown | Use for tables, strikethrough, task lists, and common technical-note syntax. |
| rehype-slug | 6.0.0 | Heading ids | Use for table of contents and deep links. |
| rehype-sanitize | 6.0.0 | HTML sanitization | Use if any raw HTML is allowed or markdown plugins introduce HTML. Prefer disallowing raw HTML in v1. |
| shiki | 4.3.0 | Code highlighting | Use for high-quality, themeable code blocks. Render on the server or at build/request time; do not highlight large posts on the client. |
| reading-time | 1.5.0 | Reading time metadata | Compute and store/display article reading time. |
| fuse.js | 7.4.2 | Client-side fuzzy search | Good enough for a personal blog v1 if the article index is small. Upgrade to server search only when content volume requires it. |
| motion | 12.42.0 | UI animations | Use for transitions, hover states, page motion, and micro-interactions where CSS is not enough. |
| three | 0.185.0 | WebGL visual effects | Use only for the immersive hero/background layer if the effect needs real 3D. |
| @react-three/fiber | 9.6.1 | React renderer for Three.js | Use for a React-owned WebGL background scene. Keep it isolated and dynamically loaded. |
| @react-three/drei | 10.7.7 | Three.js helpers | Use sparingly for camera, shader, controls, and helper primitives. |
| lucide-react | 1.22.0 | Icons | Use for admin controls, navigation, article metadata, and command/search UI. |
| zod | 4.4.3 | Runtime validation | Validate admin forms, slugs, auth input, and server actions. |
| @tanstack/react-query | 5.101.2 | Admin data mutations | Optional. Use if admin screens need optimistic updates or complex client-side data state; otherwise prefer server actions and redirects. |
| sharp | 0.35.2 | Image processing | Use where Next.js image optimization or custom cover processing requires it in the deployment environment. |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| ESLint | 10.6.0 | Static checks | Use with Next.js/TypeScript rules. |
| Vitest | 4.1.9 | Unit/component tests | Good fit for utilities, Markdown transforms, slug generation, and server logic. |
| Playwright | 1.61.1 | Browser verification | Required for visual/interaction checks: hero effects, admin editor, article reading, search, and responsive layouts. |
| tsx | 4.22.4 | TypeScript scripts | Useful for seed scripts and content/index maintenance tasks. |

## Installation

# Core

# Auth, CMS, and content

# Visual and UI

# Optional hosted Postgres adapter if using Neon

# Dev dependencies

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Next.js full-stack app | Astro + separate API/CMS | Use Astro if the project becomes content-first with no custom admin backend. The confirmed backend makes Next.js simpler. |
| Custom Prisma-backed CMS | Strapi / Payload / Sanity | Use a headless CMS if editorial features, media workflows, or multi-author permissions become important. For a personal blog, custom is leaner. |
| PostgreSQL | SQLite | Use SQLite only for local/offline experiments. Managed Postgres is better for deployed auth and content workflows. |
| Auth.js single-admin login | Custom session cookies | Custom auth is acceptable only if extremely small and audited. Auth.js avoids many footguns. |
| react-markdown + Shiki | MDX | Use MDX later if articles need embedded React demos. v1 explicitly chose Markdown editor over MDX. |
| Fuse.js client search | Postgres full-text / Meilisearch / Typesense | Upgrade when the article index grows large or search quality becomes a feature. |
| CSS/Motion/Three layered effects | Always-on heavy WebGL | Use WebGL only for the hero/background layer and degrade for reduced-motion/mobile. |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| A static-only blog generator as the only architecture | It conflicts with the confirmed browser-based admin publishing workflow. | Next.js full-stack app with database-backed posts. |
| Client-only Markdown rendering for public article pages | Slower first render, worse SEO, and harder to generate TOC/metadata reliably. | Server-render Markdown and hydrate only interactive widgets. |
| Raw unsanitized HTML inside Markdown | XSS risk in the public site, even with single-admin publishing. | Disallow raw HTML or sanitize with rehype-sanitize. |
| Animation libraries everywhere | Creates performance and accessibility issues. | Use CSS for simple glow/grid effects, Motion for UI transitions, Three.js only where needed. |
| Multi-author CMS architecture in v1 | Adds roles, permissions, moderation, audit logs, and editorial complexity without matching the personal-blog goal. | Single-admin model with an allowlist. |

## Stack Patterns by Variant

- Use Next.js App Router, Prisma, Auth.js, and Neon/Supabase/Postgres.
- Because this keeps frontend, backend, auth, and cache invalidation in one repo.
- Keep the same Next.js/Prisma/Postgres architecture.
- Add a persistent Node runtime, environment-managed secrets, and a Postgres backup strategy.
- Use CSS, Canvas, and Motion first.
- Because this avoids the runtime cost of WebGL.
- Use Three.js with @react-three/fiber, dynamically imported and disabled for reduced-motion.
- Because it keeps the public content shell fast and isolates the expensive visual layer.

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| Next.js 16.2.9 | React 19.2.7 | Use App Router conventions and keep client components explicit. |
| Tailwind CSS 4.3.2 | @tailwindcss/postcss 4.3.2, PostCSS 8.5.16 | Use the Tailwind v4 setup style; avoid old v3 config assumptions unless needed. |
| Prisma 7.8.0 | @prisma/client 7.8.0 | Keep CLI and client versions aligned. |
| @react-three/fiber 9.6.1 | three 0.185.0, React 19.x | Keep WebGL components client-only and test in real browsers. |
| Auth.js adapter 2.11.2 | Prisma 7.8.0 | Confirm adapter schema before migration. |

## Sources

- https://nextjs.org/docs - App Router, rendering, metadata, routing, caching, and deployment guidance.
- https://nextjs.org/docs/app/guides/authentication - Authentication and authorization patterns in the App Router.
- https://tailwindcss.com/docs/installation/framework-guides/nextjs - Tailwind CSS setup with Next.js.
- https://www.prisma.io/docs/orm - Prisma ORM, schema, migrations, and database integration.
- https://authjs.dev/getting-started/adapters/prisma - Auth.js Prisma adapter.
- https://uiwjs.github.io/react-md-editor/ - React Markdown editor package documentation.
- https://github.com/remarkjs/react-markdown - React Markdown rendering.
- https://shiki.style/ - Shiki code highlighting.
- https://www.fusejs.io/ - Fuse.js search.
- https://motion.dev/docs/react - Motion for React.
- https://threejs.org/docs/ - Three.js.
- https://r3f.docs.pmnd.rs/ - React Three Fiber.
- npm registry checked with `npm view <package> version` on 2026-06-30 for package versions.

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:

- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
