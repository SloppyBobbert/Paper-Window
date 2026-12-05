export type ViewImage = { src: string; alt: string };

type Page = { title: string; source: string };
export type ViewBlock = { tag: "p" | "h2" | "h3" | "pre"; text: string };
type Reading = { paragraphs: string[] } | { blocks: ViewBlock[]; summary: string };

export type GuestView =
  | (Page & { kind: "article" | "preview"; byline?: string } & Reading)
  | (Page & { kind: "search" | "headlines"; results: { title: string; snippet?: string; href?: string }[] })
  | (Page & { kind: "board"; cards: { image: ViewImage; pin?: string }[] })
  | (Page & { kind: "pin"; image?: ViewImage; caption?: string; publisher?: string })
  | { kind: "unavailable"; source?: string; message: string };
