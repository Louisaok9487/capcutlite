
export interface Clip {
  id: string;
  type: 'video' | 'image' | 'generated' | 'blank';
  src: string;
  name: string;
  duration: number; // Total duration of the source in seconds
  trimStart: number; // Start time in source
  trimEnd: number; // End time in source
  volume: number;
  scaleMode?: 'fit' | 'fill'; // New property for aspect ratio handling
}

export type AnimationType = 'none' | 'fade' | 'typewriter' | 'slide_up' | 'scale_up';

export interface TextTrack {
  id: string;
  content: string;
  startTime: number;
  duration: number;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  animation: AnimationType;
}

export interface AudioTrack {
  id: string;
  src: string;
  name: string;
  volume: number;
  startTime: number;      // When it starts on the timeline
  totalDuration: number;  // Length of the source file
  trimStart: number;      // Start offset in source
  trimEnd: number;        // End offset in source
}

export interface EditorState {
  clips: Clip[];
  texts: TextTrack[];
  audioTrack: AudioTrack | null;
  currentTime: number;
  isPlaying: boolean;
  selectedId: string | null;
  selectedType: 'clip' | 'text' | 'audio' | null;
  canvasRef: HTMLCanvasElement | null;
  isExporting: boolean;
}

export enum AspectRatio {
  LANDSCAPE = '16:9',
  PORTRAIT = '9:16',
}

export const RESOLUTIONS = {
  [AspectRatio.LANDSCAPE]: { width: 1920, height: 1080 },
  [AspectRatio.PORTRAIT]: { width: 1080, height: 1920 },
};
