
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Clip, AudioTrack, AspectRatio, RESOLUTIONS, TextTrack } from './types';
import Timeline from './components/Timeline';
import PreviewPlayer, { PreviewPlayerHandle } from './components/PreviewPlayer';
import PropertiesPanel from './components/PropertiesPanel';
import { generateId, getTotalDuration, getClipDuration } from './utils';
import { Play, Pause, Download, Plus, Type, Music as MusicIcon, AlertCircle, Loader2, Image as ImageIcon, Smartphone, Monitor, X, Wand2, CheckCircle2, Film, Settings } from 'lucide-react';

const App: React.FC = () => {
  const [clips, setClips] = useState<Clip[]>([]);
  const [texts, setTexts] = useState<TextTrack[]>([]);
  const [audioTrack, setAudioTrack] = useState<AudioTrack | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<'clip' | 'text' | 'audio' | null>(null);
  
  const [canvasRef, setCanvasRef] = useState<HTMLCanvasElement | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  
  // Export State
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [exportFormat, setExportFormat] = useState<'webm' | 'mp4'>('webm');
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFilename, setExportFilename] = useState('');

  // Aspect Ratio
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(AspectRatio.PORTRAIT);

  // Mobile Specific State
  const [activeTab, setActiveTab] = useState<'media' | 'audio' | 'none'>('none'); 
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  
  // Refs
  const previewPlayerRef = useRef<PreviewPlayerHandle>(null);

  // Dragging state
  const [isDragging, setIsDragging] = useState<{
    type: 'resize-clip' | 'move-text' | 'resize-text' | 'move-audio' | 'resize-audio' | 'resize-audio-start';
    id: string;
    startX: number;
    initialValue: number; // start time or duration/trim depending on type
    initialDuration?: number; 
    initialTrimStart?: number; // Added for audio start resizing
    initialTrimEnd?: number;   // Added for audio start resizing
  } | null>(null);

  const totalDuration = getTotalDuration(clips, audioTrack);
  const { width: canvasWidth, height: canvasHeight } = RESOLUTIONS[aspectRatio];

  const getSelectedObject = () => {
    if (selectedType === 'clip') return clips.find(c => c.id === selectedId) || null;
    if (selectedType === 'text') return texts.find(t => t.id === selectedId) || null;
    if (selectedType === 'audio' && audioTrack?.id === selectedId) return audioTrack;
    return null;
  };

  const processFile = (file: File, type: 'media' | 'audio') => {
    const url = URL.createObjectURL(file);

    if (type === 'audio') {
      if (!file.type.startsWith('audio/')) return;
      
      const audio = document.createElement('audio');
      audio.src = url;
      audio.onloadedmetadata = () => {
        const currentVideoDuration = getTotalDuration(clips);
        const defaultDuration = currentVideoDuration > 0 
            ? Math.min(audio.duration, currentVideoDuration) 
            : audio.duration;

        setAudioTrack({
            id: generateId(),
            src: url,
            name: file.name,
            volume: 0.5,
            startTime: currentTime, 
            totalDuration: audio.duration,
            trimStart: 0,
            trimEnd: defaultDuration
        });
        setActiveTab('none');
        setSelectedType('audio');
      };
    } else {
      if (file.type.startsWith('video/')) {
        const video = document.createElement('video');
        video.src = url;
        video.onloadedmetadata = () => {
          const newClip: Clip = {
            id: generateId(),
            type: 'video',
            src: url,
            name: file.name,
            duration: video.duration,
            trimStart: 0,
            trimEnd: video.duration,
            volume: 1, 
            scaleMode: 'fit'
          };
          setClips(prev => [...prev, newClip]);
          setActiveTab('none');
        };
      } 
      else if (file.type.startsWith('image/')) {
        const img = new Image();
        img.src = url;
        img.onload = () => {
           const newClip: Clip = {
             id: generateId(),
             type: 'image',
             src: url,
             name: file.name,
             duration: 60,
             trimStart: 0,
             trimEnd: 5,
             volume: 0,
             scaleMode: 'fit'
           };
           setClips(prev => [...prev, newClip]);
           setActiveTab('none');
        };
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'media' | 'audio') => {
    if (e.target.files) {
      Array.from(e.target.files).forEach((file) => processFile(file as File, type));
    }
    e.target.value = '';
  };

  const handleUpdateClip = (id: string, updates: Partial<Clip>) => {
    setClips(clips.map(c => c.id === id ? { ...c, ...updates } : c));
  };
  
  const handleUpdateText = (id: string, updates: Partial<TextTrack>) => {
    setTexts(texts.map(t => t.id === id ? { ...t, ...updates } : t));
  };

  const handleUpdateAudio = (id: string, updates: Partial<AudioTrack>) => {
     if (audioTrack && audioTrack.id === id) {
         setAudioTrack({ ...audioTrack, ...updates });
     }
  };

  const handleRemove = (id: string, type: 'clip' | 'text' | 'audio') => {
    if (type === 'clip') {
        setClips(clips.filter(c => c.id !== id));
    } else if (type === 'text') {
        setTexts(texts.filter(t => t.id !== id));
    } else if (type === 'audio') {
        setAudioTrack(null);
    }
    if (selectedId === id) {
        setSelectedId(null);
        setSelectedType(null);
    }
  };

  const handleTextMove = (id: string, x: number, y: number) => {
      setTexts(prev => prev.map(t => t.id === id ? { ...t, x, y } : t));
  };

  const togglePlay = () => {
    if (currentTime >= totalDuration) {
      setCurrentTime(0);
    }
    setIsPlaying(!isPlaying);
  };

  const handleAddEnding = () => {
    const startOfEnding = getTotalDuration(clips);

    const newClip: Clip = {
      id: generateId(),
      type: 'blank', 
      src: '', 
      name: 'Ending Scene',
      duration: 60,
      trimStart: 0,
      trimEnd: 3,
      volume: 0,
      scaleMode: 'fit'
    };
    setClips(prev => [...prev, newClip]);
    
    // Auto-add text for ending
    const newText: TextTrack = {
        id: generateId(),
        content: 'THE END',
        startTime: startOfEnding, 
        duration: 3,
        x: 50,
        y: 50,
        fontSize: 80,
        color: '#ffffff',
        animation: 'fade'
    };
    setTexts(prev => [...prev, newText]);
    
    setSelectedId(newText.id);
    setSelectedType('text');
    setCurrentTime(startOfEnding + 0.1); 
    setIsPlaying(false);
  };
  
  const handleAddText = () => {
      const newText: TextTrack = {
          id: generateId(),
          content: 'Tap to Edit',
          startTime: currentTime,
          duration: 3,
          x: 50,
          y: 50,
          fontSize: 60,
          color: '#ffffff',
          animation: 'none'
      };
      setTexts([...texts, newText]);
      setSelectedId(newText.id);
      setSelectedType('text');
  };

  const handleTimelineInputStart = (
      clientX: number,
      type: 'resize-clip' | 'move-text' | 'resize-text' | 'move-audio' | 'resize-audio' | 'resize-audio-start', 
      id: string, 
      initialValue: number,
      initialDuration?: number,
      initialTrimStart?: number,
      initialTrimEnd?: number
  ) => {
    setIsDragging({
        type,
        id,
        startX: clientX,
        initialValue,
        initialDuration,
        initialTrimStart,
        initialTrimEnd
    });
    setIsPlaying(false);
  };

  const handleGlobalMove = useCallback((clientX: number) => {
    if (!isDragging) return;

    const PX_PER_SEC = 20; 
    const deltaX = clientX - isDragging.startX;
    const deltaTime = deltaX / PX_PER_SEC;

    if (isDragging.type === 'resize-clip') {
        setClips(prev => {
            return prev.map(clip => {
                if (clip.id !== isDragging.id) return clip;
                
                if (clip.type === 'video' || clip.type === 'generated') {
                    const maxDuration = clip.duration;
                    let newDuration = Math.max(0.5, isDragging.initialValue + deltaTime);
                    if (clip.trimStart + newDuration > maxDuration) {
                        newDuration = maxDuration - clip.trimStart;
                    }
                    return { ...clip, trimEnd: clip.trimStart + newDuration };
                } else {
                    const newDuration = Math.max(0.5, isDragging.initialValue + deltaTime);
                    return { ...clip, trimEnd: clip.trimStart + newDuration };
                }
            });
        });
    } else if (isDragging.type === 'move-text') {
        setTexts(prev => prev.map(t => {
            if (t.id !== isDragging.id) return t;
            const newStart = Math.max(0, isDragging.initialValue + deltaTime);
            return { ...t, startTime: newStart };
        }));
    } else if (isDragging.type === 'resize-text') {
        setTexts(prev => prev.map(t => {
            if (t.id !== isDragging.id) return t;
            const newDuration = Math.max(0.5, isDragging.initialValue + deltaTime);
            return { ...t, duration: newDuration };
        }));
    } else if (isDragging.type === 'move-audio') {
        setAudioTrack(prev => {
           if (!prev || prev.id !== isDragging.id) return prev;
           const newStart = Math.max(0, isDragging.initialValue + deltaTime);
           return { ...prev, startTime: newStart };
        });
    } else if (isDragging.type === 'resize-audio') {
        setAudioTrack(prev => {
            if (!prev || prev.id !== isDragging.id) return prev;
            const newDuration = Math.max(0.5, isDragging.initialValue + deltaTime);
            const maxDuration = prev.totalDuration - prev.trimStart;
            const clampedDuration = Math.min(newDuration, maxDuration);
            return { ...prev, trimEnd: prev.trimStart + clampedDuration };
        });
    } else if (isDragging.type === 'resize-audio-start') {
        setAudioTrack(prev => {
            if (!prev || prev.id !== isDragging.id || isDragging.initialTrimStart === undefined) return prev;
            let delta = deltaTime;
            const initStart = isDragging.initialValue; 
            const initTrimStart = isDragging.initialTrimStart;
            const initTrimEnd = isDragging.initialTrimEnd || prev.trimEnd;
            if (initTrimStart + delta < 0) delta = -initTrimStart;
            if (initTrimEnd - (initTrimStart + delta) < 0.5) delta = (initTrimEnd - initTrimStart) - 0.5;
            return { ...prev, startTime: Math.max(0, initStart + delta), trimStart: initTrimStart + delta };
        });
    }
  }, [isDragging]);

  const handleGlobalEnd = useCallback(() => {
    setIsDragging(null);
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => handleGlobalMove(e.clientX);
    const onTouchMove = (e: TouchEvent) => handleGlobalMove(e.touches[0].clientX);
    const onUp = () => handleGlobalEnd();
    if (isDragging) {
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onUp);
        window.addEventListener('touchmove', onTouchMove);
        window.addEventListener('touchend', onUp);
    } 
    return () => {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onUp);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('touchend', onUp);
    };
  }, [isDragging, handleGlobalMove, handleGlobalEnd]);

  const getSupportedMimeType = (format: 'webm' | 'mp4') => {
    if (format === 'mp4') {
        if (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01E,mp4a.40.2')) return 'video/mp4;codecs=avc1.42E01E,mp4a.40.2';
        if (MediaRecorder.isTypeSupported('video/mp4')) return 'video/mp4';
    }
    
    // WebM fallbacks
    const types = [
      'video/webm;codecs=vp9,opus',
      'video/webm',
    ];
    for (const t of types) {
        if (MediaRecorder.isTypeSupported(t)) return t;
    }
    return '';
  };

  const handleStartExport = async () => {
    if (!canvasRef || clips.length === 0) return;
    
    setShowExportOptions(false);
    setIsExporting(true);
    setExportProgress(0);
    setIsPlaying(false);
    setCurrentTime(0);
    setExportUrl(null); 

    let exportAudioCtx: AudioContext | null = null;
    try {
        // @ts-ignore
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        exportAudioCtx = new AudioContext();
        await exportAudioCtx.resume(); 
    } catch (e) {
        console.error("Audio Context Init Failed", e);
    }

    await new Promise(r => setTimeout(r, 200));

    const mimeType = getSupportedMimeType(exportFormat);
    if (!mimeType && exportFormat === 'mp4') {
        alert("MP4 export is not supported by your browser. Falling back to WebM.");
    }
    const finalMimeType = mimeType || getSupportedMimeType('webm');

    const canvasStream = canvasRef.captureStream(30); 
    const videoTracks = canvasStream.getVideoTracks();

    let audioDest: MediaStreamAudioDestinationNode | null = null;
    let exportSourceNodes: AudioBufferSourceNode[] = [];
    let audioTracks: MediaStreamTrack[] = [];

    if (exportAudioCtx) {
        try {
            audioDest = exportAudioCtx.createMediaStreamDestination();
            
            const keepAliveGain = exportAudioCtx.createGain();
            keepAliveGain.gain.value = 0; 
            audioDest.connect(keepAliveGain);
            keepAliveGain.connect(exportAudioCtx.destination);

            const oscillator = exportAudioCtx.createOscillator();
            oscillator.frequency.value = 20000;
            const oscGain = exportAudioCtx.createGain();
            oscGain.gain.value = 0.001; 
            oscillator.connect(oscGain);
            oscGain.connect(audioDest);
            oscillator.start();
            exportSourceNodes.push(oscillator as unknown as AudioBufferSourceNode);

            if (audioTrack) {
                try {
                    const response = await fetch(audioTrack.src);
                    const arrayBuffer = await response.arrayBuffer();
                    const audioBuffer = await exportAudioCtx.decodeAudioData(arrayBuffer);

                    const source = exportAudioCtx.createBufferSource();
                    source.buffer = audioBuffer;
                    
                    const gainNode = exportAudioCtx.createGain();
                    gainNode.gain.value = audioTrack.volume;
                    source.connect(gainNode);
                    gainNode.connect(audioDest);
                    
                    const playDuration = audioTrack.trimEnd - audioTrack.trimStart;
                    const startTime = audioTrack.startTime;
                    
                    // @ts-ignore
                    source._customStartTime = startTime;
                    // @ts-ignore
                    source._customOffset = audioTrack.trimStart;
                    // @ts-ignore
                    source._customDuration = playDuration;
                    
                    exportSourceNodes.push(source);
                } catch (err) {
                    console.error("Failed to add background audio", err);
                }
            }

            let accumulatedTime = 0;
            for (const clip of clips) {
                const clipDuration = getClipDuration(clip);
                if ((clip.type === 'video' || clip.type === 'generated') && clip.volume > 0) {
                     try {
                         const response = await fetch(clip.src);
                         const arrayBuffer = await response.arrayBuffer();
                         const audioBuffer = await exportAudioCtx.decodeAudioData(arrayBuffer);

                         const source = exportAudioCtx.createBufferSource();
                         source.buffer = audioBuffer;

                         const gainNode = exportAudioCtx.createGain();
                         gainNode.gain.value = clip.volume;
                         source.connect(gainNode);
                         gainNode.connect(audioDest);

                         const startTime = accumulatedTime;

                         // @ts-ignore
                         source._customStartTime = startTime;
                         // @ts-ignore
                         source._customOffset = clip.trimStart;
                         // @ts-ignore
                         source._customDuration = clipDuration;

                         exportSourceNodes.push(source);
                     } catch (err) {
                     }
                }
                accumulatedTime += clipDuration;
            }

            audioTracks = audioDest.stream.getAudioTracks();

        } catch (err) {
            console.error("Audio mixing failed", err);
        }
    }

    const combinedStream = new MediaStream([...videoTracks, ...audioTracks]);

    const mediaRecorder = new MediaRecorder(combinedStream, {
      mimeType: finalMimeType,
      videoBitsPerSecond: 6000000, 
    });

    const chunks: Blob[] = [];
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(chunks, { type: finalMimeType });
      const url = URL.createObjectURL(blob);
      
      let extension = 'webm';
      if (finalMimeType.includes('mp4')) extension = 'mp4';
      
      const filename = `capcut-lite-export-${Date.now()}.${extension}`;

      setExportUrl(url);
      setExportFilename(filename);
      setShowExportModal(true);
      
      exportSourceNodes.forEach(node => {
          try { node.stop(); } catch(e) {}
      });
      if (exportAudioCtx) exportAudioCtx.close();
      setIsExporting(false);
    };

    const now = exportAudioCtx ? exportAudioCtx.currentTime : 0;
    const startTime = now + 0.1; 

    exportSourceNodes.forEach(node => {
        // @ts-ignore
        if (node._customStartTime !== undefined) {
            // @ts-ignore
            node.start(startTime + node._customStartTime, node._customOffset, node._customDuration);
        }
    });

    mediaRecorder.start();
    
    const startExportTime = performance.now();
    let exportTimer: number;

    const renderLoop = () => {
        const elapsed = performance.now() - startExportTime;
        const currentSec = elapsed / 1000;
        
        if (currentSec > totalDuration + 0.5) { 
             mediaRecorder.stop();
             cancelAnimationFrame(exportTimer);
             return;
        }

        if (previewPlayerRef.current) {
            previewPlayerRef.current.drawFrame(currentSec);
        }
        
        if (Math.floor(elapsed) % 500 < 20) {
             setExportProgress(Math.min(100, (currentSec / totalDuration) * 100));
        }

        exportTimer = requestAnimationFrame(renderLoop);
    };

    renderLoop();
  };

  const handleExportClick = () => {
      setShowExportOptions(true);
  };

  const triggerDownload = () => {
    if (!exportUrl) return;
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = exportUrl;
    a.download = exportFilename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        document.body.removeChild(a);
        setShowExportModal(false);
    }, 500);
  };

  const triggerFileInput = (ref: React.RefObject<HTMLInputElement>) => {
    ref.current?.click();
  };

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-zinc-950 text-zinc-100 font-sans overflow-hidden">
      
      <input type="file" accept="video/*,image/*" multiple className="hidden" ref={mediaInputRef} onChange={(e) => handleFileSelect(e, 'media')} />
      <input type="file" accept="audio/*" className="hidden" ref={audioInputRef} onChange={(e) => handleFileSelect(e, 'audio')} />

      {/* Desktop Header */}
      <header className="hidden md:flex h-14 border-b border-zinc-800 items-center justify-between px-4 bg-zinc-900 z-10 shrink-0">
        <div className="flex items-center gap-2">
           <div className="w-8 h-8 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center font-bold text-white">CL</div>
           <h1 className="font-bold text-lg tracking-tight">CapCut Lite</h1>
        </div>
        <div className="flex items-center gap-2 bg-zinc-800 p-1 rounded-lg">
          <button onClick={() => setAspectRatio(AspectRatio.LANDSCAPE)} className={`flex items-center gap-2 px-3 py-1 text-xs font-medium rounded ${aspectRatio === AspectRatio.LANDSCAPE ? 'bg-zinc-700 text-white' : 'text-zinc-400'}`}><Monitor size={14} /> 16:9</button>
          <button onClick={() => setAspectRatio(AspectRatio.PORTRAIT)} className={`flex items-center gap-2 px-3 py-1 text-xs font-medium rounded ${aspectRatio === AspectRatio.PORTRAIT ? 'bg-zinc-700 text-white' : 'text-zinc-400'}`}><Smartphone size={14} /> 9:16</button>
        </div>
        <button onClick={handleExportClick} disabled={isExporting} className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-bold ${isExporting ? 'bg-zinc-800 text-zinc-500' : 'bg-blue-500 text-white'}`}>{isExporting ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />} Export</button>
      </header>

      {/* Mobile Header */}
      <header className="md:hidden h-12 flex items-center justify-between px-4 bg-zinc-900 border-b border-zinc-800 z-10 shrink-0">
         <div className="flex items-center gap-2">
             <button onClick={() => setAspectRatio(aspectRatio === AspectRatio.PORTRAIT ? AspectRatio.LANDSCAPE : AspectRatio.PORTRAIT)} className="bg-zinc-800 p-1.5 rounded-md text-zinc-300">
                {aspectRatio === AspectRatio.PORTRAIT ? <Smartphone size={16}/> : <Monitor size={16}/>}
             </button>
         </div>
         <button onClick={handleExportClick} disabled={isExporting} className="bg-blue-600 px-3 py-1 rounded-full text-xs font-bold text-white flex items-center gap-1">
            {isExporting ? <Loader2 className="animate-spin" size={12} /> : <Download size={12} />} Export
         </button>
      </header>

      {/* Export Options Modal */}
      {showExportOptions && (
          <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center p-6 backdrop-blur-sm">
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 w-full max-w-sm flex flex-col shadow-2xl">
                  <h2 className="text-xl font-bold text-white mb-4">Export Settings</h2>
                  
                  <div className="mb-6 space-y-3">
                      <label className="text-sm font-medium text-zinc-400">File Format</label>
                      <div className="grid grid-cols-2 gap-3">
                          <button 
                            onClick={() => setExportFormat('mp4')}
                            className={`flex flex-col items-center justify-center p-3 rounded-lg border transition-all ${exportFormat === 'mp4' ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:bg-zinc-700'}`}
                          >
                             <span className="font-bold">MP4</span>
                             <span className="text-[10px] text-zinc-500">Universal</span>
                          </button>
                          <button 
                            onClick={() => setExportFormat('webm')}
                            className={`flex flex-col items-center justify-center p-3 rounded-lg border transition-all ${exportFormat === 'webm' ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:bg-zinc-700'}`}
                          >
                             <span className="font-bold">WebM</span>
                             <span className="text-[10px] text-zinc-500">Web Optimized</span>
                          </button>
                      </div>
                  </div>

                  <div className="flex gap-3">
                      <button 
                        onClick={() => setShowExportOptions(false)}
                        className="flex-1 py-3 rounded-xl font-medium text-zinc-400 hover:bg-zinc-800 transition-colors"
                      >
                         Cancel
                      </button>
                      <button 
                        onClick={handleStartExport}
                        className="flex-1 py-3 rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                      >
                         Start Export
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Processing Overlay */}
      {isExporting && (
          <div className="absolute inset-0 z-50 bg-black/90 flex flex-col items-center justify-center">
              <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-4" />
              <h2 className="text-xl font-bold">Rendering Video...</h2>
              <div className="w-64 h-2 bg-zinc-800 rounded-full mt-4 overflow-hidden">
                  <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${exportProgress}%` }}></div>
              </div>
              <p className="text-zinc-400 text-sm mt-2">{Math.round(exportProgress)}% Complete</p>
              <p className="text-zinc-600 text-xs mt-4">Please keep this tab open</p>
          </div>
      )}

      {/* Export Success Modal */}
      {showExportModal && (
          <div className="absolute inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-6 animate-in fade-in zoom-in duration-300">
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 w-full max-w-sm flex flex-col items-center shadow-2xl">
                  <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mb-4">
                     <CheckCircle2 className="w-8 h-8 text-green-500" />
                  </div>
                  <h2 className="text-xl font-bold text-white mb-2">Video Ready!</h2>
                  <p className="text-zinc-400 text-sm text-center mb-6">Your video has been rendered successfully.</p>
                  
                  <button 
                    onClick={triggerDownload}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-xl flex items-center justify-center gap-2 mb-3"
                  >
                     <Download size={20} /> Save Video
                  </button>
                  
                  <button 
                    onClick={() => {
                        setShowExportModal(false);
                        if(exportUrl) window.URL.revokeObjectURL(exportUrl);
                    }}
                    className="text-zinc-500 text-sm py-2"
                  >
                     Close
                  </button>
              </div>
          </div>
      )}

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        
        {/* Left Sidebar */}
        <div className="hidden md:flex w-64 bg-zinc-900 border-r border-zinc-800 flex-col p-4 gap-4 shrink-0 z-20">
           <div>
              <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">Media</h3>
              <button onClick={() => triggerFileInput(mediaInputRef)} className="w-full h-24 border-2 border-dashed border-zinc-700 hover:border-blue-500 rounded-lg flex flex-col items-center justify-center text-zinc-400 gap-2 transition-colors">
                 <Plus size={20} /> <span className="text-xs">Add Video/Image</span>
              </button>
           </div>
           <div>
              <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">Audio</h3>
              <button onClick={() => triggerFileInput(audioInputRef)} className="w-full h-16 border-2 border-dashed border-zinc-700 hover:border-green-500 rounded-lg flex items-center justify-center text-zinc-400 gap-2 transition-colors">
                 <MusicIcon size={20} /> <span className="text-xs">Add Audio</span>
              </button>
           </div>
           <div>
              <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">Enhancements</h3>
              <div className="grid grid-cols-2 gap-2">
                  <button onClick={handleAddText} className="h-20 border-2 border-dashed border-zinc-700 hover:border-purple-500 rounded-lg flex flex-col items-center justify-center text-zinc-400 gap-2 transition-colors">
                     <Type size={20} /> <span className="text-xs">Add Text</span>
                  </button>
                  <button onClick={handleAddEnding} className="h-20 border-2 border-dashed border-zinc-700 hover:border-pink-500 rounded-lg flex flex-col items-center justify-center text-zinc-400 gap-2 transition-colors">
                     <Wand2 size={20} /> <span className="text-xs">AI Ending</span>
                  </button>
              </div>
           </div>
        </div>

        {/* Center */}
        <div className="flex-1 flex flex-col h-full relative">
          <div className="flex-shrink-0 flex items-center justify-center bg-zinc-950 relative overflow-hidden p-4" style={{ height: '50%' }}>
             <PreviewPlayer
                ref={previewPlayerRef}
                clips={clips}
                texts={texts}
                audioTrack={isExporting ? null : audioTrack} 
                currentTime={currentTime}
                isPlaying={isPlaying}
                isExporting={isExporting} // Pass isExporting prop
                onTimeUpdate={setCurrentTime}
                onEnded={() => setIsPlaying(false)}
                setCanvasRef={setCanvasRef}
                width={canvasWidth}
                height={canvasHeight}
                onTextMove={handleTextMove}
                onSelect={(id, type) => { setSelectedId(id); setSelectedType(type); }}
                selectedId={selectedId}
             />
             {!isExporting && (
                <div className="absolute bottom-6 flex items-center gap-4 bg-zinc-900/80 backdrop-blur px-4 py-2 rounded-full border border-zinc-700 z-10">
                    <button onClick={togglePlay} className="w-8 h-8 flex items-center justify-center bg-white text-black rounded-full">
                    {isPlaying ? <Pause size={16} fill="black" /> : <Play size={16} fill="black" className="ml-0.5" />}
                    </button>
                    <div className="text-xs font-mono text-zinc-300">
                    {new Date(currentTime * 1000).toISOString().substr(14, 8)}
                    </div>
                </div>
             )}
          </div>

          <div className="flex-1 bg-zinc-900 border-t border-zinc-800 min-h-0 relative">
             <Timeline 
                clips={clips}
                texts={texts}
                audioTrack={audioTrack}
                selectedId={selectedId}
                selectedType={selectedType}
                onSelect={(id, type) => { setSelectedId(id); setSelectedType(type); }}
                onRemoveClip={(id) => handleRemove(id, 'clip')}
                onRemoveText={(id) => handleRemove(id, 'text')}
                onRemoveAudio={() => handleRemove(audioTrack?.id || '', 'audio')}
                currentTime={currentTime}
                onSeek={(t) => { setCurrentTime(t); setIsPlaying(false); }}
                totalDuration={Math.max(totalDuration + 60, 120)}
                onInputStart={handleTimelineInputStart}
             />
          </div>
        </div>

        {/* Right Properties */}
        <div className="hidden md:flex">
             <PropertiesPanel 
                selectedId={selectedId}
                selectedType={selectedType}
                clip={getSelectedObject() as Clip}
                text={getSelectedObject() as TextTrack}
                audio={getSelectedObject() as AudioTrack}
                onUpdateClip={handleUpdateClip}
                onUpdateText={handleUpdateText}
                onUpdateAudio={handleUpdateAudio}
                onRemove={(id, type) => handleRemove(id, type)}
             />
        </div>

        {/* Mobile Properties Slide-up */}
        {selectedId && (
            <div className="md:hidden absolute bottom-0 left-0 right-0 h-1/2 bg-zinc-900 border-t border-zinc-800 z-40 shadow-2xl flex flex-col animate-slide-up">
                 <div className="flex items-center justify-between p-3 border-b border-zinc-800">
                    <span className="text-sm font-bold text-zinc-400 capitalize">Edit {selectedType}</span>
                    <button onClick={() => {setSelectedId(null); setSelectedType(null)}} className="p-1"><X size={18} /></button>
                 </div>
                 <div className="flex-1 overflow-y-auto">
                    <PropertiesPanel 
                        selectedId={selectedId}
                        selectedType={selectedType}
                        clip={getSelectedObject() as Clip}
                        text={getSelectedObject() as TextTrack}
                        audio={getSelectedObject() as AudioTrack}
                        onUpdateClip={handleUpdateClip}
                        onUpdateText={handleUpdateText}
                        onUpdateAudio={handleUpdateAudio}
                        onRemove={(id, type) => handleRemove(id, type)}
                        isMobile={true}
                    />
                 </div>
            </div>
        )}
      </div>

      {/* Mobile Toolbar */}
      <div className="md:hidden h-16 bg-zinc-950 border-t border-zinc-800 flex items-center justify-around shrink-0 z-30 pb-safe">
         <button onClick={() => triggerFileInput(mediaInputRef)} className="flex flex-col items-center gap-1 text-zinc-400 active:text-white">
            <div className="p-1.5 rounded-lg bg-zinc-800"><ImageIcon size={20}/></div>
            <span className="text-[10px]">Media</span>
         </button>
         <button onClick={() => triggerFileInput(audioInputRef)} className="flex flex-col items-center gap-1 text-zinc-400 active:text-white">
            <div className="p-1.5 rounded-lg bg-zinc-800"><MusicIcon size={20}/></div>
            <span className="text-[10px]">Audio</span>
         </button>
         <button onClick={handleAddText} className="flex flex-col items-center gap-1 text-zinc-400 active:text-white">
            <div className="p-1.5 rounded-lg bg-zinc-800"><Type size={20}/></div>
            <span className="text-[10px]">Text</span>
         </button>
         <button onClick={handleAddEnding} className="flex flex-col items-center gap-1 text-zinc-400 active:text-white">
            <div className="p-1.5 rounded-lg bg-zinc-800"><Wand2 size={20}/></div>
            <span className="text-[10px]">Ending</span>
         </button>
      </div>

    </div>
  );
};

export default App;
