export type ViewImage = { src: string; alt: string };

type Page = { title: string; source: string };

export type GuestView =
  | (Page & { kind: "article" | "preview"; byline?: string; paragraphs: string[] })
  | (Page & { kind: "board"; cards: { image: ViewImage; pin?: string }[] })
  | (Page & { kind: "pin"; image?: ViewImage; caption?: string; publisher?: string })
  | { kind: "unavailable"; source?: string; message: string };
