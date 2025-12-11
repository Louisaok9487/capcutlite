
import React from 'react';
import { Clip, AudioTrack, TextTrack } from '../types';
import { getClipDuration, formatTime } from '../utils';
import { Film, Music, X, Type, Image as ImageIcon, GripVertical } from 'lucide-react';

interface TimelineProps {
  clips: Clip[];
  texts: TextTrack[];
  audioTrack: AudioTrack | null;
  selectedId: string | null;
  selectedType: 'clip' | 'text' | 'audio' | null;
  onSelect: (id: string, type: 'clip' | 'text' | 'audio') => void;
  onRemoveClip: (id: string) => void;
  onRemoveText: (id: string) => void;
  onRemoveAudio: () => void;
  currentTime: number;
  onSeek: (time: number) => void;
  totalDuration: number;
  onInputStart: (
      clientX: number, 
      type: 'resize-clip' | 'move-text' | 'resize-text' | 'move-audio' | 'resize-audio' | 'resize-audio-start', 
      id: string, 
      initialValue: number, 
      initialDuration?: number,
      initialTrimStart?: number,
      initialTrimEnd?: number
  ) => void;
}

const Timeline: React.FC<TimelineProps> = ({
  clips,
  texts,
  audioTrack,
  selectedId,
  selectedType,
  onSelect,
  onRemoveClip,
  onRemoveText,
  onRemoveAudio,
  currentTime,
  onSeek,
  totalDuration,
  onInputStart
}) => {
  
  const PX_PER_SEC = 20;

  const handleTimelineInteraction = (e: React.MouseEvent | React.TouchEvent) => {
    // We only want to seek if clicking the ruler or empty space, not dragging items
    // But since items stopPropagation, this usually works for background clicks.
    
    // We need to calculate x relative to the start of the scrollable area
    const currentTarget = e.currentTarget as HTMLElement;
    const rect = currentTarget.getBoundingClientRect();
    let clientX = 0;
    
    if ('touches' in e) {
        clientX = e.touches[0].clientX;
    } else {
        clientX = (e as React.MouseEvent).clientX;
    }

    const x = clientX - rect.left;
    const time = Math.max(0, Math.min(totalDuration, x / PX_PER_SEC));
    onSeek(time);
  };

  const getClipIcon = (type: Clip['type']) => {
    switch (type) {
        case 'blank': return <Type className="w-5 h-5 text-zinc-500" />;
        case 'image': return <ImageIcon className="w-5 h-5 text-blue-400" />;
        default: return <Film className="w-5 h-5 text-purple-400" />;
    }
  }

  // Helper for handles
  const handleStart = (
      e: React.MouseEvent | React.TouchEvent, 
      type: 'resize-clip' | 'move-text' | 'resize-text' | 'move-audio' | 'resize-audio' | 'resize-audio-start',
      id: string,
      val: number,
      dur?: number,
      trimStart?: number,
      trimEnd?: number
  ) => {
      e.stopPropagation();
      let clientX = 0;
      if ('touches' in e) {
          clientX = e.touches[0].clientX;
      } else {
          clientX = (e as React.MouseEvent).clientX;
      }
      onInputStart(clientX, type, id, val, dur, trimStart, trimEnd);
  };

  return (
    <div className="w-full h-full flex flex-col">
      <div 
        className="flex-1 overflow-x-auto overflow-y-hidden relative custom-scrollbar select-none touch-none" 
      >
        <div 
          className="relative min-w-full h-full"
          style={{ width: `${Math.max(totalDuration * PX_PER_SEC + 300, window.innerWidth)}px` }}
          onMouseDown={handleTimelineInteraction}
          onTouchStart={handleTimelineInteraction}
        >
          {/* Time Ruler - Now Inside Scrollable Area */}
          <div className="h-6 border-b border-zinc-800 w-full relative bg-zinc-950/50 backdrop-blur-sm z-10">
             {Array.from({ length: Math.ceil(totalDuration) + 5 }).map((_, i) => (
                <div 
                    key={i} 
                    className="absolute bottom-0 h-2 border-l border-zinc-600 text-[10px] text-zinc-500 pl-1 select-none pointer-events-none"
                    style={{ left: `${i * PX_PER_SEC}px` }}
                >
                    {i % 5 === 0 ? formatTime(i) : ''}
                </div>
             ))}
          </div>

          {/* Playhead Line */}
          <div 
             className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-30 pointer-events-none"
             style={{ left: `${currentTime * PX_PER_SEC}px` }}
          >
             <div className="absolute -top-0 -left-1.5 w-3 h-3 bg-red-500 transform rotate-45"></div>
          </div>

          <div className="p-4 pt-2">
            {/* Track 1: Video/Images */}
            <div className="relative h-20 mb-2">
                {clips.map((clip, index) => {
                const duration = getClipDuration(clip);
                const width = duration * PX_PER_SEC;
                
                let startX = 0;
                for(let i=0; i<index; i++) startX += getClipDuration(clips[i]) * PX_PER_SEC;

                const isSelected = selectedId === clip.id && selectedType === 'clip';

                return (
                    <div
                    key={clip.id}
                    onClick={(e) => { e.stopPropagation(); onSelect(clip.id, 'clip'); }}
                    className={`absolute top-0 h-20 rounded-md border-2 overflow-hidden group transition-all cursor-pointer
                        ${isSelected ? 'border-blue-500 shadow-lg shadow-blue-500/20 z-10' : 'border-zinc-700 bg-zinc-800'}
                    `}
                    style={{ width: `${width}px`, left: `${startX}px` }}
                    >
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
                        {getClipIcon(clip.type)}
                    </div>
                    
                    <div className="absolute top-2 left-2 text-xs truncate w-full pr-6 font-medium z-10 text-zinc-300">
                        {clip.name || 'Untitled Clip'}
                    </div>
                    <div className="absolute bottom-2 left-2 text-[10px] text-zinc-500 font-mono">
                        {duration.toFixed(1)}s
                    </div>

                    {/* Remove Button */}
                    <button 
                        onClick={(e) => { e.stopPropagation(); onRemoveClip(clip.id); }}
                        className={`absolute top-1 right-1 p-1 bg-zinc-900/50 hover:bg-red-500/50 rounded z-20 transition-opacity ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                    >
                        <X size={12} />
                    </button>

                    {/* Resize Handle (Right) */}
                    <div 
                        className="absolute right-0 top-0 bottom-0 w-6 hover:bg-white/20 cursor-ew-resize flex items-center justify-center z-20 group/handle"
                        onMouseDown={(e) => handleStart(e, 'resize-clip', clip.id, duration)}
                        onTouchStart={(e) => handleStart(e, 'resize-clip', clip.id, duration)}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <GripVertical size={12} className="opacity-50 group-hover/handle:opacity-100 text-white" />
                    </div>
                    </div>
                );
                })}
            </div>

            {/* Track 2: Text */}
            <div className="relative h-12 mb-2 bg-zinc-900/50 rounded border border-dashed border-zinc-800">
                {texts.map((text) => {
                    const isSelected = selectedId === text.id && selectedType === 'text';
                    const width = text.duration * PX_PER_SEC;
                    const left = text.startTime * PX_PER_SEC;

                    return (
                        <div
                        key={text.id}
                        onClick={(e) => { e.stopPropagation(); onSelect(text.id, 'text'); }}
                        className={`absolute top-1 h-10 rounded-md border text-xs flex items-center justify-center overflow-hidden cursor-move select-none touch-none z-20
                            ${isSelected ? 'bg-purple-900/80 border-purple-400 text-white' : 'bg-zinc-800/80 border-zinc-600 text-zinc-300'}
                        `}
                        style={{ width: `${width}px`, left: `${left}px` }}
                        >
                        {/* Left Handle (Move) - implicitly the body */}
                        <div 
                            className="absolute inset-0 flex items-center justify-center"
                            onMouseDown={(e) => handleStart(e, 'move-text', text.id, text.startTime)}
                            onTouchStart={(e) => handleStart(e, 'move-text', text.id, text.startTime)}
                        >
                            <span className="truncate px-3 max-w-full">{text.content}</span>
                        </div>

                        {/* Resize Handle (Right) */}
                        <div 
                            className="absolute right-0 top-0 bottom-0 w-4 bg-white/10 hover:bg-white/30 cursor-ew-resize z-20"
                            onMouseDown={(e) => handleStart(e, 'resize-text', text.id, text.duration)}
                            onTouchStart={(e) => handleStart(e, 'resize-text', text.id, text.duration)}
                            onClick={(e) => e.stopPropagation()}
                        />
                        
                        {isSelected && (
                            <button 
                                    onClick={(e) => { e.stopPropagation(); onRemoveText(text.id); }}
                                    className="absolute -top-1 -right-1 bg-red-500 rounded-full p-0.5 scale-75 z-30"
                                >
                                    <X size={12} />
                                </button>
                        )}
                        </div>
                    );
                })}
            </div>

            {/* Track 3: Audio */}
            <div className="relative h-10 mt-2">
                {audioTrack ? (
                (() => {
                    const duration = audioTrack.trimEnd - audioTrack.trimStart;
                    const width = duration * PX_PER_SEC;
                    const left = audioTrack.startTime * PX_PER_SEC;
                    const isSelected = selectedId === audioTrack.id && selectedType === 'audio';

                    return (
                    <div
                        key={audioTrack.id}
                        onClick={(e) => { e.stopPropagation(); onSelect(audioTrack.id, 'audio'); }}
                        className={`absolute top-0 h-10 bg-green-900/80 border rounded-md flex items-center px-2 cursor-move select-none touch-none
                        ${isSelected ? 'border-green-400' : 'border-green-700/50'}
                        `}
                        style={{ width: `${width}px`, left: `${left}px` }}
                    >
                        {/* Move Handle (Body) */}
                        <div 
                            className="absolute inset-0 flex items-center" 
                            onMouseDown={(e) => handleStart(e, 'move-audio', audioTrack.id, audioTrack.startTime)}
                            onTouchStart={(e) => handleStart(e, 'move-audio', audioTrack.id, audioTrack.startTime)}
                        >
                        <Music className="w-4 h-4 mr-2 text-green-400" />
                        <span className="text-xs text-green-200 truncate">{audioTrack.name}</span>
                        </div>

                        {/* Resize Handle (Left) - Crop from start */}
                        <div 
                        className="absolute left-0 top-0 bottom-0 w-4 bg-white/10 hover:bg-white/30 cursor-ew-resize z-20"
                        onMouseDown={(e) => handleStart(e, 'resize-audio-start', audioTrack.id, audioTrack.startTime, undefined, audioTrack.trimStart, audioTrack.trimEnd)}
                        onTouchStart={(e) => handleStart(e, 'resize-audio-start', audioTrack.id, audioTrack.startTime, undefined, audioTrack.trimStart, audioTrack.trimEnd)}
                        onClick={(e) => e.stopPropagation()}
                        />

                        {/* Resize Handle (Right) - Crop from end */}
                        <div 
                        className="absolute right-0 top-0 bottom-0 w-4 bg-white/10 hover:bg-white/30 cursor-ew-resize z-20"
                        onMouseDown={(e) => handleStart(e, 'resize-audio', audioTrack.id, duration)}
                        onTouchStart={(e) => handleStart(e, 'resize-audio', audioTrack.id, duration)}
                        onClick={(e) => e.stopPropagation()}
                        />

                        {isSelected && (
                        <button 
                            onClick={(e) => { e.stopPropagation(); onRemoveAudio(); }}
                            className="absolute -top-1 -right-1 bg-red-500 rounded-full p-0.5 scale-75 z-30"
                        >
                            <X size={12} />
                        </button>
                        )}
                    </div>
                    );
                })()
                ) : (
                <div className="h-full border border-dashed border-zinc-800 rounded-md flex items-center justify-center text-xs text-zinc-700">
                    Audio Track
                </div>
                )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Timeline;
