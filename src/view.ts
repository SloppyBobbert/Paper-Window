export type ViewImage = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
};

export type BoardCard = { linkLabel?: string; caption?: string } & (
  | { image: ViewImage; pin?: string }
  | { image?: undefined; pin: string }
);

export type WebsiteElement = {
  tag: string;
  box?: { left: number; top: number; width: number; height: number };
  style: Record<string, string>;
  children: (WebsiteElement | string)[];
  href?: string;
  image?: ViewImage | number;
};

export type Website = {
  root: WebsiteElement;
  width: number;
  height: number;
  background: string;
};

export type GuestView = { website?: Website } & (
  | {
      kind: "pin";
      source: string;
      title: string;
      kindLabel?: string;
      image?: ViewImage;
      caption?: string;
      publisher?: string;
      publisherLabel?: string;
    }
  | {
      kind: "board";
      source: string;
      title: string;
      kindLabel?: string;
      layout?: "uniform" | "masonry";
      subtitle?: string;
      notice?: string;
      cards: BoardCard[];
    }
  | {
      kind: "article" | "preview";
      source: string;
      title: string;
      kindLabel?: string;
      byline?: string;
      summary?: string;
      paragraphs: string[];
    }
  | {
      kind: "unavailable";
      reason?: "signin" | "unavailable";
      source?: string;
      message: string;
    }
);
