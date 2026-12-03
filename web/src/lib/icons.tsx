import {
  ALargeSmall,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Eraser,
  Eye,
  EyeOff,
  Hand,
  Keyboard,
  MessageCircle,
  MoveHorizontal,
  Pin,
  Play,
  Pointer,
  Settings,
  ThumbsUp,
  Trash2,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { Gesture, Guide } from "../shared/types.ts";

/** One icon per guide. A new guide without an entry falls back to its app's icon, then a book. */
const BY_GUIDE: Record<string, LucideIcon> = {
  "wa-delete-chat": Trash2,
  "wa-clear-cache": Eraser,
  "bigger-text": ALargeSmall,
  "wa-video-call": Video,
  "wa-pin-chat": Pin,
  "fb-not-interested": EyeOff,
};

const BY_APP: Record<Guide["app"], LucideIcon> = {
  whatsapp: MessageCircle,
  facebook: ThumbsUp,
  youtube: Play,
  settings: Settings,
};

export function guideIcon(guide: Guide): LucideIcon {
  return BY_GUIDE[guide.id] ?? BY_APP[guide.app] ?? BookOpen;
}

/** Colour family of the guide's app, used for its icon chip (see .tone-* in styles.css). */
export function guideTone(guide: Guide): string {
  return `tone-${guide.app}`;
}

export const GESTURE_ICON: Record<Gesture, LucideIcon> = {
  tap: Pointer,
  long_press: Hand,
  swipe_up: ArrowUp,
  swipe_down: ArrowDown,
  swipe_left: ArrowLeft,
  drag: MoveHorizontal,
  type: Keyboard,
  look: Eye,
};
