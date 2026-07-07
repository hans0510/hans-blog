import { ArticlePreviewShell } from "@/components/public/ArticlePreviewShell";
import { ContentRouteStrip } from "@/components/public/ContentRouteStrip";
import { FeaturedNotesModule } from "@/components/public/content/FeaturedNotesModule";
import { HeroIdentity } from "@/components/public/HeroIdentity";
import { LabBackground } from "@/components/visual/LabBackground";
import { getHomepagePublicContent } from "@/lib/public/content-queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  const homepageContent = await getHomepagePublicContent();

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
          <FeaturedNotesModule content={homepageContent} />
        </div>
      </section>

      <ArticlePreviewShell />
    </>
  );
}
