export const siteConfig = {
  owner: {
    name: "Hans",
    displayName: "Hans",
  },
  brand: {
    en: "Hans 的技术实验室",
    zh: "程序员的个人技术实验室",
    short: "HTL",
  },
  email: "zhdydkdh@163.com",
  hero: {
    eyebrow: "Hans 的技术实验室",
    title: "Hans 的技术实验室",
    description: "这里记录技术笔记、系统草图和软件构建实验。",
    descriptionZh: "偏向工程实践、架构拆解和日常构建记录。",
    primaryCta: "查看笔记",
    secondaryCta: "打开实验室索引",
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
