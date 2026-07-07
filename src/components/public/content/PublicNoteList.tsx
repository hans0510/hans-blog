import { PublicNoteCard } from "@/components/public/content/PublicNoteCard";
import type { PublicPostSummary } from "@/lib/public/content-queries";

type PublicNoteListProps = {
  posts: PublicPostSummary[];
};

export function PublicNoteList({ posts }: PublicNoteListProps) {
  return (
    <section className="overflow-hidden rounded-lab border border-[var(--lab-border-hairline)] bg-lab-surface/78 shadow-[inset_0_1px_0_rgba(232,240,248,0.04)]">
      <ul data-testid="public-note-list">
        {posts.map((post) => (
          <PublicNoteCard key={post.id} post={post} />
        ))}
      </ul>
    </section>
  );
}
