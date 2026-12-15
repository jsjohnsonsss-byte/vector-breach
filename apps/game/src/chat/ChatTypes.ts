export type ChannelId = 'global' | 'daily' | 'clan' | 'dm';

export interface ChatMessage {
  id: number;
  channel: ChannelId;
  authorId: string;
  authorName: string;
  text: string;
  at: number;
  self: boolean;
  system: boolean;
}

export interface ChatChannel {
  id: ChannelId;
  name: string;
  hint: string;
  locked: boolean;
  unread: number;
}
