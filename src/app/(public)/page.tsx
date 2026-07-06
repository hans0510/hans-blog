import { Archive, BookOpenText, Layers } from "lucide-react";
import { ArticlePreviewShell } from "@/components/public/ArticlePreviewShell";
import { ContentRouteStrip } from "@/components/public/ContentRouteStrip";
import { FeaturedNoteCard } from "@/components/public/FeaturedNoteCard";
import { HeroIdentity } from "@/components/public/HeroIdentity";
import { LabBackground } from "@/components/visual/LabBackground";

const editorialModules = [
  {
    title: "笔记",
    label: "内容模块",
    description: "发布能力接入后，这里会聚合技术写作、实现记录和踩坑复盘。",
    state: "内容系统待接入",
    icon: BookOpenText,
  },
  {
    title: "系列",
    label: "内容模块",
    description: "同一主题下的技术线程会按顺序整理成专题，方便连续阅读。",
    state: "系列模型待接入",
    icon: Layers,
  },
  {
    title: "归档",
    label: "内容模块",
    description: "后端提供真实发布记录后，这里会按时间展示技术笔记历史。",
    state: "归档数据待接入",
    icon: Archive,
  },
];

export default function Home() {
  return (
    <>
      <LabBackground enableCanvas>
        <HeroIdentity />
      </LabBackground>
      <ContentRouteStrip />

      <section
        className="px-4 py-16 sm:px-6 lg:px-8"
        aria-label="内容模块"
      >
        <div className="mx-auto w-full max-w-[1120px]">
          <div className="max-w-[720px]">
            <p className="font-mono text-[14px] font-normal leading-[1.4] text-lab-accent">
              内容模块
            </p>
            <h2 className="mt-3 text-[24px] font-semibold leading-[1.2] text-lab-text">
              内容区域
            </h2>
            <p
              className="mt-3 text-[16px] font-normal leading-[1.5] text-lab-text-muted"
              lang="zh-Hans"
            >
              首页先呈现内容系统的真实入口和栏目语气，不伪造已经发布的文章。
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {editorialModules.map((module) => (
              <FeaturedNoteCard key={module.title} {...module} />
            ))}
          </div>
        </div>
      </section>

      <ArticlePreviewShell />
    </>
  );
}
