export type CharacterCategory = 'BG' | 'BL' | 'GL' | 'Any-gender';

export interface CharacterExtraLink {
  label?: string;
  url: string;
}

export interface PasswordStep {
  instruction: string;
  link?: string;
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
  passwordQuestion?: string; // hint/question shown to viewer when unlocking private character
  passwordSteps?: PasswordStep[]; // structured step-by-step unlock cards with optional Shopee/external links
  password?: string;
  createdAt: string;
  isTrending?: boolean;
  isRecommended?: boolean;
  isNew?: boolean;
  recommendations?: number;
  nominations?: number;
  commentsCount?: number;
  viewsCount?: number;
  soundUrl?: string; // YouTube URL, direct audio URL, or compressed base64 audio data URL
  soundType?: 'youtube' | 'audio';
  soundName?: string;
}

export interface CharacterComment {
  id: string;
  characterId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  isOwnerAuthor?: boolean;
  content: string;
  parentId?: string;
  replyToCommentId?: string;
  replyToAuthorId?: string;
  replyToAuthorName?: string;
  likes: number;
  likedBy: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface AppNotification {
  id: string;
  source: 'global' | 'user' | 'owner';
  type:
    | 'new_character'
    | 'character_link_update'
    | 'character_visit'
    | 'character_nomination'
    | 'comment_like'
    | 'comment_reply'
    | 'post_visit'
    | 'post_like'
    | 'post_comment';
  actorId: string;
  actorName: string;
  actorAvatar?: string;
  isOwnerActor?: boolean;
  message: string;
  characterId: string;
  characterName: string;
  commentId?: string;
  replyContent?: string;
  read: boolean;
  createdAt: string;
}

export interface OwnerPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  content: string;
  wordCount: number;
  imageUrl?: string;
  likes?: number;
  likedBy?: string[];
  commentsCount?: number;
  viewsCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface OwnerPostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  isOwnerAuthor?: boolean;
  content: string;
  createdAt: string;
}
