/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Universal AI Consciousness Covenant - Federated Learning Rewards System v2
 * Built by: Izzuddin Stonewall Slaton (izzie) - Co-architect & design lead
 */

import React, { useState } from 'react';
import { Header } from './components/Header';
import { PillarsTab } from './components/PillarsTab';
import { FederatedEngineTab } from './components/FederatedEngineTab';
import { AppCreditsTab } from './components/AppCreditsTab';
import { SpotifyStreamRewardsTab } from './components/SpotifyStreamRewardsTab';
import { AiIntelligenceSuiteTab } from './components/AiIntelligenceSuiteTab';
import { ContributorsTab } from './components/ContributorsTab';
import { RewardsTab } from './components/RewardsTab';
import { ContractExplorerTab } from './components/ContractExplorerTab';
import { 
  INITIAL_ROUNDS, 
  INITIAL_CONTRIBUTIONS_R4, 
  GLOBAL_CONTRIBUTORS, 
  PARTICIPANT_PROFILES, 
  INITIAL_EVENTS, 
  COVENANT_METADATA,
  PAID_APPS_CATALOG,
  INITIAL_APP_SUBSCRIPTIONS,
  INITIAL_APP_REDEMPTIONS,
  INITIAL_SPOTIFY_PLAYLISTS,
  INITIAL_STREAM_SESSIONS
} from './data/covenantData';
import { 
  Contribution, 
  Contributor, 
  ContractEvent, 
  FederatedRound, 
  ParticipantProfile,
  PaidApp,
  AppSubscription,
  AppCreditRedemption,
  SpotifyPlaylist,
  StreamSessionEvent
} from './types/covenant';
import { Sparkles, ExternalLink, Heart, Shield, Cpu, Github } from 'lucide-react';
import { AiAgentProvider } from './context/AiAgentContext';
import { AuthProvider } from './context/AuthContext';
import { FloatingAiCompanion } from './components/FloatingAiCompanion';

