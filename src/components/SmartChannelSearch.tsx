import React, { useState, useRef } from 'react';
import { Sparkles, Image as ImageIcon, FileAudio, Search, RefreshCw, Play, Radio, X } from 'lucide-react';

export interface SemanticMatchResult {
  id: string;
  sourceType: 'live_channel' | 'curated_playlist';
  title: string;
  subtitle: string;
  genre: string;
  platform: string;
  description: string;
  similarityScore: number;
  payload: {
    channelId?: number;
    playlistId?: string;
    embedUrl?: string;
    activeListenerCount?: number;
  };
}

interface SmartChannelSearchProps {
  onSelectChannelId?: (channelId: number) => void;
  onSelectPlaylistId?: (playlistId: string) => void;
}

export const SmartChannelSearch: React.FC<SmartChannelSearchProps> = ({
  onSelectChannelId,
  onSelectPlaylistId,
}) => {
  const [queryText, setQueryText] = useState('');
  const [imageFile, setImageFile] = useState<{ name: string; base64: string; mimeType: string } | null>(null);
  const [audioFile, setAudioFile] = useState<{ name: string; base64: string; mimeType: string } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SemanticMatchResult[] | null>(null);
  const [dimensions, setDimensions] = useState<number | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = typeof reader.result === 'string' ? reader.result : '';
        const encoded = res.split(',')[1];
        if (!encoded) reject(new Error('Unable to read selected file.'));
        else resolve(encoded);
      };
      reader.onerror = () => reject(new Error('File read error.'));
      reader.readAsDataURL(file);
    });

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const base64 = await fileToBase64(file);
      setImageFile({ name: file.name, base64, mimeType: file.type || 'image/png' });
      setError(null);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAudioPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const base64 = await fileToBase64(file);
      setAudioFile({ name: file.name, base64, mimeType: file.type || 'audio/mp3' });
      setError(null);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const runSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!queryText.trim() && !imageFile && !audioFile) {
      setError('Enter a vibe/genre description, upload cover art, or attach an audio clip.');
      return;
    }

    try {
      setIsSearching(true);
      setError(null);
      const res = await fetch('/api/search/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queryText: queryText.trim() || undefined,
          imageBase64: imageFile?.base64,
          imageMimeType: imageFile?.mimeType,
          audioBase64: audioFile?.base64,
          audioMimeType: audioFile?.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Smart search failed.');
      }
      setResults(Array.isArray(data.results) ? data.results : []);
      setDimensions(data.modalDimensions || null);
    } catch (err: any) {
      setError(err.message || 'Smart Search & Match failed.');
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0b101d] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold font-cinzel text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>Smart Channel &amp; Playlist Match</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Match nearby live channels and playlists by mood text, album cover image, or audio clip using semantic embeddings.
          </p>
        </div>
        {dimensions && (
          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
            {dimensions}-dim cosine ranking
          </span>
        )}
      </div>

      <form onSubmit={runSearch} className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Describe a vibe, genre, or scene (e.g. chill late-night coding lo-fi, upbeat afro-tech)..."
              className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              onChange={handleImagePick}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title="Match by cover art or mood photo"
            >
              <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
              <span>Image</span>
            </button>

            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              onChange={handleAudioPick}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              className="px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title="Match by audio clip"
            >
              <FileAudio className="w-3.5 h-3.5 text-cyan-400" />
              <span>Audio</span>
            </button>

            <button
              type="submit"
              disabled={isSearching}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 cursor-pointer"
            >
              {isSearching ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>{isSearching ? 'Matching...' : 'Match'}</span>
            </button>
          </div>
        </div>

        {(imageFile || audioFile) && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 font-mono">
            {imageFile && (
              <span className="inline-flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1">
                <ImageIcon className="w-3 h-3 text-amber-400" />
                <span className="truncate max-w-[180px]">{imageFile.name}</span>
                <button
                  type="button"
                  onClick={() => setImageFile(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {audioFile && (
              <span className="inline-flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1">
                <FileAudio className="w-3 h-3 text-cyan-400" />
                <span className="truncate max-w-[180px]">{audioFile.name}</span>
                <button
                  type="button"
                  onClick={() => setAudioFile(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        )}
      </form>

      {error && (
        <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs">
          {error}
        </div>
      )}

      {results && (
        <div className="space-y-2 pt-1">
          {results.length === 0 ? (
            <div className="text-xs text-slate-500 py-3">
              No matching channels or playlists found for that query.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {results.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-emerald-500/40 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1">
                      <span className="truncate">
                        {item.sourceType === 'live_channel' ? 'Live Channel' : 'Curated List'} ·{' '}
                        {item.platform === 'youtube_music' ? 'YT Music' : 'Spotify'}
                      </span>
                      <span className="text-emerald-400 font-semibold tabular-nums shrink-0">
                        {item.similarityScore}% match
                      </span>
                    </div>
                    <h4 className="text-xs font-semibold text-white line-clamp-1">{item.title}</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{item.subtitle}</p>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{item.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (item.sourceType === 'live_channel' && item.payload.channelId && onSelectChannelId) {
                        onSelectChannelId(item.payload.channelId);
                      } else if (item.payload.playlistId && onSelectPlaylistId) {
                        onSelectPlaylistId(item.payload.playlistId);
                      }
                    }}
                    className="w-full py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {item.sourceType === 'live_channel' ? (
                      <>
                        <Radio className="w-3.5 h-3.5" />
                        <span>Tune In</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Play Playlist</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
