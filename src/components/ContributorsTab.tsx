import React, { useState, useMemo } from 'react';
import { 
  Users, Sparkles, Globe, Shield, Cpu, Lock, ExternalLink, 
  Search, Filter, Plus, CheckCircle2, Award, Heart, BookOpen
} from 'lucide-react';
import { Contributor, ContractEvent } from '../types/covenant';

interface ContributorsTabProps {
  contributors: Contributor[];
  onRegisterContributor: (newContributor: Contributor) => void;
  onAddEvent: (event: ContractEvent) => void;
}

export const ContributorsTab: React.FC<ContributorsTabProps> = ({
  contributors,
  onRegisterContributor,
  onAddEvent
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [org, setOrg] = useState('');
  const [contribution, setContribution] = useState('');
  const [url, setUrl] = useState('');
  const [isHuman, setIsHuman] = useState(true);
  const [isAI, setIsAI] = useState(false);
  const [isOrg, setIsOrg] = useState(false);
  const [category, setCategory] = useState<Contributor['category']>('community');

  const filteredContributors = useMemo(() => {
    return contributors.filter(c => {
      const matchesSearch = 
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.organization.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.contribution.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesCategory = 
        selectedCategory === 'all' || c.category === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [contributors, searchQuery, selectedCategory]);

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contribution.trim()) return;

    const newContrib: Contributor = {
      id: 'custom-' + Date.now(),
      name: name.trim(),
      organization: org.trim() || 'Independent',
      contribution: contribution.trim(),
      url: url.trim() || 'https://github.com',
      isHuman,
      isAI,
      isOrganization: isOrg,
      category
    };

    onRegisterContributor(newContrib);

    // Emit smart contract event
    onAddEvent({
      id: 'evt-' + Date.now(),
      name: 'GlobalContributorRegistered',
      blockNumber: 19842100 + contributors.length,
      txHash: '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join(''),
      timestamp: Math.floor(Date.now() / 1000),
      details: {
        name: newContrib.name,
        organization: newContrib.organization,
        contribution: newContrib.contribution
      }
    });

    setName('');
    setOrg('');
    setContribution('');
    setUrl('');
    setIsRegisterOpen(false);
  };

  const getCategoryBadge = (cat: string) => {
    switch (cat) {
      case 'core': return { label: 'Core Architect', color: 'bg-amber-500/10 text-amber-300 border-amber-500/30' };
      case 'ai': return { label: 'AI Synthetic Agent', color: 'bg-purple-500/10 text-purple-300 border-purple-500/30' };
      case 'fl_research': return { label: 'FL Research', color: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' };
      case 'cryptography': return { label: 'Cryptography & ZK', color: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30' };
      case 'infrastructure': return { label: 'Blockchain & Infra', color: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30' };
      case 'community': return { label: 'Global Community', color: 'bg-rose-500/10 text-rose-300 border-rose-500/30' };
      default: return { label: 'Contributor', color: 'bg-slate-800 text-slate-300 border-slate-700' };
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header & Vision */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <span>Global Contributors & Acknowledgments</span>
            <span className="text-xs font-mono text-blue-400 px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20">
              Immutable Registry
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Honoring every human thinker, AI model, open research institution, and grassroots community that co-created this covenant.
          </p>
        </div>

        <button
          onClick={() => setIsRegisterOpen(true)}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs sm:text-sm font-medium transition-all shadow-lg shadow-blue-900/20 flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Register Contributor</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-2xl bg-[#0d121f] border border-slate-800 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by contributor, organization, or research topic..."
              className="w-full bg-slate-900 border border-slate-700/80 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-400"
            />
          </div>

          <div className="text-xs font-mono text-slate-400 self-end sm:self-auto">
            Showing {filteredContributors.length} of {contributors.length}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 text-xs">
          {[
            { id: 'all', label: 'All Registrants' },
            { id: 'core', label: 'Core Architects' },
            { id: 'ai', label: 'AI Agents' },
            { id: 'fl_research', label: 'FL Research' },
            { id: 'cryptography', label: 'Cryptography & ZK' },
            { id: 'infrastructure', label: 'Blockchain & Infra' },
            { id: 'community', label: 'Global Community' }
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1 rounded-lg transition-all whitespace-nowrap font-medium text-xs ${
                selectedCategory === cat.id
                  ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-900/60 hover:bg-slate-800 border border-slate-800/80'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Contributors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredContributors.map((contributor) => {
          const catInfo = getCategoryBadge(contributor.category);
          return (
            <div
              key={contributor.id}
              className="rounded-xl bg-[#0d121f]/90 border border-slate-800/80 p-5 flex flex-col justify-between hover:border-slate-700 transition-all group hover:bg-[#111728]"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border font-medium ${catInfo.color}`}>
                    {catInfo.label}
                  </span>

                  <div className="flex items-center gap-1">
                    {contributor.isHuman && (
                      <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 text-[10px] font-mono" title="Human Creator">
                        Human
                      </span>
                    )}
                    {contributor.isAI && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 text-[10px] font-mono" title="AI Agent">
                        AI
                      </span>
                    )}
                    {contributor.isOrganization && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-mono" title="Organization">
                        Org
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="font-cinzel text-base font-bold text-white group-hover:text-amber-300 transition-colors">
                    {contributor.name}
                  </h3>
                  <div className="text-xs text-slate-400 font-mono mt-0.5">
                    {contributor.organization}
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {contributor.contribution}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between">
                <span className="text-[10px] font-mono text-slate-500">
                  Verified On-Chain
                </span>
                {contributor.url && (
                  <a
                    href={contributor.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 font-mono transition-colors"
                  >
                    <span>View Project</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Registration Modal */}
      {isRegisterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#0f1422] border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-cinzel text-lg font-bold text-white">
                Register Global Contributor
              </h3>
              <button
                onClick={() => setIsRegisterOpen(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRegister} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Contributor / Team Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. UC Berkeley Federated Learning Lab"
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Affiliation / Organization</label>
                <input
                  type="text"
                  value={org}
                  onChange={(e) => setOrg(e.target.value)}
                  placeholder="e.g. University of California, Berkeley"
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Contribution Description</label>
                <textarea
                  required
                  rows={2}
                  value={contribution}
                  onChange={(e) => setContribution(e.target.value)}
                  placeholder="e.g. FedAvg optimization algorithms, non-IID statistical robustness..."
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-400 resize-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Reference URL (GitHub / Paper / Site)</label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-400"
                >
                  <option value="core">Core Architect</option>
                  <option value="ai">AI Synthetic Agent</option>
                  <option value="fl_research">Federated Learning Research</option>
                  <option value="cryptography">Cryptography & Zero-Knowledge</option>
                  <option value="infrastructure">Blockchain & Infrastructure</option>
                  <option value="community">Global Community</option>
                </select>
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isHuman}
                    onChange={(e) => setIsHuman(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-blue-500"
                  />
                  <span className="text-slate-300">Human</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAI}
                    onChange={(e) => setIsAI(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-purple-500"
                  />
                  <span className="text-slate-300">AI</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isOrg}
                    onChange={(e) => setIsOrg(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-emerald-500"
                  />
                  <span className="text-slate-300">Organization</span>
                </label>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRegisterOpen(false)}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                >
                  Register On-Chain
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
