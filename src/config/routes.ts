import { siteConfig } from "./site";

export const contentRoutes = [
  {
    key: "notes",
    href: "/notes",
    label: siteConfig.navigation.notes,
    description: "Technical writeups and implementation logs.",
    icon: "BookOpenText",
  },
  {
    key: "series",
    href: "/series",
    label: siteConfig.navigation.series,
    description: "Ordered deep dives across related topics.",
    icon: "Layers",
  },
  {
    key: "archive",
    href: "/archive",
    label: siteConfig.navigation.archive,
    description: "Chronological history of published notes.",
    icon: "Archive",
  },
  {
    key: "search",
    href: "/search",
    label: siteConfig.navigation.search,
    description: "Find notes by title, topic, or keyword.",
    icon: "Search",
  },
] as const;

export type ContentRoute = (typeof contentRoutes)[number];
