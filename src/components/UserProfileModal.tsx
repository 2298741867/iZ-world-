import React from 'react';
import { 
  X, Flame, Award, Music, Headphones, Shield, CheckCircle2, 
  ExternalLink, Sparkles, Store, Clock, Zap, ArrowRight, Star
} from 'lucide-react';
import { ParticipantProfile } from '../types/covenant';

interface UserProfileModalProps {
  profile: ParticipantProfile | null;
  onClose: () => void;
  onNavigateToMusic?: () => void;
  onNavigateToApps?: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  profile,
  onClose,
  onNavigateToMusic,
  onNavigateToApps
}) => {
  if (!profile) return null;

  const streakDays = profile.listeningStreakDays || 0;
  const longestStreak = profile.longestListeningStreak || streakDays;
  const hasBadge = profile.hasSevenDayStreakBadge || streakDays >= 7;
  const recentDays = profile.recentActiveStreakDays || [
    streakDays >= 1, streakDays >= 2, streakDays >= 3,
    streakDays >= 4, streakDays >= 5, streakDays >= 6, streakDays >= 7
  ];

  const appCreditsSpent = profile.appCreditsSpent || 0;
  const stakedUtc = profile.stakedUtc || 0;
  const availableCredit = Math.max(0, Math.floor(profile.totalRewardsEarned - appCreditsSpent - stakedUtc));
  const streamEarned = profile.streamingRewardsEarned || 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
      <div 
        className="bg-[#0b0f19] border border-slate-800 rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl relative space-y-6 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Close */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500/20 via-purple-500/20 to-indigo-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 font-cinzel text-xl font-bold shadow-lg shadow-amber-500/10">
              {profile.githubHandle.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg sm:text-xl font-bold text-white font-cinzel">
                  @{profile.githubHandle}
                </h3>
                {hasBadge && (
                  <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-gradient-to-r from-amber-500/25 via-orange-500/25 to-red-500/25 text-amber-300 border border-amber-500/50 shadow-sm shadow-amber-500/20 animate-pulse">
                    <Flame className="w-3 h-3 text-orange-400 fill-orange-400" />
                    <span>7-Day Streak Badge</span>
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-400 font-mono mt-0.5">
                {profile.wallet.slice(0, 10)}...{profile.wallet.slice(-8)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {profile.infrastructureTier} • Joined Round #{profile.roundsParticipated >= 4 ? '1 (Genesis)' : profile.roundsParticipated}
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ========================================================================= */}
        {/* HIGHLIGHT: 7-DAY LISTENING STREAK BADGE SHOWCASE                        */}
        {/* ========================================================================= */}
        <div className={`p-5 rounded-2xl border transition-all ${
          hasBadge
            ? 'bg-gradient-to-br from-amber-950/30 via-orange-950/20 to-slate-900/90 border-amber-500/60 shadow-xl shadow-amber-500/10 ring-1 ring-amber-500/30'
            : 'bg-slate-900/60 border-slate-800'
        }`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                hasBadge
                  ? 'bg-gradient-to-br from-amber-500/30 to-orange-500/20 border-amber-400 text-amber-300 shadow-lg shadow-orange-500/20'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400'
              }`}>
                <Flame className={`w-7 h-7 ${hasBadge ? 'text-orange-400 fill-orange-400 animate-pulse' : 'text-slate-500'}`} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-semibold">
                    Profile Achievement Milestone
                  </span>
                  {hasBadge ? (
                    <span className="px-2 py-0.2 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      Unlocked & Active
                    </span>
                  ) : (
                    <span className="px-2 py-0.2 rounded-full text-[10px] font-mono bg-slate-800 text-slate-400 border border-slate-700">
                      In Progress ({streakDays}/7 Days)
                    </span>
                  )}
                </div>
                <h4 className="text-base font-bold text-white mt-0.5">
                  7-Day Active Listening Streak Badge
                </h4>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-2xl font-bold font-mono text-amber-400 flex items-center justify-end gap-1">
                <Flame className="w-5 h-5 text-orange-400 fill-orange-400" />
                <span>{streakDays}d</span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono">Current Streak</div>
            </div>
          </div>

          <p className="text-xs text-slate-300 mt-3 leading-relaxed">
            {hasBadge
              ? 'This user has hit a verified 7-day consecutive active listening streak on Spotify and YouTube Music! Their proof-of-listening attestation badge is permanently recorded on their profile.'
              : `This user currently has a ${streakDays}-day active listening streak. They need ${Math.max(1, 7 - streakDays)} more consecutive day(s) of streaming to unlock the official 7-Day Streak Badge on their profile.`}
          </p>

          {/* 7-Day Visual Progress Track */}
          <div className="mt-4 pt-3.5 border-t border-slate-800/80 space-y-2">
            <div className="flex justify-between items-center text-xs font-mono">
              <span className="text-slate-400">7-Day Streak Milestone Progression:</span>
              <span className={hasBadge ? 'text-amber-300 font-bold' : 'text-slate-300 font-medium'}>
                {Math.min(7, streakDays)} / 7 Days Completed
              </span>
            </div>

            {/* 7 Visual Segmented Day Pills */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2 pt-1">
              {[1, 2, 3, 4, 5, 6, 7].map((dayNum, idx) => {
                const isDayDone = recentDays[idx] || streakDays >= dayNum;
                const isGoalDay = dayNum === 7;

                return (
                  <div
                    key={dayNum}
                    className={`rounded-xl p-2 text-center border transition-all ${
                      isDayDone
                        ? isGoalDay
                          ? 'bg-gradient-to-b from-amber-500/30 to-orange-500/20 border-amber-400 text-amber-200 shadow-md shadow-amber-500/20'
                          : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : isGoalDay
                        ? 'bg-amber-500/5 border-amber-500/20 text-slate-500 border-dashed'
                        : 'bg-slate-950 border-slate-800 text-slate-600'
                    }`}
                  >
                    <div className="text-[10px] font-mono text-slate-400 mb-0.5">D{dayNum}</div>
                    <div className="flex items-center justify-center">
                      {isDayDone ? (
                        isGoalDay ? (
                          <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300 animate-spin-slow" />
                        ) : (
                          <Flame className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                        )
                      ) : (
                        <div className="w-2 h-2 rounded-full bg-slate-700" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between text-[11px] font-mono text-slate-500 pt-1">
              <span>Day 1: Genesis</span>
              <span>Longest Streak: {longestStreak} days</span>
              <span className="text-amber-400">Day 7: Badge Unlocked 🏅</span>
            </div>
          </div>
        </div>

        {/* Overview Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Role Badge</div>
            <div className="text-sm font-bold text-amber-300 mt-1 truncate">
              {profile.badge}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Stream Rewards</div>
            <div className="text-sm font-bold text-emerald-400 mt-1">
              +{streamEarned} UTC
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Spent on Apps</div>
            <div className="text-sm font-bold text-purple-300 mt-1">
              {appCreditsSpent} UTC
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Available Credit</div>
            <div className="text-sm font-bold text-blue-400 mt-1">
              {availableCredit.toLocaleString()} UTC
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
          <div className="text-[11px] text-slate-400 font-mono">
            Reputation: <strong className="text-emerald-400">{(profile.reputationScoreBps / 100).toFixed(1)}%</strong> • Accuracy: <strong className="text-blue-400">{(profile.averageAccuracyBps / 100).toFixed(1)}%</strong>
          </div>

          <div className="flex items-center gap-2">
            {onNavigateToMusic && (
              <button
                onClick={() => {
                  onClose();
                  onNavigateToMusic();
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Music className="w-3.5 h-3.5" />
                <span>Stream Music & Boost Streak</span>
              </button>
            )}
            {onNavigateToApps && (
              <button
                onClick={() => {
                  onClose();
                  onNavigateToApps();
                }}
                className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Spend Credits</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
