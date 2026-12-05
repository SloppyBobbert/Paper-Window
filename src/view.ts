export type ViewImage = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
};

export type BoardCard = {
  image: ViewImage;
  pin?: string;
  linkLabel?: string;
  caption?: string;
};

export type GuestView =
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
      subtitle?: string;
      notice?: string;
      cards: BoardCard[];
    }
  | {
      kind: "article" | "preview";
      source: string;
      title: string;
      byline?: string;
      summary?: string;
      paragraphs: string[];
    }
  | {
      kind: "unavailable";
      reason?: "signin" | "unavailable";
      source?: string;
      message: string;
    };