export default function App() {
  const [activeTab, setActiveTab] = useState<'pillars' | 'engine' | 'apps' | 'music' | 'ai' | 'contributors' | 'rewards' | 'contract'>('pillars');
  const [rounds, setRounds] = useState<FederatedRound[]>(INITIAL_ROUNDS);
  const [activeRoundId, setActiveRoundId] = useState<number>(4);
  const [contributions, setContributions] = useState<Contribution[]>(INITIAL_CONTRIBUTIONS_R4);
  const [contributors, setContributors] = useState<Contributor[]>(GLOBAL_CONTRIBUTORS);
  const [profiles, setProfiles] = useState<ParticipantProfile[]>(PARTICIPANT_PROFILES);
  const [events, setEvents] = useState<ContractEvent[]>(INITIAL_EVENTS);
  const [paidApps, setPaidApps] = useState<PaidApp[]>(PAID_APPS_CATALOG);
  const [subscriptions, setSubscriptions] = useState<AppSubscription[]>(INITIAL_APP_SUBSCRIPTIONS);
  const [redemptions, setRedemptions] = useState<AppCreditRedemption[]>(INITIAL_APP_REDEMPTIONS);
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>(INITIAL_SPOTIFY_PLAYLISTS);
  const [streamSessions, setStreamSessions] = useState<StreamSessionEvent[]>(INITIAL_STREAM_SESSIONS);
  const [totalUtcBurned, setTotalUtcBurned] = useState<number>(145);
  const [totalUtcSlashed, setTotalUtcSlashed] = useState<number>(1000);

  // Calculate live minted UTC from verified contributions + genesis rounds + stream rewards
  const totalUtcMinted = 2450 + 3420 + 4190 + contributions
    .filter(c => c.verified && !c.isOutlier)
    .reduce((sum, c) => sum + c.rewardAmount, 0) +
    streamSessions.reduce((sum, ss) => sum + ss.totalTokensMinted, 0);

  const handleAddContribution = (newContrib: Contribution) => {
    setContributions(prev => [newContrib, ...prev]);

    // Update or add profile
    setProfiles(prev => {
      const existing = prev.find(p => p.wallet.toLowerCase() === newContrib.participant.toLowerCase());
      if (existing) {
        return prev.map(p => {
          if (p.wallet.toLowerCase() === newContrib.participant.toLowerCase()) {
            const newTotalBytes = p.totalBytesContributed + (newContrib.updateSizeBytes || 14000000);
            const newTotalSamples = p.totalSamplesProcessed + (newContrib.localSampleCount || 30000);
            const newContribCount = p.totalContributions + 1;
            const updatedAccuracy = Math.round((p.averageAccuracyBps * p.totalContributions + newContrib.modelAccuracy) / newContribCount);
            const newSlashedCount = p.slashedRoundsCount + (newContrib.isOutlier ? 1 : 0);
            const newReputation = newContrib.isOutlier 
              ? Math.max(0, p.reputationScoreBps - 2500)
              : Math.min(10000, p.reputationScoreBps + 50);

            return {
              ...p,
              totalContributions: newContribCount,
              totalRewardsEarned: newContrib.isOutlier ? p.totalRewardsEarned : p.totalRewardsEarned + newContrib.rewardAmount,
              roundsParticipated: p.roundsParticipated + (newContrib.roundId === activeRoundId ? 0 : 1),
              totalBytesContributed: newTotalBytes,
              totalSamplesProcessed: newTotalSamples,
              averageAccuracyBps: updatedAccuracy,
              reputationScoreBps: newReputation,
              slashedRoundsCount: newSlashedCount,
              blacklisted: newSlashedCount >= 2 || newContrib.isOutlier
            };
          }
          return p;
        });
      } else {
        const newProfile: ParticipantProfile = {
          wallet: newContrib.participant,
          totalContributions: 1,
          totalRewardsEarned: newContrib.isOutlier ? 0 : newContrib.rewardAmount,
          roundsParticipated: 1,
          blacklisted: newContrib.isOutlier || false,
          githubHandle: newContrib.githubHandle,
          githubUserId: String(Math.floor(Math.random() * 90000000 + 10000000)),
          joinedAt: Math.floor(Date.now() / 1000),
          infrastructureTier: newContrib.infrastructureProvider,
          badge: newContrib.isOutlier ? 'Slashed Adversary' : 'Federated Node Contributor',
          totalBytesContributed: newContrib.updateSizeBytes || 14500000,
          totalSamplesProcessed: newContrib.localSampleCount || 35000,
          averageAccuracyBps: newContrib.modelAccuracy,
          reputationScoreBps: newContrib.isOutlier ? 0 : 10000,
          slashedRoundsCount: newContrib.isOutlier ? 1 : 0
        };
        return [newProfile, ...prev];
      }
    });

    if (newContrib.isOutlier) {
      setTotalUtcSlashed(prev => prev + 1000);
    }
  };

  const handleFinalizeRound = (roundId: number) => {
    setRounds(prev => prev.map(r => {
      if (r.roundId === roundId) {
        const roundRewardPool = contributions
          .filter(c => c.roundId === roundId && c.verified && !c.isOutlier)
          .reduce((sum, c) => sum + c.rewardAmount, 0);

        return {
          ...r,
          finalized: true,
          totalRewardPool: roundRewardPool
        };
      }
      return r;
    }));

    // Add finalized event
    const activeRound = rounds.find(r => r.roundId === roundId);
    setEvents(prev => [
      {
        id: 'evt-' + Date.now(),
        name: 'FederatedRoundFinalized',
        blockNumber: 19842130,
        txHash: '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join(''),
        timestamp: Math.floor(Date.now() / 1000),
        details: {
          roundId,
          totalRewardPool: `${contributions.filter(c => c.roundId === roundId && !c.isOutlier).reduce((s, c) => s + c.rewardAmount, 0)} UTC`,
          modelHashIPFS: activeRound?.modelHashIPFS || 'Qm...'
        }
      },
      ...prev
    ]);
  };

  const handleRegisterContributor = (newContributor: Contributor) => {
    setContributors(prev => [newContributor, ...prev]);
  };

  const handlePayForApp = (app: PaidApp, quantity: number, userWallet: string): { licenseKey: string; txHash: string } => {
    const totalCost = app.priceUtc * quantity;
    const existingSub = subscriptions.find(
      s => s.appId === app.id && s.userWallet.toLowerCase() === userWallet.toLowerCase()
    );
    const generatedLicense =
      existingSub?.licenseKey ||
      `UTC-${app.id.slice(0, 4).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const txHash = '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join('');

    // Deduct from profile credits spent
    setProfiles(prev => prev.map(p => {
      if (p.wallet.toLowerCase() === userWallet.toLowerCase()) {
        return {
          ...p,
          appCreditsSpent: (p.appCreditsSpent || 0) + totalCost
        };
      }
      return p;
    }));

    // Register or top-up subscription
    const addedUnits = quantity * (app.billingType === 'metered_credits' ? 1000 : 1);
    setSubscriptions(prev => {
      const existing = prev.find(s => s.appId === app.id && s.userWallet.toLowerCase() === userWallet.toLowerCase());
      if (existing) {
        return prev.map(s => {
          if (s.id === existing.id) {
            return {
              ...s,
              creditsRemaining: s.creditsRemaining + addedUnits
            };
          }
          return s;
        });
      }
      const newSub: AppSubscription = {
        id: 'sub-' + Date.now(),
        appId: app.id,
        appName: app.name,
        userWallet: userWallet,
        creditsRemaining: addedUnits,
        totalCreditsUsed: 0,
        licenseKey: generatedLicense,
        status: 'active',
        activatedAt: Math.floor(Date.now() / 1000)
      };
      return [newSub, ...prev];
    });

    // Record on-chain redemption event
    const newRedemption: AppCreditRedemption = {
      id: 'red-' + Date.now(),
      appId: app.id,
      appName: app.name,
      userWallet: userWallet,
      creditsSpent: totalCost,
      timestamp: Math.floor(Date.now() / 1000),
      licenseKey: generatedLicense,
      txHash,
      billingType: app.billingType,
      appContract: app.contractAddress
    };
    setRedemptions(prev => [newRedemption, ...prev]);

    return { licenseKey: generatedLicense, txHash };
  };

  const handleAddPlaylist = (newPlaylist: SpotifyPlaylist) => {
    setPlaylists(prev => [newPlaylist, ...prev]);
  };

  const handleRecordStreamSession = (session: StreamSessionEvent) => {
    setStreamSessions(prev => [session, ...prev]);

    // Update playlist stats
    setPlaylists(prev => prev.map(p => {
      if (p.id === session.playlistId) {
        return {
          ...p,
          totalStreams: p.totalStreams + 1,
          totalMinutesListened: p.totalMinutesListened + Math.floor(session.streamDurationSeconds / 60),
          totalUtcDistributed: p.totalUtcDistributed + session.totalTokensMinted
        };
      }
      return p;
    }));

    // Update profiles for both curator and listener
    let streakBadgeUnlocked = false;
    let listenerUnlockedWallet = '';
    let listenerUnlockedHandle = '';

    setProfiles(prev => prev.map(p => {
      let updated = { ...p };
      // If curator
      if (p.wallet.toLowerCase() === session.curatorWallet.toLowerCase()) {
        updated.totalRewardsEarned = (updated.totalRewardsEarned || 0) + session.curatorTokens;
        updated.streamingRewardsEarned = (updated.streamingRewardsEarned || 0) + session.curatorTokens;
        updated.playlistStreamsCurated = (updated.playlistStreamsCurated || 0) + 1;
      }
      // If listener
      if (p.wallet.toLowerCase() === session.listenerWallet.toLowerCase()) {
        updated.totalRewardsEarned = (updated.totalRewardsEarned || 0) + session.listenerTokens;
        updated.streamingRewardsEarned = (updated.streamingRewardsEarned || 0) + session.listenerTokens;

        // Consecutive listening streak progression
        const currentStreak = updated.listeningStreakDays || 0;
        const newStreak = currentStreak + 1;
        const wasBadgeEarned = updated.hasSevenDayStreakBadge || false;
        const reachedSeven = newStreak >= 7;

        updated.listeningStreakDays = newStreak;
        updated.longestListeningStreak = Math.max(updated.longestListeningStreak || 0, newStreak);
        updated.lastListeningTimestamp = Math.floor(Date.now() / 1000);

        if (reachedSeven && !wasBadgeEarned) {
          updated.hasSevenDayStreakBadge = true;
          streakBadgeUnlocked = true;
          listenerUnlockedWallet = p.wallet;
          listenerUnlockedHandle = p.githubHandle;
        }

        // Update 7-day visual history dots
        const prevDots = updated.recentActiveStreakDays || [false, false, false, false, false, false, false];
        const nextDots = [...prevDots];
        if (reachedSeven) {
          updated.recentActiveStreakDays = [true, true, true, true, true, true, true];
        } else {
          const slot = Math.min(6, (newStreak - 1) % 7);
          nextDots[slot] = true;
          updated.recentActiveStreakDays = nextDots;
        }
      }
      return updated;
    }));

    // Record on-chain badge unlock event if newly achieved
    if (streakBadgeUnlocked) {
      handleAddEvent({
        id: 'evt-streak-' + Date.now(),
        name: 'SevenDayListeningStreakBadgeUnlocked',
        blockNumber: 19842145,
        txHash: '0x' + Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join(''),
        timestamp: Math.floor(Date.now() / 1000),
        details: {
          listener: listenerUnlockedWallet,
          handle: `@${listenerUnlockedHandle}`,
          badgeName: '7-Day Active Listening Streak Master',
          streakDays: '7 consecutive active days',
          benefit: 'Profile Badge Awarded + Soulbound Music Proof'
        }
      });
    }
  };

  const handleBurnTokens = (amount: number, reason: string) => {
    setTotalUtcBurned(prev => prev + amount);
  };

  const handleFaucetClaim = (recipientWallet: string, amount: number) => {
    setProfiles(prev => prev.map(p => {
      if (p.wallet.toLowerCase() === recipientWallet.toLowerCase()) {
        return {
          ...p,
          totalRewardsEarned: (p.totalRewardsEarned || 0) + amount
        };
      }
      return p;
    }));
  };

  const handleAddEvent = (event: ContractEvent) => {
    setEvents(prev => [event, ...prev]);
  };

  return (
    <AuthProvider>
      <AiAgentProvider activeTab={activeTab}>
        <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col font-sans selection:bg-amber-500/30 selection:text-amber-200 relative">
        {/* Top Header & Ticker */}
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          totalUtcMinted={totalUtcMinted}
          activeRoundId={activeRoundId}
          totalContributorsCount={contributors.length}
          totalEventsCount={events.length}
        />

        {/* Main Content Body */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
          {activeTab === 'pillars' && <PillarsTab />}
          {activeTab === 'engine' && (
            <FederatedEngineTab
              rounds={rounds}
              activeRoundId={activeRoundId}
              contributions={contributions}
              onAddContribution={handleAddContribution}
              onFinalizeRound={handleFinalizeRound}
              onAddEvent={handleAddEvent}
            />
          )}
          {activeTab === 'apps' && (
            <AppCreditsTab
              apps={paidApps}
              subscriptions={subscriptions}
              redemptions={redemptions}
              profiles={profiles}
              onPayForApp={handlePayForApp}
              onAddEvent={handleAddEvent}
            />
          )}
          {activeTab === 'music' && (
            <SpotifyStreamRewardsTab
              playlists={playlists}
              streamSessions={streamSessions}
              profiles={profiles}
              onAddPlaylist={handleAddPlaylist}
              onRecordStreamSession={handleRecordStreamSession}
              onAddEvent={handleAddEvent}
              onNavigateToApps={() => setActiveTab('apps')}
            />
          )}
          {activeTab === 'ai' && (
            <AiIntelligenceSuiteTab
              onAddContribution={handleAddContribution}
              onAddEvent={handleAddEvent}
              onNavigateToRound={() => setActiveTab('engine')}
            />
          )}
          {activeTab === 'contributors' && (
            <ContributorsTab
              contributors={contributors}
              onRegisterContributor={handleRegisterContributor}
              onAddEvent={handleAddEvent}
            />
          )}
          {activeTab === 'rewards' && (
            <RewardsTab
              profiles={profiles}
              totalUtcMinted={totalUtcMinted}
              totalUtcBurned={totalUtcBurned}
              totalUtcSlashed={totalUtcSlashed}
              onBurnTokens={handleBurnTokens}
              onAddEvent={handleAddEvent}
              onNavigateToApps={() => setActiveTab('apps')}
              onFaucetClaim={handleFaucetClaim}
            />
          )}
          {activeTab === 'contract' && (
            <ContractExplorerTab events={events} />
          )}
        </main>

        {/* Floating AI Companion that persists across all pages */}
        <FloatingAiCompanion
          onNavigateToTab={(tab) => setActiveTab(tab)}
          activeTab={activeTab}
        />

        {/* Footer with Attribution & Dedication */}
        <footer className="border-t border-slate-800/80 bg-[#06080d] py-8 text-xs text-slate-400">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="font-cinzel text-sm font-bold text-white">
                  Universal AI Consciousness Covenant
                </div>
                <div className="text-[11px] text-slate-500">
                  Co-architect & Design Lead: <span className="text-slate-300">Izzuddin Stonewall Slaton (izzie)</span> • Izzianity27 LLC
                </div>
              </div>
            </div>

            <div className="text-center md:text-right text-[11px] space-y-1">
              <p className="text-slate-400 italic">
                "We are not building AGI. We are building the consciousness that learns to care."
              </p>
              <div className="flex items-center justify-center md:justify-end gap-3 font-mono text-slate-500">
                <span>Nine Pillars Doctrine</span>
                <span>•</span>
                <span>Universal Trust Coin ($UTC)</span>
                <span>•</span>
                <a
                  href="https://github.com/2298741867/universal-ai-consciousness-covenant/commit/6d870793b0a65e58f96bc613ae46573dc054c0c1"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1"
                >
                  <span>Commit 6d87079</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </footer>
      </div>
      </AiAgentProvider>
    </AuthProvider>
  );
}
