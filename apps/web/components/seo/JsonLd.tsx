/**
 * Server-rendered JSON-LD block. No client JS — the script tag is part of
 * the page HTML. `<` is escaped so embedded copy can never break out of
 * the script element.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

export default JsonLd;
