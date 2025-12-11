
import React from 'react';
import { Clip, TextTrack, AudioTrack, AnimationType } from '../types';
import { Trash2, Type, Sliders, Scissors, Clock, Sparkles, Volume2, Edit3, Monitor, Maximize } from 'lucide-react';
import { formatTime } from '../utils';

interface PropertiesPanelProps {
  selectedId: string | null;
  selectedType: 'clip' | 'text' | 'audio' | null;
  clip: Clip | null;
  text: TextTrack | null;
  audio: AudioTrack | null;
  onUpdateClip: (id: string, updates: Partial<Clip>) => void;
  onUpdateText: (id: string, updates: Partial<TextTrack>) => void;
  onUpdateAudio: (id: string, updates: Partial<AudioTrack>) => void;
  onRemove: (id: string, type: 'clip' | 'text' | 'audio') => void;
  isMobile?: boolean;
}

const PropertiesPanel: React.FC<PropertiesPanelProps> = ({ 
    selectedId,
    selectedType,
    clip, 
    text,
    audio,
    onUpdateClip, 
    onUpdateText,
    onUpdateAudio,
    onRemove,
    isMobile = false
}) => {
  
  if (!selectedId) {
    return (
      <div className={`${isMobile ? 'hidden' : 'w-80'} bg-zinc-900 border-l border-zinc-800 p-6 flex flex-col items-center justify-center text-zinc-500 shrink-0`}>
        <Sliders className="w-12 h-12 mb-4 opacity-50" />
        <p>Select an item to edit</p>
      </div>
    );
  }

  return (
    <div className={`${isMobile ? 'w-full' : 'w-80 border-l border-zinc-800'} bg-zinc-900 flex flex-col overflow-y-auto shrink-0 z-20`}>
      {!isMobile && (
        <div className="p-4 border-b border-zinc-800">
          <h2 className="text-lg font-semibold flex items-center gap-2 capitalize">
            <Sliders size={18} /> {selectedType} Properties
          </h2>
        </div>
      )}

      <div className="p-6 space-y-6">
        
        {/* === CLIP PROPERTIES === */}
        {clip && (
            <>
                {(clip.type === 'video' || clip.type === 'image' || clip.type === 'generated') && (
                    <div className="space-y-3">
                        <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                           <Monitor size={14} /> Screen Fit
                        </label>
                        <div className="bg-zinc-800 p-1 rounded-lg flex text-xs">
                           <button 
                               onClick={() => onUpdateClip(clip.id, { scaleMode: 'fit' })}
                               className={`flex-1 py-2 rounded-md transition-colors ${!clip.scaleMode || clip.scaleMode === 'fit' ? 'bg-blue-600 text-white shadow' : 'text-zinc-400 hover:text-white'}`}
                           >
                               Fit
                           </button>
                           <button 
                               onClick={() => onUpdateClip(clip.id, { scaleMode: 'fill' })}
                               className={`flex-1 py-2 rounded-md transition-colors ${clip.scaleMode === 'fill' ? 'bg-blue-600 text-white shadow' : 'text-zinc-400 hover:text-white'}`}
                           >
                               Fill (Zoom)
                           </button>
                        </div>
                    </div>
                )}

                {/* Volume for Video or Generated */}
                {(clip.type === 'video' || clip.type === 'generated') && (
                  <div className="space-y-3">
                     <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                        <Volume2 size={14} /> Volume
                     </label>
                     <div className="bg-zinc-800 p-3 rounded-lg flex items-center gap-3">
                        <input 
                           type="range"
                           min="0"
                           max="1"
                           step="0.1"
                           value={clip.volume}
                           onChange={(e) => onUpdateClip(clip.id, { volume: parseFloat(e.target.value) })}
                           className="w-full accent-blue-500"
                        />
                        <span className="text-xs w-8 text-right">{(clip.volume * 100).toFixed(0)}%</span>
                     </div>
                  </div>
                )}

                {/* Timing Controls */}
                {(clip.type === 'blank' || clip.type === 'image') ? (
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                       <Clock size={14} /> Duration
                    </label>
                    <div className="bg-zinc-800 p-3 rounded-lg space-y-2">
                       <div className="flex justify-between text-xs mb-1">
                          <span>Seconds</span>
                          <span>{formatTime(clip.trimEnd - clip.trimStart)}</span>
                       </div>
                       <input
                          type="range"
                          min={1}
                          max={30}
                          step={0.5}
                          value={clip.trimEnd - clip.trimStart}
                          onChange={(e) => {
                             const duration = parseFloat(e.target.value);
                             onUpdateClip(clip.id, { trimStart: 0, trimEnd: duration });
                          }}
                          className="w-full accent-blue-500 h-1 bg-zinc-600 rounded-lg appearance-none cursor-pointer"
                       />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                       <Scissors size={14} /> Trim
                    </label>
                    <div className="bg-zinc-800 p-3 rounded-lg space-y-3">
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>Start</span>
                          <span>{formatTime(clip.trimStart)}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={clip.duration}
                          step={0.1}
                          value={clip.trimStart}
                          onChange={(e) => {
                             const newStart = parseFloat(e.target.value);
                             if (newStart < clip.trimEnd) {
                                 onUpdateClip(clip.id, { trimStart: newStart });
                             }
                          }}
                          className="w-full accent-blue-500 h-1 bg-zinc-600 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>End</span>
                          <span>{formatTime(clip.trimEnd)}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={clip.duration}
                          step={0.1}
                          value={clip.trimEnd}
                          onChange={(e) => {
                              const newEnd = parseFloat(e.target.value);
                              if (newEnd > clip.trimStart) {
                                  onUpdateClip(clip.id, { trimEnd: newEnd });
                              }
                          }}
                          className="w-full accent-blue-500 h-1 bg-zinc-600 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                )}
            </>
        )}

        {/* === AUDIO PROPERTIES === */}
        {audio && (
           <>
             <div className="space-y-3">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                   <Volume2 size={14} /> Audio Volume
                </label>
                <div className="bg-zinc-800 p-3 rounded-lg flex items-center gap-3">
                   <input 
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      value={audio.volume}
                      onChange={(e) => onUpdateAudio(audio.id, { volume: parseFloat(e.target.value) })}
                      className="w-full accent-green-500"
                   />
                   <span className="text-xs w-8 text-right">{(audio.volume * 100).toFixed(0)}%</span>
                </div>
             </div>

             <div className="space-y-3">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                   <Scissors size={14} /> Trim Audio
                </label>
                <div className="bg-zinc-800 p-3 rounded-lg space-y-3">
                    <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>Trim Start</span>
                          <span>{formatTime(audio.trimStart)}</span>
                        </div>
                        <input 
                          type="range"
                          min="0"
                          max={audio.totalDuration}
                          step="0.1"
                          value={audio.trimStart}
                          onChange={(e) => {
                              const newStart = parseFloat(e.target.value);
                              if (newStart < audio.trimEnd) {
                                  onUpdateAudio(audio.id, { trimStart: newStart });
                              }
                          }}
                          className="w-full accent-green-500 h-1 bg-zinc-600 rounded-lg appearance-none cursor-pointer"
                        />
                    </div>
                    <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>Trim End</span>
                          <span>{formatTime(audio.trimEnd)}</span>
                        </div>
                        <input 
                          type="range"
                          min={0}
                          max={audio.totalDuration}
                          step="0.1"
                          value={audio.trimEnd}
                          onChange={(e) => {
                              const newEnd = parseFloat(e.target.value);
                              if (newEnd > audio.trimStart) {
                                  onUpdateAudio(audio.id, { trimEnd: newEnd });
                              }
                          }}
                          className="w-full accent-green-500 h-1 bg-zinc-600 rounded-lg appearance-none cursor-pointer"
                        />
                    </div>
                    <p className="text-[10px] text-zinc-500 mt-2">
                      Duration: {formatTime(audio.trimEnd - audio.trimStart)}
                    </p>
                </div>
             </div>
           </>
        )}

        {/* === TEXT PROPERTIES === */}
        {text && (
            <>
                <div className="space-y-3">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                    <Edit3 size={14} /> Content
                  </label>
                  <div className="bg-zinc-800 p-3 rounded-lg">
                    <input
                      type="text"
                      value={text.content}
                      onChange={(e) => onUpdateText(text.id, { content: e.target.value })}
                      placeholder="Enter text..."
                      className="w-full bg-zinc-700 border border-zinc-600 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                    <Type size={14} /> Style
                  </label>
                  <div className="bg-zinc-800 p-3 rounded-lg space-y-3">
                    <div className="flex gap-2">
                        <div className="flex-1">
                            <label className="text-[10px] text-zinc-500 mb-1 block">Y Position</label>
                            <input 
                                type="range" 
                                min="0" max="100" 
                                value={text.y}
                                onChange={(e) => onUpdateText(text.id, { y: parseInt(e.target.value) })}
                                className="w-full accent-purple-500 h-1"
                            />
                        </div>
                        <div className="flex-1">
                             <label className="text-[10px] text-zinc-500 mb-1 block">Size</label>
                             <input 
                                type="range" 
                                min="20" max="200" 
                                value={text.fontSize}
                                onChange={(e) => onUpdateText(text.id, { fontSize: parseInt(e.target.value) })}
                                className="w-full accent-purple-500 h-1"
                            />
                        </div>
                    </div>
                    <div className="flex gap-2 items-center">
                       <label className="text-[10px] text-zinc-500">Color</label>
                       <input 
                          type="color" 
                          value={text.color}
                          onChange={(e) => onUpdateText(text.id, { color: e.target.value })}
                          className="bg-transparent border-0 w-8 h-8 cursor-pointer"
                       />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                        <Sparkles size={14} /> Animation
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                        {(['none', 'fade', 'typewriter', 'slide_up', 'scale_up'] as AnimationType[]).map(anim => (
                            <button
                                key={anim}
                                onClick={() => onUpdateText(text.id, { animation: anim })}
                                className={`px-2 py-2 text-xs rounded border transition-colors capitalize ${
                                    text.animation === anim 
                                    ? 'bg-purple-600 border-purple-500 text-white' 
                                    : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:bg-zinc-700'
                                }`}
                            >
                                {anim.replace('_', ' ')}
                            </button>
                        ))}
                    </div>
                </div>
            </>
        )}

        {/* Actions */}
        <div className="pt-4 border-t border-zinc-800">
          <button
            onClick={() => onRemove(selectedId, selectedType as any)}
            className="w-full flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 py-3 rounded-lg transition-colors text-sm font-medium"
          >
            <Trash2 size={16} /> Delete {selectedType}
          </button>
        </div>
        
        {/* Spacer for bottom bar on mobile */}
        {isMobile && <div className="h-16" />}
      </div>
    </div>
  );
};

export default PropertiesPanel;
