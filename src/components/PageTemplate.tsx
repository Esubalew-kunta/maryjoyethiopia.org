import type { Metadata } from "next";
import Blocks from "@/components/Blocks";
import { getPage } from "@/lib/site";

// Title only: no description or social-share tags while the site is kept out
// of search engines (see robots in app/layout.tsx).
export function buildMetadata(slug: string): Metadata {
  return { title: getPage(slug).title };
}

export default function PageTemplate({ slug }: { slug: string }) {
  const page = getPage(slug);
  return <Blocks blocks={page.sections} />;
}
