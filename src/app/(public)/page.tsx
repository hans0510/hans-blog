import { Archive, BookOpenText, Layers } from "lucide-react";
import { ArticlePreviewShell } from "@/components/public/ArticlePreviewShell";
import { ContentRouteStrip } from "@/components/public/ContentRouteStrip";
import { FeaturedNoteCard } from "@/components/public/FeaturedNoteCard";
import { HeroIdentity } from "@/components/public/HeroIdentity";
import { LabBackground } from "@/components/visual/LabBackground";

const editorialModules = [
  {
    title: "Notes",
    label: "content module",
    description:
      "Technical writeups and implementation logs will collect focused notes from the lab workflow once publishing is connected.",
    state: "content system pending",
    icon: BookOpenText,
  },
  {
    title: "Series",
    label: "content module",
    description:
      "Ordered deep dives will group related technical threads without inventing entries before the article model exists.",
    state: "series model pending",
    icon: Layers,
  },
  {
    title: "Archive",
    label: "content module",
    description:
      "Chronological history will expose published notes by time after the backend supplies real publication records.",
    state: "archive data pending",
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
        aria-label="Editorial content modules"
      >
        <div className="mx-auto w-full max-w-[1120px]">
          <div className="max-w-[720px]">
            <p className="font-mono text-[14px] font-normal leading-[1.4] text-lab-accent">
              editorial modules
            </p>
            <h2 className="mt-3 text-[24px] font-semibold leading-[1.2] text-lab-text">
              Content Areas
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
