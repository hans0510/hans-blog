import { SkeletonProbeClient } from "@/components/skeleton/SkeletonProbeClient";

export default function SkeletonPage() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-[1120px] flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <p className="font-mono text-[14px] leading-[1.4] text-lab-accent">
        isolated local runtime proof
      </p>
      <h1 className="mt-4 text-[40px] font-semibold leading-[1.1] text-lab-text">
        Skeleton Probe
      </h1>
      <p className="mt-6 max-w-[68ch] text-[16px] leading-[1.5] text-lab-text-muted">
        This unlisted probe proves browser UI to API to local runtime
        read/write wiring without pulling later product scope into this slice.
      </p>
      <SkeletonProbeClient />
    </main>
  );
}
