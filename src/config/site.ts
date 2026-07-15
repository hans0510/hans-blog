export const siteConfig = {
  owner: {
    name: "Hans",
    displayName: "Hans",
  },
  brand: {
    en: "Hans‘s Blog",
    zh: "程序员的个人技术博客",
    short: "HB",
  },
  email: "zhdydkdh@163.com",
  hero: {
    eyebrow: "Hans‘s Blog",
    title: "Hans‘s Blog",
    description: "这里记录技术笔记、系统草图和软件构建实验。",
    descriptionZh: "偏向工程实践、架构拆解和日常构建记录。",
    primaryCta: "查看笔记",
    secondaryCta: "打开博客索引",
  },
  navigation: {
    notes: "笔记",
    series: "系列",
    archive: "归档",
    search: "搜索",
  },
  footer: {
    tagline: "技术笔记、系统草图和软件构建实验。",
  },
} as const;

export type SiteConfig = typeof siteConfig;
