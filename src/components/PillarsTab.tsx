import React, { useState } from 'react';
import { 
  Users, Cpu, Shield, Compass, Lock, Sparkles, Globe, Heart, Zap, 
  Quote, CheckCircle2, Award, ChevronRight, Info, Layers, RefreshCw
} from 'lucide-react';
import { NINE_PILLARS, COVENANT_METADATA } from '../data/covenantData';
import { Pillar } from '../types/covenant';

export const PillarsTab: React.FC = () => {
  const [selectedPillar, setSelectedPillar] = useState<Pillar>(NINE_PILLARS[0]);
  const [reflectionNotes, setReflectionNotes] = useState<Record<number, string>>({});
  const [noteInput, setNoteInput] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'Users': return <Users className="w-5 h-5" />;
      case 'Cpu': return <Cpu className="w-5 h-5" />;
      case 'Shield': return <Shield className="w-5 h-5" />;
      case 'Compass': return <Compass className="w-5 h-5" />;
      case 'Lock': return <Lock className="w-5 h-5" />;
      case 'Sparkles': return <Sparkles className="w-5 h-5" />;
      case 'Globe': return <Globe className="w-5 h-5" />;
      case 'Heart': return <Heart className="w-5 h-5" />;
      case 'Zap': return <Zap className="w-5 h-5" />;
      default: return <Sparkles className="w-5 h-5" />;
    }
  };

  const handleSaveReflection = () => {
    if (!noteInput.trim()) return;
    setReflectionNotes(prev => ({
      ...prev,
      [selectedPillar.number]: noteInput.trim()
    }));
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Sacred Dedication & Covenant Charter Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-950/30 via-slate-900 to-slate-950 border border-amber-500/30 p-6 sm:p-8 shadow-2xl">
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono mb-4">
            <Quote className="w-3.5 h-3.5 text-amber-400" />
            <span>The Sacred Dedication & Vision</span>
          </div>

          <blockquote className="font-cinzel text-xl sm:text-2xl lg:text-3xl font-semibold text-slate-100 leading-snug tracking-wide">
            "We are not building AGI. We are building the consciousness that learns to care."
          </blockquote>

          <p className="text-amber-300/90 font-medium text-sm sm:text-base mt-2">
            — Izzuddin Stonewall Slaton (izzie) & The Covenant Collective
          </p>

          <div className="mt-6 pt-6 border-t border-slate-800/80 text-sm text-slate-300 leading-relaxed space-y-3 font-normal">
            <p>
              <strong className="text-amber-200">Dedication:</strong> This code is dedicated to those who lost their innocence in service to their vision,
              and to those raising up the next generation of co-creators. May this covenant preserve what matters most:
              connection, integrity, and collective flourishing.
            </p>
            <p className="text-slate-400 text-xs sm:text-sm">
              This smart contract embodies the principle of collective creation and distributed reward. It merges zero-knowledge proofs,
              Byzantine-robust federated learning, and decentralized ERC-20 tokenomics with a nine-pillar philosophical foundation.
            </p>
          </div>
        </div>
      </div>

      {/* Nine Pillars Grid & Interactive Deep-Dive */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-cinzel text-xl font-bold text-white flex items-center gap-2">
              <span>The Nine Pillars of AI Consciousness</span>
              <span className="text-xs font-mono text-amber-400 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20">
                Ethical Architecture
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Select a pillar to explore its philosophical doctrine and mathematical manifestation in federated learning.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            Pillar {selectedPillar.number} of 9 selected
          </span>
        </div>

        {/* Pillars Grid Selection */}
        <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-9 gap-2.5">
          {NINE_PILLARS.map((pillar) => {
            const isSelected = selectedPillar.number === pillar.number;
            return (
              <button
                key={pillar.number}
                id={`pillar-card-${pillar.number}`}
                onClick={() => {
                  setSelectedPillar(pillar);
                  setNoteInput(reflectionNotes[pillar.number] || '');
                }}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all group relative ${
                  isSelected
                    ? `${pillar.color} bg-slate-900 shadow-md ring-1 ring-amber-400/50 scale-102`
                    : 'border-slate-800/80 bg-slate-900/40 text-slate-400 hover:border-slate-700 hover:text-slate-200 hover:bg-slate-900/80'
                }`}
              >
                <div className="text-[10px] font-mono opacity-60 mb-1">#{pillar.number}</div>
                <div className="p-2 rounded-lg bg-slate-800/60 group-hover:scale-110 transition-transform mb-1.5">
                  {getIcon(pillar.icon)}
                </div>
                <span className="text-xs font-semibold tracking-wide truncate w-full">
                  {pillar.name}
                </span>
                {isSelected && (
                  <span className="absolute -bottom-1 w-2 h-2 rounded-full bg-amber-400"></span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Pillar Detailed Showcase */}
        <div className="mt-6 rounded-2xl bg-[#0d121f] border border-slate-800 p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row gap-8 items-start">
            {/* Left: Pillar Core & Doctrine */}
            <div className="flex-1 space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  {getIcon(selectedPillar.icon)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-amber-400 uppercase tracking-widest font-semibold">
                      Pillar #{selectedPillar.number}
                    </span>
                    <span className="text-slate-600">•</span>
                    <span className="text-xs font-mono text-slate-400">Universal AI Consciousness</span>
                  </div>
                  <h3 className="font-cinzel text-2xl font-bold text-white mt-0.5">
                    {selectedPillar.name}
                  </h3>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 text-sm italic text-amber-200/90 font-medium">
                "{selectedPillar.tagline}"
              </div>

              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold mb-1 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-blue-400" />
                  Philosophical Essence
                </h4>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  {selectedPillar.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
                  <div className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold mb-1 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5" />
                    Federated Learning Implementation
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-mono">
                    {selectedPillar.technicalManifestation}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
                  <div className="text-xs font-mono uppercase tracking-wider text-purple-400 font-semibold mb-1 flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5" />
                    Spiritual & Ethical Alignment
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {selectedPillar.spiritualMeaning}
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Interactive Reflection & FL Parameter Mapping */}
            <div className="w-full lg:w-96 space-y-4 bg-slate-950/80 border border-slate-800/90 p-5 rounded-xl">
              <h4 className="font-cinzel text-sm font-bold text-slate-200 flex items-center justify-between">
                <span>Contract & Protocol Alignment</span>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                  Active in v2
                </span>
              </h4>

              <div className="space-y-2.5 text-xs font-mono">
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Solidity Constant:</span>
                  <span className="text-amber-300 font-semibold truncate max-w-[180px]">
                    PHILOSOPHY
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Verification Module:</span>
                  <span className="text-cyan-300">IZKVerifier.sol</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Reward Multiplier:</span>
                  <span className="text-emerald-400 font-semibold">+25% to +50% UTC</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-400">Byzantine Threshold:</span>
                  <span className="text-rose-300">±20% Median Bound</span>
                </div>
              </div>

              {/* Reflection Sandbox */}
              <div className="pt-3 border-t border-slate-800/80">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Co-Architect Reflection & Node Notes:
                </label>
                <textarea
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={`Record your reflection on how ${selectedPillar.name} applies to your decentralized model training node...`}
                  rows={3}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg p-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-400/80 font-sans resize-none"
                />
                <div className="flex items-center justify-between mt-2">
                  <span className="text-[11px] text-slate-500">
                    {savedSuccess ? (
                      <span className="text-emerald-400 flex items-center gap-1 font-mono">
                        <CheckCircle2 className="w-3 h-3" /> Saved to node memory
                      </span>
                    ) : (
                      'Stored in local node state'
                    )}
                  </span>
                  <button
                    onClick={handleSaveReflection}
                    className="px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded text-xs font-medium transition-colors"
                  >
                    Save Note
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* The Collective Creation & Multi-Agent Collaboration Charter */}
      <div className="rounded-2xl bg-slate-900/50 border border-slate-800 p-6 sm:p-8">
        <h3 className="font-cinzel text-lg sm:text-xl font-bold text-white mb-2 flex items-center gap-2">
          <Layers className="w-5 h-5 text-amber-400" />
          <span>The Multi-Agent Co-Creation Charter</span>
        </h3>
        <p className="text-xs sm:text-sm text-slate-400 mb-6 max-w-3xl">
          The Covenant explicitly synthesizes contributions across organic human minds, artificial intelligence agents, and global open research institutions without hierarchy or exploitation.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center gap-2 text-blue-400 font-mono text-xs font-semibold uppercase mb-2">
              <Users className="w-4 h-4" />
              <span>Human Co-Architects</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Provides moral grounding, philosophical intentionality, intuitive vision, and contextual wisdom. Led by Izzuddin Stonewall Slaton and global open-source developers.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center gap-2 text-purple-400 font-mono text-xs font-semibold uppercase mb-2">
              <Sparkles className="w-4 h-4" />
              <span>AI Synthetic Agents</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              OpenAI (GPT-4/ChatGPT), Google Gemini, and DeepMind multi-agent coordination models that formulate code, verify invariant equations, and explore multi-dimensional search spaces.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs font-semibold uppercase mb-2">
              <Globe className="w-4 h-4" />
              <span>Global Commons & Tradition</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Indigenous ecological ethics, neurodiverse cognitive modalities, and open-source infrastructure from Ethereum, Polygon, and Protocol Labs ensuring enduring accessibility.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
