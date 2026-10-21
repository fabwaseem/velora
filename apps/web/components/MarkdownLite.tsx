/**
 * Tiny renderer for the CMS "markdown-lite" body format: blank-line
 * separated paragraphs, "## " headings, "- " list items, and Q:/A: pairs
 * rendered as an FAQ definition list. Server-safe (no hooks).
 */
export function MarkdownLite({ body }: { body: string }) {
  const blocks = body.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="grid gap-5">
      {blocks.map((block, i) => {
        if (block.startsWith("## ")) {
          return (
            <h2
              key={i}
              className="font-display pt-2 text-2xl font-medium tracking-tight"
            >
              {block.slice(3).trim()}
            </h2>
          );
        }
        if (block.startsWith("Q: ")) {
          const lines = block.split("\n");
          const q = (lines[0] ?? "").slice(3).trim();
          const a = lines
            .filter((l) => l.startsWith("A: "))
            .map((l) => l.slice(3).trim())
            .join(" ");
          return (
            <div key={i}>
              <h3 className="font-medium">{q}</h3>
              {a ? (
                <p className="mt-1 leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {a}
                </p>
              ) : null}
            </div>
          );
        }
        const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
        if (lines.length > 0 && lines.every((l) => l.startsWith("- "))) {
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-5 leading-relaxed text-zinc-600 dark:text-zinc-400">
              {lines.map((l, j) => (
                <li key={j}>{l.slice(2)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="leading-relaxed text-zinc-600 dark:text-zinc-400">
            {block}
          </p>
        );
      })}
    </div>
  );
}
