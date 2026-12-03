import React, { useState } from 'react';
import { 
  Terminal, Play, RefreshCw, ExternalLink, Copy, Check, Shield, 
  Cpu, Award, Sliders, ArrowUpRight, CheckCircle2, ChevronRight,
  Code2, Sparkles, FileText, Share2, Layers
} from 'lucide-react';
import { COLAB_METADATA, COLAB_NOTEBOOK_CELLS, NotebookCell } from '../data/colabSimulationData';
import { Contribution, ContractEvent } from '../types/covenant';
import { ColabSimulationChart } from './ColabSimulationChart';

interface ColabSimulationSuiteProps {
  onAddContribution?: (contribution: Contribution) => void;
  onAddEvent?: (event: ContractEvent) => void;
  onNavigateToRound?: () => void;
}

export const ColabSimulationSuite: React.FC<ColabSimulationSuiteProps> = ({
  onAddContribution,
  onAddEvent,
  onNavigateToRound
}) => {
  // Active Notebook Cell Tab
  const [selectedCellId, setSelectedCellId] = useState<string>(COLAB_NOTEBOOK_CELLS[0].id);
  const [copiedCellId, setCopiedCellId] = useState<string | null>(null);

  // Interactive Simulation Parameters
  const [nodeCount, setNodeCount] = useState<number>(18);
  const [baseAccuracyPct, setBaseAccuracyPct] = useState<number>(95.2);
  const [dpEpsilon, setDpEpsilon] = useState<number>(1.2);
  const [outlierRatePct, setOutlierRatePct] = useState<number>(5.5);
  const [baseRewardUtc, setBaseRewardUtc] = useState<number>(100);

  // Simulation execution state
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationResults, setSimulationResults] = useState<{
    totalMinted: number;
    exactTotalMinted: number;
    exactRewardPerNode: number;
    rewardMultiplier: number;
    totalSlashed: number;
    medianAccuracy: number;
    validNodes: number;
    slashedNodes: number;
    merkleRoot: string;
    generatedBatchHash: string;
    timestamp: number;
  } | null>(null);

  // Export / Submit to Round 4 state
  const [isSubmittingToRound4, setIsSubmittingToRound4] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const activeCell = COLAB_NOTEBOOK_CELLS.find(c => c.id === selectedCellId) || COLAB_NOTEBOOK_CELLS[0];

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCellId(id);
    setTimeout(() => setCopiedCellId(null), 2000);
  };

  const handleRunSimulation = () => {
    setIsSimulating(true);
    setSubmitSuccess(null);

    setTimeout(() => {
      const estimatedSlashedCount = Math.round((outlierRatePct / 100) * nodeCount);
      const validCount = Math.max(1, nodeCount - estimatedSlashedCount);
      
      // Dynamic multiplier from formula
      const accScore = (baseAccuracyPct / 100) * 0.35;
      const lossScore = 0.22;
      const volScore = 0.18;
      const dpScore = Math.min(0.2, (1.5 / Math.max(0.1, dpEpsilon)) * 0.10);
      const mult = accScore + lossScore + volScore + dpScore + 0.10;
      const exactRewardPerNode = Number((baseRewardUtc * mult).toFixed(4));
      const rewardPerNode = Math.round(exactRewardPerNode);

      const exactTotalMinted = Number((validCount * exactRewardPerNode).toFixed(4));
      const totalMinted = validCount * rewardPerNode;
      const totalSlashed = estimatedSlashedCount * 1000;
      const merkleRoot = '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
      const batchHash = 'Qm' + Array.from({ length: 44 }, () => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[Math.floor(Math.random() * 62)]).join('');

      setSimulationResults({
        totalMinted,
        exactTotalMinted,
        exactRewardPerNode,
        rewardMultiplier: Number(mult.toFixed(4)),
        totalSlashed,
        medianAccuracy: baseAccuracyPct,
        validNodes: validCount,
        slashedNodes: estimatedSlashedCount,
        merkleRoot,
        generatedBatchHash: batchHash,
        timestamp: Date.now()
      });
      setIsSimulating(false);
    }, 550);
  };

  const handleSubmitToRound4 = () => {
    if (!simulationResults) return;

    setIsSubmittingToRound4(true);
    setTimeout(() => {
      const newContribution: Contribution = {
        participant: '0x8B32E87aB372B53833446001099238e833f44383', // Primary user node
        roundId: 4,
        trainingDataHash: simulationResults.generatedBatchHash,
        trainingSteps: 1250,
        modelAccuracy: Math.round(simulationResults.medianAccuracy * 100),
        zkProof: simulationResults.merkleRoot,
        attestationProof: 'HardwareEnclave-Verified-GoogleColab-Python3',
        verified: true,
        rewardAmount: Math.round(simulationResults.totalMinted / Math.max(1, simulationResults.validNodes)),
        timestamp: Math.floor(Date.now() / 1000),
        infrastructureProvider: 'Decentralized Node',
        isPrivacyPreserving: dpEpsilon <= 1.5,
        githubHandle: '2298741867',
        isOutlier: false,
        slashed: false,
        updateSizeBytes: 15400000,
        parameterCount: 14200000,
        localSampleCount: 36000,
        localEpochs: 4,
        lossReductionDelta: 1350,
        cosineSimilarityBps: 9810,
        privacyEpsilonBps: Math.round(dpEpsilon * 100)
      };

      if (onAddContribution) {
        onAddContribution(newContribution);
      }

      if (onAddEvent) {
        onAddEvent({
          id: 'evt-colab-' + Date.now(),
          name: 'ColabSimulationBatchSubmitted',
          blockNumber: 19842152,
          txHash: '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
          timestamp: Math.floor(Date.now() / 1000),
          details: {
            roundId: 4,
            nodesAggregated: simulationResults.validNodes,
            merkleRoot: simulationResults.merkleRoot,
            source: 'Google Colab Notebook (1ikiDQK3pm33sh2JMpaybD4syF1l2q9KG)',
            accuracy: `${simulationResults.medianAccuracy}%`
          }
        });
      }

      setIsSubmittingToRound4(false);
      setSubmitSuccess(`Simulated gradients & Merkle root successfully exported to Federated Round 4 (+${newContribution.rewardAmount} UTC)!`);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner with Direct Colab Button */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-950/30 via-slate-900 to-[#0d121f] border border-amber-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <Code2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-cinzel text-base sm:text-lg font-bold text-white">
                Google Colab Research Integration
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Drive ID: 1ikiDQK3...1l2q9KG
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>Verified Author: izzie</span>
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Live Python simulation of the <strong className="text-white">FederatedRewardsV2.sol</strong> smart contract, Byzantine Trimmed Median bounds, and UTC token distribution proofs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <a
            href={COLAB_METADATA.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs transition-all shadow-lg shadow-amber-900/30 flex items-center gap-2"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Open in Google Colab</span>
          </a>

          <a
            href="https://github.com/2298741867/universal-ai-consciousness-covenant"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono border border-slate-700 transition-all flex items-center gap-1.5"
          >
            <span>GitHub Repo</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
          </a>
        </div>
      </div>

      {/* Real-time Outcomes Visualization (Recharts Token Distribution vs Round Iteration) */}
      <ColabSimulationChart
        currentSimResult={simulationResults}
        baseReward={baseRewardUtc}
        nodeCount={nodeCount}
        baseAccuracyPct={baseAccuracyPct}
        dpEpsilon={dpEpsilon}
        outlierRatePct={outlierRatePct}
      />

      {/* Main Grid: Parameters & Live Simulation on Left, Code Cells on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Interactive Simulation Sliders & Results */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-[#0d121f] border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="font-cinzel text-sm font-bold text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-400" />
                <span>Simulation Parameter Sliders</span>
              </h4>
              <span className="text-[10px] font-mono text-slate-400">Web3.py Params</span>
            </div>

            <div className="space-y-3.5 text-xs font-mono">
              {/* Participant Node Count */}
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Participant Node Count:</span>
                  <strong className="text-amber-400">{nodeCount} Nodes</strong>
                </div>
                <input
                  type="range"
                  min="5"
                  max="50"
                  step="1"
                  value={nodeCount}
                  onChange={(e) => setNodeCount(Number(e.target.value))}
                  className="w-full accent-amber-500 bg-slate-800 h-1.5 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Base Model Accuracy */}
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Simulated Model Accuracy:</span>
                  <strong className="text-emerald-400">{baseAccuracyPct.toFixed(1)}%</strong>
                </div>
                <input
                  type="range"
                  min="80"
                  max="99"
                  step="0.1"
                  value={baseAccuracyPct}
                  onChange={(e) => setBaseAccuracyPct(Number(e.target.value))}
                  className="w-full accent-emerald-500 bg-slate-800 h-1.5 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Differential Privacy Epsilon */}
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>DP Epsilon Budget (ε):</span>
                  <strong className="text-purple-400">ε = {dpEpsilon.toFixed(1)} {dpEpsilon <= 1.5 ? '(High Privacy)' : '(Standard)'}</strong>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="4.0"
                  step="0.1"
                  value={dpEpsilon}
                  onChange={(e) => setDpEpsilon(Number(e.target.value))}
                  className="w-full accent-purple-500 bg-slate-800 h-1.5 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Byzantine Outlier Rate */}
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Byzantine Adversary Rate:</span>
                  <strong className="text-rose-400">{outlierRatePct.toFixed(1)}% ({Math.round((outlierRatePct / 100) * nodeCount)} Outliers)</strong>
                </div>
                <input
                  type="range"
                  min="0"
                  max="25"
                  step="0.5"
                  value={outlierRatePct}
                  onChange={(e) => setOutlierRatePct(Number(e.target.value))}
                  className="w-full accent-rose-500 bg-slate-800 h-1.5 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Base Round Reward */}
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>Base Reward per Node:</span>
                  <strong className="text-blue-400">{baseRewardUtc} UTC</strong>
                </div>
                <input
                  type="range"
                  min="50"
                  max="250"
                  step="10"
                  value={baseRewardUtc}
                  onChange={(e) => setBaseRewardUtc(Number(e.target.value))}
                  className="w-full accent-blue-500 bg-slate-800 h-1.5 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            </div>

            {/* Run Button */}
            <button
              onClick={handleRunSimulation}
              disabled={isSimulating}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-slate-950 font-bold text-xs transition-all shadow-md shadow-amber-900/30 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSimulating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Executing Colab Python Kernel...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-slate-950" />
                  <span>Run Colab Simulation</span>
                </>
              )}
            </button>
          </div>

          {/* Simulation Output Card */}
          {simulationResults ? (
            <div className="rounded-2xl bg-[#0d121f] border border-emerald-500/40 p-5 space-y-4 shadow-xl animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="font-bold text-xs text-white uppercase tracking-wider font-mono">
                    Simulation Output Results
                  </span>
                </div>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                  Status: Success
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">Total Minted</span>
                  <span className="font-bold text-emerald-400">{simulationResults.totalMinted.toLocaleString()} UTC</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">Byzantine Slashed</span>
                  <span className="font-bold text-rose-400">-{simulationResults.totalSlashed.toLocaleString()} UTC</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">Honest Nodes</span>
                  <span className="font-bold text-slate-200">{simulationResults.validNodes} verified</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">Slashed Outliers</span>
                  <span className="font-bold text-amber-400">{simulationResults.slashedNodes} penalized</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] font-mono space-y-1">
                <div className="text-slate-400 flex items-center justify-between">
                  <span>Merkle Root:</span>
                  <span className="text-cyan-300 truncate max-w-[170px]">{simulationResults.merkleRoot}</span>
                </div>
                <div className="text-slate-400 flex items-center justify-between">
                  <span>Batch IPFS Hash:</span>
                  <span className="text-purple-300 truncate max-w-[170px]">{simulationResults.generatedBatchHash}</span>
                </div>
              </div>

              {/* Submit to Federated Round 4 */}
              <button
                onClick={handleSubmitToRound4}
                disabled={isSubmittingToRound4}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all shadow-lg shadow-emerald-900/30 flex items-center justify-center gap-2"
              >
                {isSubmittingToRound4 ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Submitting to Round 4...</span>
                  </>
                ) : (
                  <>
                    <Award className="w-4 h-4" />
                    <span>Submit Weights to Federated Round 4</span>
                  </>
                )}
              </button>

              {submitSuccess && (
                <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs font-mono flex items-center justify-between">
                  <span>{submitSuccess}</span>
                  {onNavigateToRound && (
                    <button
                      onClick={onNavigateToRound}
                      className="text-white hover:underline text-[11px] font-bold shrink-0 ml-2"
                    >
                      View Round 4 →
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-slate-950/50 border border-slate-800 text-center space-y-2">
              <Sparkles className="w-7 h-7 text-amber-400/60 mx-auto" />
              <div className="text-xs text-slate-300 font-semibold">Simulation Ready</div>
              <p className="text-[11px] text-slate-500">
                Adjust sliders above and click "Run Colab Simulation" to simulate gradient collection, Byzantine filtering, and Merkle root generation.
              </p>
            </div>
          )}
        </div>

        {/* Right Column: Code Syntax Viewer & Cell Inspection */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bg-[#0d121f] border border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-cinzel text-sm font-bold text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-purple-400" />
                  <span>Notebook Cells & Python Kernel</span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Inspect the original executable code blocks running on Google Colab.
                </p>
              </div>

              {/* Cell selector tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {COLAB_NOTEBOOK_CELLS.map((cell, idx) => (
                  <button
                    key={cell.id}
                    onClick={() => setSelectedCellId(cell.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all whitespace-nowrap ${
                      selectedCellId === cell.id
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800'
                    }`}
                  >
                    Cell [{idx + 1}]
                  </button>
                ))}
              </div>
            </div>

            {/* Active Cell Info */}
            <div className="space-y-1">
              <div className="text-xs font-bold text-slate-200 font-cinzel">
                {activeCell.title}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {activeCell.description}
              </p>
            </div>

            {/* Code Block with Copy */}
            <div className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden text-xs font-mono relative">
              <div className="bg-slate-900/90 px-3 py-1.5 border-b border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                  <span className="ml-2 font-mono text-slate-400">In [{activeCell.executionCount}]: Python 3.10</span>
                </div>

                <button
                  onClick={() => handleCopyCode(activeCell.code, activeCell.id)}
                  className="flex items-center gap-1 hover:text-white transition-colors"
                  title="Copy Cell Code"
                >
                  {copiedCellId === activeCell.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>
              </div>

              <pre className="p-4 overflow-x-auto text-emerald-300 leading-relaxed selection:bg-emerald-500/30">
                <code>{activeCell.code}</code>
              </pre>
            </div>

            {/* Cell Output Terminal */}
            {activeCell.output && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  <span>Standard Output Console</span>
                </div>
                <div className="rounded-xl bg-black/60 border border-slate-800/80 p-3.5 text-xs font-mono text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {activeCell.output}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
