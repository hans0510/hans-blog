import Image from "next/image";

type PostVisualBlockProps = {
  coverImage: string | null;
  title: string;
};

export function PostVisualBlock({ coverImage, title }: PostVisualBlockProps) {
  return (
    <div
      data-testid="post-visual-block"
      className="relative min-h-[120px] w-full overflow-hidden rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base"
    >
      {coverImage ? (
        <>
          <Image
            src={coverImage}
            alt={title}
            fill
            sizes="(min-width: 1024px) 220px, 100vw"
            className="object-cover"
            data-testid="post-visual-cover"
            unoptimized
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-t from-lab-base/82 via-lab-base/22 to-transparent"
          />
        </>
      ) : (
        <div
          data-testid="post-visual-fallback"
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden"
        >
          <span className="absolute inset-0 bg-[linear-gradient(90deg,rgba(168,179,194,0.08)_1px,transparent_1px),linear-gradient(0deg,rgba(168,179,194,0.08)_1px,transparent_1px)] [background-size:24px_24px]" />
          <span className="absolute left-6 right-6 top-1/2 h-px bg-lab-accent/42" />
          <span className="absolute left-8 top-8 size-2 rounded-full bg-lab-accent shadow-[0_0_22px_rgba(46,242,181,0.52)]" />
          <span className="absolute bottom-7 right-10 size-2 rounded-full border border-lab-accent/80" />
          <span className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-lab-surface/88 to-transparent" />
        </div>
      )}
      <span className="absolute bottom-3 left-3 rounded-lab border border-[var(--lab-border-active)] bg-lab-base/72 px-2 py-1 font-mono text-[14px] leading-[1.4] text-lab-accent">
        TECH NOTE
      </span>
    </div>
  );
}
