
import { AudioTrack, Clip } from "./types";

export const formatTime = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
};

export const generateId = (): string => {
  return Math.random().toString(36).substring(2, 9);
};

export const getClipDuration = (clip: Clip): number => {
  return clip.trimEnd - clip.trimStart;
};

export const getTotalDuration = (clips: Clip[], audioTrack?: AudioTrack | null): number => {
  const clipsDuration = clips.reduce((acc, clip) => acc + getClipDuration(clip), 0);
  
  let audioEnd = 0;
  if (audioTrack) {
    audioEnd = audioTrack.startTime + (audioTrack.trimEnd - audioTrack.trimStart);
  }

  // Return the greater of the two, ensuring timeline accommodates both
  return Math.max(clipsDuration, audioEnd);
};
