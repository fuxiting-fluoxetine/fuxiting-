export type CharacterCategory = 'BG' | 'BL' | 'GL' | 'Any-gender';

export interface CharacterExtraLink {
  label?: string;
  url: string;
}

export interface Character {
  id: string;
  name: string;
  emoji?: string;
  topic?: string; // legacy topic
  tags?: string[]; // e.g. ["#GấuBông", "#YêuThích"]
  categories?: CharacterCategory[]; // e.g. ["BG", "BL", "GL", "Any-gender"]
  shortDesc?: string; // brief introduction
  desc: string; // fallback or legacy field
  fullContent?: string; // scrollable rich text/stories
  imageUrl?: string; // image source link or base64 data URL
  linkUrl?: string; // shop link or fan club link
  creatorUrl?: string; // facebook or other creator link
  extraLinks?: CharacterExtraLink[]; // additional links (e.g. minimum 4 slots for Any-gender)
  customLink?: string; // owner-created shareable character link or slug
  privacy: 'public' | 'private';
  password?: string;
  createdAt: string;
  isTrending?: boolean;
  isRecommended?: boolean;
  isNew?: boolean;
  recommendations?: number;
  nominations?: number;
  commentsCount?: number;
}

export interface CharacterComment {
  id: string;
  characterId: string;
  authorId: string;
  authorName: string;
  isOwnerAuthor?: boolean;
  content: string;
  likes: number;
  likedBy: string[];
  createdAt: string;
  updatedAt?: string;
}
