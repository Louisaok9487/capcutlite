
import React, { useEffect, useRef, useImperativeHandle, forwardRef, useState } from 'react';
import { Clip, AudioTrack, TextTrack } from '../types';
import { getClipDuration } from '../utils';

interface PreviewPlayerProps {
  clips: Clip[];
  texts: TextTrack[];
  audioTrack: AudioTrack | null;
  currentTime: number;
  isPlaying: boolean;
  isExporting?: boolean; // New prop
  onTimeUpdate: (time: number) => void;
  onEnded: () => void;
  setCanvasRef: (canvas: HTMLCanvasElement) => void;
  width: number;
  height: number;
  onTextMove?: (id: string, x: number, y: number) => void;
  onSelect?: (id: string, type: 'text') => void;
  selectedId?: string | null;
}

export interface PreviewPlayerHandle {
  drawFrame: (time: number) => void;
}

const PreviewPlayer = forwardRef<PreviewPlayerHandle, PreviewPlayerProps>(({
  clips,
  texts,
  audioTrack,
  currentTime,
  isPlaying,
  isExporting = false,
  onTimeUpdate,
  onEnded,
  setCanvasRef,
  width,
  height,
  onTextMove,
  onSelect,
  selectedId
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<{ [key: string]: HTMLVideoElement }>({});
  const imageRefs = useRef<{ [key: string]: HTMLImageElement }>({});
  const audioRef = useRef<HTMLAudioElement>(null);
  const requestRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  
  // Interaction State
  const textBoundingBoxes = useRef<{ [id: string]: { x: number, y: number, w: number, h: number } }>({});
  const [isDragging, setIsDragging] = useState<string | null>(null);
  const dragOffset = useRef({ x: 0, y: 0 });

  // Initialize canvas ref in parent
  useEffect(() => {
    if (canvasRef.current) {
      setCanvasRef(canvasRef.current);
    }
  }, [setCanvasRef]);

  // Expose drawFrame to parent
  useImperativeHandle(ref, () => ({
    drawFrame: (time: number) => {
      renderFrame(time);
    }
  }));

  // Manage Video and Image Elements
  useEffect(() => {
    const currentIds = new Set(clips.map(c => c.id));
    
    // Cleanup old video refs
    Object.keys(videoRefs.current).forEach(id => {
      if (!currentIds.has(id)) {
        const video = videoRefs.current[id];
        video.pause();
        video.src = "";
        video.remove();
        delete videoRefs.current[id];
      }
    });

    // Cleanup old image refs
    Object.keys(imageRefs.current).forEach(id => {
      if (!currentIds.has(id)) {
        delete imageRefs.current[id];
      }
    });

    // Create new refs
    clips.forEach(clip => {
      if (clip.type === 'blank') return;
      
      if (clip.type === 'video' || clip.type === 'generated') {
         if (!videoRefs.current[clip.id]) {
          const video = document.createElement('video');
          video.src = clip.src;
          video.crossOrigin = "anonymous";
          video.muted = true; // Always muted for canvas drawing
          video.playsInline = true;
          video.preload = "auto";
          video.style.position = 'absolute';
          video.style.width = '1px';
          video.style.height = '1px';
          video.style.opacity = '0.01';
          video.style.pointerEvents = 'none';
          video.style.zIndex = '-1';
          
          document.body.appendChild(video);
          videoRefs.current[clip.id] = video;
        }
      } else if (clip.type === 'image') {
        if (!imageRefs.current[clip.id]) {
          const img = new Image();
          img.src = clip.src;
          img.crossOrigin = "anonymous";
          imageRefs.current[clip.id] = img;
        }
      }
    });
  }, [clips]);

  // Sync Audio Playback (Preview only)
  useEffect(() => {
    // Audio playback is handled by the AudioContext during export in App.tsx
    // This effect is ONLY for preview playback
    if (isExporting) return;

    const audio = audioRef.current;
    if (!audio || !audioTrack) return;
    
    const audioStart = audioTrack.startTime;
    const audioEnd = audioTrack.startTime + (audioTrack.trimEnd - audioTrack.trimStart);
    const shouldPlay = isPlaying && currentTime >= audioStart && currentTime < audioEnd;

    if (shouldPlay) {
      if (audio.paused) {
          audio.volume = audioTrack.volume;
          const offset = (currentTime - audioStart) + audioTrack.trimStart;
          if (Math.abs(audio.currentTime - offset) > 0.2) {
              audio.currentTime = offset;
          }
          audio.play().catch(e => console.warn(e));
      } else {
           const expectedTime = (currentTime - audioStart) + audioTrack.trimStart;
           if (Math.abs(audio.currentTime - expectedTime) > 0.5) {
               audio.currentTime = expectedTime;
           }
      }
    } else {
      if (!audio.paused) audio.pause();
    }
    audio.volume = audioTrack.volume;
  }, [currentTime, isPlaying, audioTrack, isExporting]);


  // Playback Loop
  useEffect(() => {
    if (isPlaying) {
      startTimeRef.current = performance.now() - (currentTime * 1000);
      requestRef.current = requestAnimationFrame(animate);
    } else {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      // Don't pause videos here if we are exporting, App.tsx drives that
      if (!isExporting) {
          Object.values(videoRefs.current).forEach(v => v.pause());
      }
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, isExporting]); 

  const animate = (time: number) => {
    const nextTime = (time - startTimeRef.current) / 1000;
    onTimeUpdate(nextTime);
    renderFrame(nextTime);
    requestRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    // If paused and not exporting, render the current static frame
    if (!isPlaying && !isExporting) {
      renderFrame(currentTime);
      
      // Update video elements to match current time (for scrubbing)
      let accumulatedTime = 0;
      for (const clip of clips) {
         const duration = getClipDuration(clip);
         if ((clip.type === 'video' || clip.type === 'generated') && currentTime >= accumulatedTime && currentTime < accumulatedTime + duration) {
             const videoEl = videoRefs.current[clip.id];
             if (videoEl) {
                 const timeInClip = (currentTime - accumulatedTime) + clip.trimStart;
                 // Force seek for scrubbing accuracy
                 if (Math.abs(videoEl.currentTime - timeInClip) > 0.1) {
                    videoEl.currentTime = timeInClip;
                 }
             }
         }
         accumulatedTime += duration;
      }
    }
  }, [currentTime, clips, texts, isPlaying, isExporting, width, height, selectedId]);

  const renderFrame = (time: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !ctx) return;

    // Clear canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);

    // 1. Draw Video/Images
    let accumulatedTime = 0;
    let activeClip: Clip | null = null;
    let clipStartTimeInTimeline = 0;

    for (const clip of clips) {
      const duration = getClipDuration(clip);
      if (time >= accumulatedTime && time < accumulatedTime + duration) {
        activeClip = clip;
        clipStartTimeInTimeline = accumulatedTime;
        break;
      }
      accumulatedTime += duration;
    }

    if (activeClip) {
      if (activeClip.type === 'video' || activeClip.type === 'generated') {
          const videoEl = videoRefs.current[activeClip.id];
          if (videoEl) {
            const timeInClip = (time - clipStartTimeInTimeline) + activeClip.trimStart;
            
            if (videoEl.readyState >= 2) {
               // When playing or exporting, we use a looser tolerance to allow the video player 
               // to drive smoothly without constant seeking jitter.
               // We also ENSURE the video is playing to keep the decoder active.
               const syncTolerance = (isPlaying || isExporting) ? 0.3 : 0.1;
               
               if (Math.abs(videoEl.currentTime - timeInClip) > syncTolerance) {
                  videoEl.currentTime = timeInClip;
               }

               // Vital for Export: Video must be playing to deliver frames to canvas reliably
               if ((isPlaying || isExporting) && videoEl.paused && !videoEl.ended) {
                   videoEl.play().catch(() => {});
               } else if (!isPlaying && !isExporting && !videoEl.paused) {
                   videoEl.pause();
               }

               drawScaledMedia(ctx, videoEl, activeClip);
            } else {
               // If video not ready, try to seek to trigger loading
               videoEl.currentTime = timeInClip;
               // During export, we might draw a black frame here if it's truly not ready,
               // but usually the play() call above helps pre-buffer.
            }
          }
      } else if (activeClip.type === 'image') {
          const imgEl = imageRefs.current[activeClip.id];
          if (imgEl && imgEl.complete) {
            drawScaledMedia(ctx, imgEl, activeClip);
          }
      }
    } else {
        // No active clip, pause everything to save resources
        Object.values(videoRefs.current).forEach(v => {
            if (!v.paused) v.pause();
        });
    }

    // 2. Draw Text Overlays
    textBoundingBoxes.current = {};
    
    texts.forEach(text => {
        if (time >= text.startTime && time < text.startTime + text.duration) {
            drawText(ctx, text, time - text.startTime);
        }
    });
  };

  const drawText = (ctx: CanvasRenderingContext2D, text: TextTrack, elapsed: number) => {
      ctx.save();
      const { content, x, y, fontSize, color, animation } = text;
      
      let alpha = 1;
      let offsetY = 0;
      let scale = 1;
      let displayContent = content;

      const ANIM_DURATION = 0.5;
      if (animation === 'fade') {
          if (elapsed < ANIM_DURATION) alpha = elapsed / ANIM_DURATION;
          else if (elapsed > text.duration - ANIM_DURATION) alpha = (text.duration - elapsed) / ANIM_DURATION;
      } else if (animation === 'slide_up') {
          if (elapsed < ANIM_DURATION) {
              offsetY = (1 - elapsed / ANIM_DURATION) * 50;
              alpha = elapsed / ANIM_DURATION;
          }
      } else if (animation === 'scale_up') {
          if (elapsed < ANIM_DURATION) {
              scale = 0.5 + (0.5 * (elapsed / ANIM_DURATION));
              alpha = elapsed / ANIM_DURATION;
          }
      } else if (animation === 'typewriter') {
           const charIndex = Math.floor(content.length * (elapsed / (text.duration * 0.8)));
           displayContent = content.substring(0, Math.min(content.length, Math.max(1, charIndex)));
      }

      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.font = `bold ${fontSize * scale}px sans-serif`;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      const textX = (x / 100) * width;
      const textY = (y / 100) * height + offsetY;

      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;

      ctx.fillText(displayContent, textX, textY);
      
      const metrics = ctx.measureText(displayContent);
      const textW = metrics.width;
      const textH = fontSize * scale; 
      
      textBoundingBoxes.current[text.id] = {
          x: textX - textW / 2,
          y: textY - textH / 2,
          w: textW,
          h: textH
      };

      if (selectedId === text.id) {
          ctx.strokeStyle = '#3b82f6';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.strokeRect(textX - textW / 2 - 10, textY - textH / 2 - 10, textW + 20, textH + 20);
      }

      ctx.restore();
  };

  const drawScaledMedia = (ctx: CanvasRenderingContext2D, media: HTMLVideoElement | HTMLImageElement, clip: Clip) => {
      const mediaWidth = (media instanceof HTMLVideoElement) ? media.videoWidth : media.naturalWidth;
      const mediaHeight = (media instanceof HTMLVideoElement) ? media.videoHeight : media.naturalHeight;

      if (!mediaWidth || !mediaHeight) return;

      const scaleMode = clip.scaleMode || 'fit';
      let scale = 1;
      if (scaleMode === 'fill') {
          scale = Math.max(width / mediaWidth, height / mediaHeight);
      } else {
          scale = Math.min(width / mediaWidth, height / mediaHeight);
      }

      const w = mediaWidth * scale;
      const h = mediaHeight * scale;
      const x = (width - w) / 2;
      const y = (height - h) / 2;

      ctx.drawImage(media, x, y, w, h);
  }

  // --- Interaction Handlers ---
  const handleMouseDown = (e: React.MouseEvent) => {
      if (isDragging || !canvasRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const scaleX = width / rect.width;
      const scaleY = height / rect.height;
      
      const clickX = (e.clientX - rect.left) * scaleX;
      const clickY = (e.clientY - rect.top) * scaleY;

      const ids = Object.keys(textBoundingBoxes.current).reverse();
      for (const id of ids) {
          const box = textBoundingBoxes.current[id];
          if (clickX >= box.x - 10 && clickX <= box.x + box.w + 10 &&
              clickY >= box.y - 10 && clickY <= box.y + box.h + 10) {
              
              if (onSelect) onSelect(id, 'text');
              
              const centerX = box.x + box.w / 2;
              const centerY = box.y + box.h / 2;
              
              dragOffset.current = {
                  x: centerX - clickX,
                  y: centerY - clickY
              };
              
              setIsDragging(id);
              e.preventDefault();
              return;
          }
      }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
      if (!isDragging || !onTextMove || !canvasRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const scaleX = width / rect.width;
      const scaleY = height / rect.height;

      const mouseX = (e.clientX - rect.left) * scaleX;
      const mouseY = (e.clientY - rect.top) * scaleY;

      const targetX = mouseX + dragOffset.current.x;
      const targetY = mouseY + dragOffset.current.y;

      const percentX = (targetX / width) * 100;
      const percentY = (targetY / height) * 100;

      onTextMove(isDragging, percentX, percentY);
  };

  const handleMouseUp = () => {
      setIsDragging(null);
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-zinc-950 overflow-hidden">
      <div 
        ref={containerRef}
        className="relative shadow-2xl border border-zinc-800 transition-all duration-300"
        style={{ aspectRatio: `${width}/${height}`, maxHeight: '95%', maxWidth: '95%' }}
      >
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          className="w-full h-full object-contain bg-black cursor-crosshair"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        />
        {audioTrack && (
          <audio 
            ref={audioRef} 
            src={audioTrack.src} 
          />
        )}
      </div>
    </div>
  );
});

export default PreviewPlayer;
