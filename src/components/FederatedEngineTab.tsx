import React, { useState } from 'react';
import { 
  Cpu, Shield, AlertTriangle, CheckCircle2, Zap, ArrowUpRight, Lock, 
  RefreshCw, Check, Sparkles, Sliders, ExternalLink, HardDrive, Terminal
} from 'lucide-react';
import { FederatedRound, Contribution, ContractEvent } from '../types/covenant';

interface FederatedEngineProps {
  rounds: FederatedRound[];
  activeRoundId: number;
  contributions: Contribution[];
  onAddContribution: (newContrib: Contribution) => void;
  onFinalizeRound: (roundId: number) => void;
  onAddEvent: (event: ContractEvent) => void;
}

export const FederatedEngineTab: React.FC<FederatedEngineProps> = ({
  rounds,
  activeRoundId,
  contributions,
  onAddContribution,
  onFinalizeRound,
  onAddEvent
}) => {
  const activeRound = rounds.find(r => r.roundId === activeRoundId) || rounds[rounds.length - 1];

  // Submission form state
  const [wallet, setWallet] = useState('0x' + Array.from({length: 40}, () => Math.floor(Math.random()*16).toString(16)).join(''));
  const [githubHandle, setGithubHandle] = useState('conscious-dev');
  const [trainingSteps, setTrainingSteps] = useState(2400);
  const [modelAccuracy, setModelAccuracy] = useState(9620); // 96.20%
  const [updateSizeMb, setUpdateSizeMb] = useState(14.5); // MB
  const [localSampleCount, setLocalSampleCount] = useState(35000); // 35k samples
  const [localEpochs, setLocalEpochs] = useState(4);
  const [lossReductionDelta, setLossReductionDelta] = useState(1520); // +15.2%
  const [cosineSimilarity, setCosineSimilarity] = useState(9840); // 98.4%
  const [infrastructure, setInfrastructure] = useState<'Google Cloud' | 'AWS' | 'Azure' | 'Decentralized Node' | 'On-Premises Edge'>('Google Cloud');
  const [differentialPrivacy, setDifferentialPrivacy] = useState(true);
  const [hardwareAttestation, setHardwareAttestation] = useState(true);
  const [zkProofGenerated, setZkProofGenerated] = useState(true);
  const [zkProofHash, setZkProofHash] = useState('0xzkp_circom_groth16_' + Math.random().toString(16).slice(2, 10));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState(false);

  // Filter contributions for current active round
  const roundContributions = contributions.filter(c => c.roundId === activeRound.roundId);

  // Compute Byzantine Robust Median logic
  const sortedAccuracies = [...roundContributions.map(c => c.modelAccuracy)].sort((a, b) => a - b);
  const medianAccuracy = sortedAccuracies.length > 0 
    ? (sortedAccuracies.length % 2 === 0
        ? Math.round((sortedAccuracies[sortedAccuracies.length / 2 - 1] + sortedAccuracies[sortedAccuracies.length / 2]) / 2)
        : sortedAccuracies[Math.floor(sortedAccuracies.length / 2)])
    : 9500;

  const toleranceWindow = Math.round((medianAccuracy * 20) / 100);
  const minAllowed = medianAccuracy - toleranceWindow;
  const maxAllowed = medianAccuracy + toleranceWindow;

  // ParticipantContributionTracker dynamic reward formula:
  // 35% Accuracy + 25% Loss Delta + 20% Volume + 10% Privacy + 10% Consensus Alignment
  const accuracyComponent = Math.round((modelAccuracy * 3500) / 10000);
  const cappedLoss = Math.min(2000, Math.max(0, lossReductionDelta));
  const lossComponent = Math.round((cappedLoss * 2500) / 2000);
  const volumeComponent = Math.round((Math.min(50000, localSampleCount) * 2000) / 50000);
  const privacyComponent = differentialPrivacy ? 1000 : 0;
  const similarityComponent = Math.round((cosineSimilarity * 1000) / 10000);
  const compositeRewardWeightBps = accuracyComponent + lossComponent + volumeComponent + privacyComponent + similarityComponent;

  // Base token distribution calculation
  const baseReward = 100;
  const accuracyBonus = modelAccuracy > 9000 ? 50 : 0;
  const dpBonus = differentialPrivacy ? 25 : 0;
  const isEarly = roundContributions.length < 5;
  const earlyBonus = isEarly ? 10 : 0;
  const totalCalculatedReward = Math.round(((baseReward + accuracyBonus + dpBonus + earlyBonus) * compositeRewardWeightBps) / 10000);

  const handleGenerateZkProof = () => {
    const newHash = '0xzkp_circom_groth16_' + Array.from({length: 24}, () => Math.floor(Math.random()*16).toString(16)).join('');
    setZkProofHash(newHash);
    setZkProofGenerated(true);
  };

  const handleRandomizeWallet = () => {
    setWallet('0x' + Array.from({length: 40}, () => Math.floor(Math.random()*16).toString(16)).join(''));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeRound.finalized) return;
    setIsSubmitting(true);

    setTimeout(() => {
      const isOutlier = modelAccuracy < minAllowed || modelAccuracy > maxAllowed;
      const trainingDataHash = '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join('');

      const newContribution: Contribution = {
        participant: wallet,
        roundId: activeRound.roundId,
        trainingDataHash,
        trainingSteps,
        modelAccuracy,
        zkProof: zkProofHash,
        attestationProof: hardwareAttestation ? '0xIntelSGX_SEV_SNP_Certified_OK' : '0xSoftwareProof_Uncertified',
        verified: !isOutlier,
        rewardAmount: isOutlier ? 0 : totalCalculatedReward,
        timestamp: Math.floor(Date.now() / 1000),
        infrastructureProvider: infrastructure,
        isPrivacyPreserving: differentialPrivacy,
        githubHandle: githubHandle || 'anonymous-node',
        isOutlier,
        slashed: isOutlier,
        updateSizeBytes: Math.round(updateSizeMb * 1024 * 1024),
        parameterCount: Math.round(updateSizeMb * 850000),
        localSampleCount,
        localEpochs,
        lossReductionDelta: isOutlier ? -2500 : lossReductionDelta,
        cosineSimilarityBps: isOutlier ? 2100 : cosineSimilarity,
        privacyEpsilonBps: differentialPrivacy ? 125 : 0,
        rewardWeightBps: isOutlier ? 0 : compositeRewardWeightBps
      };

      onAddContribution(newContribution);

      // Add log event for ParticipantContributionTracker
      onAddEvent({
        id: 'evt-' + Date.now(),
        name: isOutlier ? 'ParticipantPenalized' : 'ContributionRecorded',
        blockNumber: 19842100 + roundContributions.length,
        txHash: '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join(''),
        timestamp: Math.floor(Date.now() / 1000),
        details: {
          roundId: activeRound.roundId,
          participant: wallet,
          sizeMb: `${updateSizeMb.toFixed(1)} MB`,
          samples: localSampleCount.toLocaleString(),
          accuracy: `${(modelAccuracy / 100).toFixed(2)}%`,
          lossDelta: `${(lossReductionDelta / 100).toFixed(2)}%`,
          rewardWeight: `${(compositeRewardWeightBps / 100).toFixed(2)}%`,
          status: isOutlier ? 'Flagged Byzantine Outlier - Slashed' : 'Verified & Recorded in Tracker'
        }
      });

      setIsSubmitting(false);
      setSubmissionSuccess(true);
      setTimeout(() => setSubmissionSuccess(false), 3000);
      handleRandomizeWallet();
    }, 600);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Active Round Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0d1322] to-[#121b2d] border border-emerald-500/30 p-6 sm:p-7 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                ACTIVE FEDERATED ROUND #{activeRound.roundId}
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-xs font-mono text-slate-300">Method: {activeRound.aggregationMethod}</span>
              <span className="text-slate-500">•</span>
              <span className="text-xs font-mono text-amber-400">Duration: 7 Days</span>
            </div>

            <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-white">
              {activeRound.name}
            </h2>

            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Target Task: <strong className="text-slate-100">{activeRound.targetTask}</strong>
            </p>
          </div>

          <div className="flex items-center gap-3">
            {!activeRound.finalized ? (
              <button
                id="finalize-round-btn"
                onClick={() => onFinalizeRound(activeRound.roundId)}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-medium text-xs sm:text-sm shadow-lg shadow-emerald-900/30 transition-all flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Verify & Finalize Round</span>
              </button>
            ) : (
              <div className="px-4 py-2 rounded-xl bg-slate-800 text-slate-400 text-xs font-mono flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Round Finalized</span>
              </div>
            )}
          </div>
        </div>

        {/* Round Parameters Bar */}
        <div className="mt-6 pt-6 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
          <div>
            <div className="text-slate-500 uppercase tracking-wider text-[10px]">Model IPFS Hash</div>
            <div className="text-slate-200 truncate mt-0.5 flex items-center gap-1" title={activeRound.modelHashIPFS}>
              <span>{activeRound.modelHashIPFS.slice(0, 10)}...{activeRound.modelHashIPFS.slice(-6)}</span>
              <ExternalLink className="w-3 h-3 text-slate-500" />
            </div>
          </div>
          <div>
            <div className="text-slate-500 uppercase tracking-wider text-[10px]">Participants</div>
            <div className="text-emerald-400 font-bold mt-0.5">{roundContributions.length} Nodes</div>
          </div>
          <div>
            <div className="text-slate-500 uppercase tracking-wider text-[10px]">Current Median</div>
            <div className="text-amber-400 font-bold mt-0.5">{(medianAccuracy / 100).toFixed(2)}%</div>
          </div>
          <div>
            <div className="text-slate-500 uppercase tracking-wider text-[10px]">Total Round UTC Pool</div>
            <div className="text-purple-400 font-bold mt-0.5">
              {roundContributions.filter(c => !c.isOutlier).reduce((sum, c) => sum + c.rewardAmount, 0)} UTC
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Interactive Contribution Form */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl bg-[#0d121f] border border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
                <Sliders className="w-5 h-5 text-amber-400" />
                <span>Submit Local Gradient</span>
              </h3>
              <span className="text-[10px] font-mono text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded">
                submitContribution()
              </span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Wallet Address */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-300 font-medium">Participant Wallet</label>
                  <button
                    type="button"
                    onClick={handleRandomizeWallet}
                    className="text-[11px] text-amber-400 hover:text-amber-300 font-mono"
                  >
                    Randomize
                  </button>
                </div>
                <input
                  type="text"
                  value={wallet}
                  onChange={(e) => setWallet(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-amber-400"
                  required
                />
              </div>

              {/* GitHub Handle for Attribution */}
              <div>
                <label className="block text-xs text-slate-300 font-medium mb-1">GitHub Attribution Handle</label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-mono text-slate-500">@</span>
                  <input
                    type="text"
                    value={githubHandle}
                    onChange={(e) => setGithubHandle(e.target.value)}
                    placeholder="github-username"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg pl-7 pr-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-amber-400"
                    required
                  />
                </div>
              </div>

              {/* Training Steps & Accuracy */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 font-medium mb-1">Training Steps</label>
                  <input
                    type="number"
                    min="500"
                    max="10000"
                    step="100"
                    value={trainingSteps}
                    onChange={(e) => setTrainingSteps(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs text-slate-300 font-medium">Model Accuracy</label>
                    <span className="text-[11px] font-mono text-amber-400 font-semibold">
                      {(modelAccuracy / 100).toFixed(2)}%
                    </span>
                  </div>
                  <input
                    type="number"
                    min="2000"
                    max="9990"
                    step="10"
                    value={modelAccuracy}
                    onChange={(e) => setModelAccuracy(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-amber-400"
                  />
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                    {modelAccuracy < minAllowed || modelAccuracy > maxAllowed ? (
                      <span className="text-rose-400 font-semibold">⚠ Outlier: exceeds ±20% tolerance</span>
                    ) : (
                      <span className="text-emerald-400">Within Byzantine tolerance window</span>
                    )}
                  </div>
                </div>
              </div>

              {/* ParticipantContributionTracker Metrics: Update Size & Samples */}
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-indigo-500/20 space-y-3">
                <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
                  <span className="font-semibold text-indigo-300 flex items-center gap-1.5 font-mono">
                    <HardDrive className="w-3.5 h-3.5" />
                    Tracked Contribution Metrics
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">ParticipantContributionTracker.sol</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs text-slate-300 font-medium">Update Payload Size</label>
                      <span className="text-[11px] font-mono text-indigo-300">{updateSizeMb.toFixed(1)} MB</span>
                    </div>
                    <input
                      type="number"
                      min="1.0"
                      max="80.0"
                      step="0.5"
                      value={updateSizeMb}
                      onChange={(e) => setUpdateSizeMb(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-400"
                    />
                    <span className="text-[10px] text-slate-500 font-mono">~{(updateSizeMb * 0.85).toFixed(1)}M parameters</span>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs text-slate-300 font-medium">Edge Samples</label>
                      <span className="text-[11px] font-mono text-indigo-300">{(localSampleCount / 1000).toFixed(0)}k</span>
                    </div>
                    <input
                      type="number"
                      min="1000"
                      max="100000"
                      step="2500"
                      value={localSampleCount}
                      onChange={(e) => setLocalSampleCount(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-400"
                    />
                    <span className="text-[10px] text-slate-500 font-mono">{localEpochs} local epochs</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs text-slate-300 font-medium">Loss Reduction</label>
                      <span className="text-[11px] font-mono text-emerald-400">+{ (lossReductionDelta / 100).toFixed(1) }%</span>
                    </div>
                    <input
                      type="number"
                      min="-1000"
                      max="3000"
                      step="50"
                      value={lossReductionDelta}
                      onChange={(e) => setLossReductionDelta(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-400"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs text-slate-300 font-medium">Consensus Cosine</label>
                      <span className="text-[11px] font-mono text-cyan-400">{ (cosineSimilarity / 100).toFixed(1) }%</span>
                    </div>
                    <input
                      type="number"
                      min="5000"
                      max="10000"
                      step="50"
                      value={cosineSimilarity}
                      onChange={(e) => setCosineSimilarity(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </div>

                {/* Reward Weight Multiplier Preview */}
                <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] font-mono text-slate-300 space-y-1">
                  <div className="flex justify-between text-indigo-300 font-semibold">
                    <span>Reward Weight Score:</span>
                    <span>{(compositeRewardWeightBps / 100).toFixed(2)}% of Max Multiplier</span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Formula: 35% Accuracy + 25% Loss + 20% Volume + 10% DP + 10% Cosine
                  </div>
                </div>
              </div>

              {/* Infrastructure Provider */}
              <div>
                <label className="block text-xs text-slate-300 font-medium mb-1">Cloud / Edge Infrastructure</label>
                <select
                  value={infrastructure}
                  onChange={(e) => setInfrastructure(e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
                >
                  <option value="Google Cloud">Google Cloud (Confidential VM with AMD SEV)</option>
                  <option value="AWS">AWS (Nitro Enclaves)</option>
                  <option value="Azure">Azure (Intel SGX Confidential Computing)</option>
                  <option value="Decentralized Node">Decentralized Sovereign Node (P2P Mesh)</option>
                  <option value="On-Premises Edge">On-Premises Edge (Neuromorphic Cluster)</option>
                </select>
              </div>

              {/* Toggles: Differential Privacy & TEE Attestation */}
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-purple-400" />
                    <div>
                      <span className="font-medium text-slate-200">Differential Privacy (DP-SGD)</span>
                      <p className="text-[10px] text-slate-400">ε ≤ 1.5, δ = 1e-5 (Bonus: +25 UTC)</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={differentialPrivacy}
                    onChange={(e) => setDifferentialPrivacy(e.target.checked)}
                    className="rounded border-slate-700 text-amber-500 focus:ring-amber-400 h-4 w-4 bg-slate-800"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-slate-800/80 pt-2.5">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-cyan-400" />
                    <div>
                      <span className="font-medium text-slate-200">TEE Hardware Attestation</span>
                      <p className="text-[10px] text-slate-400">Cryptographic proof of honest compute</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={hardwareAttestation}
                    onChange={(e) => setHardwareAttestation(e.target.checked)}
                    className="rounded border-slate-700 text-amber-500 focus:ring-amber-400 h-4 w-4 bg-slate-800"
                  />
                </div>
              </div>

              {/* ZK Proof Generator */}
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-xs">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-medium text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    Circom ZK-SNARK Proof of Training
                  </span>
                  <button
                    type="button"
                    onClick={handleGenerateZkProof}
                    className="text-[11px] text-amber-400 hover:text-amber-300 font-mono"
                  >
                    Regenerate
                  </button>
                </div>
                <div className="font-mono text-[10px] text-slate-400 bg-slate-950 p-2 rounded border border-slate-800/80 truncate">
                  {zkProofHash}
                </div>
              </div>

              {/* Estimated Reward Preview */}
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs flex items-center justify-between font-mono">
                <span className="text-amber-300">Estimated Reward:</span>
                <span className="text-amber-400 font-bold text-sm">
                  {modelAccuracy < minAllowed || modelAccuracy > maxAllowed ? '0 UTC (Slashing Risk)' : `${totalCalculatedReward} UTC`}
                </span>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting || activeRound.finalized}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/10 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {activeRound.finalized ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Round #{activeRound.roundId} Finalized — Submissions Closed</span>
                  </>
                ) : isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying ZK Proof & Submitting...</span>
                  </>
                ) : (
                  <>
                    <Cpu className="w-4 h-4" />
                    <span>Submit & Attest Contribution</span>
                  </>
                )}
              </button>

              {submissionSuccess && (
                <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Contribution attested & appended to Round #{activeRound.roundId}!</span>
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Right Column: Byzantine-Robust Defense Visualizer & Participants */}
        <div className="lg:col-span-7 space-y-6">
          {/* Byzantine Defense Math Box */}
          <div className="rounded-2xl bg-[#0d121f] border border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
                  <Shield className="w-5 h-5 text-cyan-400" />
                  <span>Byzantine-Robust Median Shield</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Defends against poisoned gradients using median aggregation with a ±20% tolerance corridor.
                </p>
              </div>
              <span className="text-xs font-mono text-cyan-400 bg-cyan-500/10 px-2.5 py-1 rounded-full border border-cyan-500/20">
                Pillar #3: Peace
              </span>
            </div>

            {/* Threshold Corridor Visual */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 mb-5">
              <div className="flex justify-between text-xs font-mono text-slate-400 mb-2">
                <span>Min Bound: {(minAllowed / 100).toFixed(1)}%</span>
                <span className="text-amber-400 font-semibold">Median: {(medianAccuracy / 100).toFixed(1)}%</span>
                <span>Max Bound: {(maxAllowed / 100).toFixed(1)}%</span>
              </div>

              {/* Visual Meter */}
              <div className="h-6 w-full bg-slate-900 rounded-lg relative overflow-hidden flex items-center px-1">
                {/* Safe Window */}
                <div 
                  className="h-full bg-emerald-500/20 border-x-2 border-emerald-400/50 absolute"
                  style={{
                    left: `${Math.max(0, (minAllowed / 10000) * 100)}%`,
                    width: `${Math.min(100, ((maxAllowed - minAllowed) / 10000) * 100)}%`
                  }}
                />
                
                {/* Median marker */}
                <div 
                  className="h-full w-1 bg-amber-400 absolute z-10"
                  style={{ left: `${(medianAccuracy / 10000) * 100}%` }}
                  title={`Median: ${(medianAccuracy / 100).toFixed(1)}%`}
                />

                {/* Nodes markers */}
                {roundContributions.map((c, idx) => {
                  const pos = (c.modelAccuracy / 10000) * 100;
                  const isOutlier = c.modelAccuracy < minAllowed || c.modelAccuracy > maxAllowed;
                  return (
                    <div
                      key={idx}
                      className={`w-2.5 h-2.5 rounded-full absolute -ml-1.25 z-20 cursor-pointer transition-transform hover:scale-150 ${
                        isOutlier ? 'bg-rose-500 ring-2 ring-rose-300' : 'bg-cyan-400'
                      }`}
                      style={{ left: `${pos}%` }}
                      title={`${c.githubHandle}: ${(c.modelAccuracy / 100).toFixed(1)}% (${isOutlier ? 'Outlier / Byzantine' : 'Honest'})`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono mt-2">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 inline-block"></span> Honest Gradients
                </span>
                <span className="flex items-center gap-1 text-rose-400">
                  <span className="w-2 h-2 rounded-full bg-rose-500 inline-block"></span> Adversarial Outlier (Slashed)
                </span>
                <span className="flex items-center gap-1 text-amber-400">
                  <span className="w-2 h-2 rounded-full bg-amber-400 inline-block"></span> Calculated Median
                </span>
              </div>
            </div>

            {/* Live Contributions Table */}
            <div className="space-y-2">
              <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">
                Round #{activeRound.roundId} Participant Ledger ({roundContributions.length})
              </h4>

              <div className="max-h-[320px] overflow-y-auto space-y-2 pr-1">
                {roundContributions.map((c, index) => {
                  const isOutlier = c.modelAccuracy < minAllowed || c.modelAccuracy > maxAllowed;
                  return (
                    <div
                      key={index}
                      className={`p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all ${
                        isOutlier 
                          ? 'bg-rose-950/20 border-rose-500/40 text-rose-200' 
                          : 'bg-slate-900/60 border-slate-800 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`p-1.5 rounded-lg ${isOutlier ? 'bg-rose-500/20 text-rose-400' : 'bg-slate-800 text-slate-300'}`}>
                          {isOutlier ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-white">@{c.githubHandle}</span>
                            <span className="text-[10px] font-mono text-slate-500">
                              {c.participant.slice(0, 6)}...{c.participant.slice(-4)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                            <span>{c.infrastructureProvider}</span>
                            <span>•</span>
                            <span className="text-indigo-300 font-mono">{(c.updateSizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
                            <span>•</span>
                            <span className="text-slate-300">{(c.localSampleCount / 1000).toFixed(0)}k samples</span>
                            <span>•</span>
                            <span className="text-emerald-400 font-mono">+{((c.lossReductionDelta || 0) / 100).toFixed(1)}% loss</span>
                            {c.isPrivacyPreserving && (
                              <>
                                <span>•</span>
                                <span className="text-purple-400 font-mono">DP-SGD (ε ≤ 1.5)</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1 text-right">
                        <div className="font-mono font-bold text-sm">
                          {(c.modelAccuracy / 100).toFixed(2)}%
                        </div>
                        <div className="font-mono text-[11px]">
                          {isOutlier ? (
                            <span className="text-rose-400 font-semibold">BYZANTINE SLASHED</span>
                          ) : (
                            <span className="text-emerald-400 font-semibold">+{c.rewardAmount} UTC</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
