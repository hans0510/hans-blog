export const siteConfig = {
  owner: {
    name: "Hans",
    displayName: "Hans",
  },
  brand: {
    en: "Hans' Tech Lab",
    zh: "Hans 的技术实验室",
    short: "HTL",
  },
  email: "zhdydkdh@163.com",
  hero: {
    eyebrow: "Hans 的技术实验室",
    title: "Hans' Tech Lab",
    description:
      "A digital lab for code notes, system sketches, and experiments in building software.",
    descriptionZh: "这里记录技术笔记、系统草图和软件构建实验。",
    primaryCta: "Explore Notes",
    secondaryCta: "Open Lab Index",
  },
  navigation: {
    notes: "Notes",
    series: "Series",
    archive: "Archive",
    search: "Search",
  },
  footer: {
    tagline:
      "Code notes, systems sketches, and experiments in building software.",
  },
} as const;

export type SiteConfig = typeof siteConfig;
