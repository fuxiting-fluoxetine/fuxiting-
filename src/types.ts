export type CharacterCategory = 'BG' | 'BL' | 'Any-gender';

export interface Character {
  id: string;
  name: string;
  emoji?: string;
  topic?: string; // legacy topic
  tags?: string[]; // e.g. ["#GấuBông", "#YêuThích"]
  categories?: CharacterCategory[]; // e.g. ["BG", "BL", "Any-gender"]
  shortDesc?: string; // brief introduction
  desc: string; // fallback or legacy field
  fullContent?: string; // scrollable rich text/stories
  imageUrl?: string; // image source link or base64 data URL
  linkUrl?: string; // shop link or fan club link
  creatorUrl?: string; // facebook or other creator link
  customLink?: string; // owner-created shareable character link or slug
  privacy: 'public' | 'private';
  password?: string;
  createdAt: string;
  isTrending?: boolean;
  isRecommended?: boolean;
  isNew?: boolean;
  recommendations?: number;
  nominations?: number;
}
