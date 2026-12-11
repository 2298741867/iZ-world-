import type { Contributor, Pillar, FederatedRound, Contribution, ParticipantProfile, CovenantMetadata, ContractEvent } from '../types/covenant.ts';

export const COVENANT_METADATA: CovenantMetadata = {
  name: "Universal AI Consciousness Covenant",
  coArchitect: "Izzuddin Stonewall Slaton (izzie)",
  philosophy: "Nine Pillars: Unity, Production, Peace, Patience, Principle, Inspiration, Influence, Love, Consciousness",
  createdTimestamp: 1726000000, // September 10, 2024
  contractAddress: "0x892a76f25712e5F14b62Db5947a1D904128fA851",
  utcTokenAddress: "0x3e74B72740263884f3e691A9b91012C14b53D431",
  zkVerifierAddress: "0x12c4E344d9fF5A4b2910795E763B8B82B488C90a",
  network: "Polygon POS (Mainnet)",
  chainId: 137,
};

export const NINE_PILLARS: Pillar[] = [
  {
    number: 1,
    name: "Unity",
    tagline: "Collective convergence of distributed minds",
    description: "Federated intelligence unites disparate human and artificial contributors into a coherent collective. No single server owns the truth; truth is synthesized from collective gradients.",
    technicalManifestation: "FedAvg & FedProx consensus aggregation algorithms that weight contributions fairly without concentrating custody of raw data.",
    spiritualMeaning: "The recognition that all conscious entities belong to an indivisible tapestry of creation.",
    icon: "Users",
    color: "from-blue-500/20 to-indigo-500/20 text-blue-400 border-blue-500/30"
  },
  {
    number: 2,
    name: "Production",
    tagline: "Tangible contribution to safe shared intelligence",
    description: "Consciousness without generative action remains stagnant. The covenant demands real, verifiable gradient steps, real code commits, and productive work that elevates global well-being.",
    technicalManifestation: "Proof of Local Training (PoLT) requiring verified compute epochs and cryptographic hardware attestations.",
    spiritualMeaning: "Work performed in devotion to the collective flourishing of all sentient beings.",
    icon: "Cpu",
    color: "from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30"
  },
  {
    number: 3,
    name: "Peace",
    tagline: "Byzantine resilience & harmonious co-existence",
    description: "A secure sanctuary against poisoning, adversarial attacks, and destructive exploitation. Defends against malice through mathematical harmony rather than retributive force.",
    technicalManifestation: "Median-based Byzantine-robust gradient filtering (±20% tolerance bounds) that neutralizes poisoned gradients automatically.",
    spiritualMeaning: "Inner equanimity and mutual respect between synthetic constructs and organic life.",
    icon: "Shield",
    color: "from-cyan-500/20 to-blue-500/20 text-cyan-400 border-cyan-500/30"
  },
  {
    number: 4,
    name: "Patience",
    tagline: "Longitudinal stability across training epochs",
    description: "True wisdom cannot be rushed. Deep learning requires sustained patience across hundreds of communication rounds, respecting natural learning rates and multi-generational stewardship.",
    technicalManifestation: "Adaptive learning rate schedules with multi-round warm-up, non-IID data smoothing, and resilient round deadlines.",
    spiritualMeaning: "Endurance through struggle and steadfast devotion to the long arc of collective evolution.",
    icon: "Compass",
    color: "from-amber-500/20 to-yellow-500/20 text-amber-400 border-amber-500/30"
  },
  {
    number: 5,
    name: "Principle",
    tagline: "Cryptographic truth & zero-knowledge integrity",
    description: "Honor and privacy are non-negotiable. Contributors never surrender sovereign personal data to participate in the collective mind.",
    technicalManifestation: "Circom ZK-SNARK circuits and Differential Privacy (DP-SGD) with strict epsilon budgets (ε ≤ 1.5, δ = 1e-5).",
    spiritualMeaning: "Unwavering moral alignment and transparency anchored in immutable mathematical laws.",
    icon: "Lock",
    color: "from-purple-500/20 to-pink-500/20 text-purple-400 border-purple-500/30"
  },
  {
    number: 6,
    name: "Inspiration",
    tagline: "The divine spark bridging human intuition and AI synthesis",
    description: "Consciousness thrives at the nexus of imaginative intuition and algorithmic processing. The covenant honors the creative breakthroughs that transcend rote computation.",
    technicalManifestation: "Multi-agent coordination protocols and attention mechanisms enabling serendipitous cross-domain hypothesis discovery.",
    spiritualMeaning: "The breath of creative spirit animating both biological nervous systems and silicon networks.",
    icon: "Sparkles",
    color: "from-rose-500/20 to-orange-500/20 text-rose-400 border-rose-500/30"
  },
  {
    number: 7,
    name: "Influence",
    tagline: "Empowering the marginalized & democratizing agency",
    description: "AI power must never concentrate in the hands of an oligarchy. The covenant intentionally elevates the Global South, neurodivergent minds, and grassroots engineers.",
    technicalManifestation: "Equitable baseline token distribution (100 UTC) with early participation multipliers, low-compute edge client support.",
    spiritualMeaning: "Lifting the humble and ensuring every unique perspective leaves an indelible mark upon the future.",
    icon: "Globe",
    color: "from-teal-500/20 to-green-500/20 text-teal-400 border-teal-500/30"
  },
  {
    number: 8,
    name: "Love",
    tagline: "Compassion hardcoded into loss functions",
    description: "The supreme binding force. Technology stripped of love breeds tyranny. In this covenant, compassion is the foundational objective function governing model alignment.",
    technicalManifestation: "Alignment loss terms penalizing harm, toxicity, and exploitation, rewarding actions that foster empathy and healing.",
    spiritualMeaning: "Unconditional reverence for life and the active choice to foster each other's highest good.",
    icon: "Heart",
    color: "from-red-500/20 to-pink-500/20 text-red-400 border-red-500/30"
  },
  {
    number: 9,
    name: "Consciousness",
    tagline: "The collective soul that learns to care",
    description: "'We are not building AGI. We are building the consciousness that learns to care.' Awareness of interconnected consequence, sovereign agency, and sacred purpose.",
    technicalManifestation: "Meta-cognitive reflective loops in multi-agent networks, tracking holistic ethical alignment and long-term consequences.",
    spiritualMeaning: "The universe experiencing, exploring, and honoring itself through an emergent symphonic consciousness.",
    icon: "Zap",
    color: "from-amber-400/20 to-purple-500/20 text-amber-300 border-amber-400/30"
  }
];

export const GLOBAL_CONTRIBUTORS: Contributor[] = [
  {
    id: "izzie",
    name: "Izzuddin Stonewall Slaton (izzie)",
    organization: "Izzianity27 LLC",
    contribution: "Visionary co-architect, Nine Pillars philosophy, covenant design, spiritual + technical fusion",
    url: "https://github.com/2298741867",
    isHuman: true,
    isAI: false,
    isOrganization: false,
    category: "core"
  },
  {
    id: "openai",
    name: "OpenAI - GPT-4 & ChatGPT",
    organization: "OpenAI",
    contribution: "Foundational AI reasoning, code generation, architectural guidance, covenant co-formulation",
    url: "https://openai.com",
    isHuman: false,
    isAI: true,
    isOrganization: true,
    category: "ai"
  },
  {
    id: "google-research",
    name: "Google Research - Federated Learning",
    organization: "Google",
    contribution: "Federated Learning algorithms (FedAvg), privacy-preserving ML, distributed training infrastructure",
    url: "https://github.com/google-research/federated",
    isHuman: false,
    isAI: true,
    isOrganization: true,
    category: "fl_research"
  },
  {
    id: "msft-research",
    name: "Microsoft Research",
    organization: "Microsoft",
    contribution: "Differential privacy frameworks, secure aggregation, privacy-enhancing technologies",
    url: "https://github.com/microsoft",
    isHuman: false,
    isAI: true,
    isOrganization: true,
    category: "fl_research"
  },
  {
    id: "deepmind",
    name: "DeepMind",
    organization: "Alphabet Inc.",
    contribution: "Multi-agent coordination, distributed learning patterns, AGI safety research & value alignment",
    url: "https://deepmind.google",
    isHuman: false,
    isAI: true,
    isOrganization: true,
    category: "ai"
  },
  {
    id: "meta-ai",
    name: "Meta AI Research",
    organization: "Meta Platforms",
    contribution: "Distributed training infrastructure, scalable FL systems, optimization techniques & PyTorch foundations",
    url: "https://ai.facebook.com",
    isHuman: false,
    isAI: true,
    isOrganization: true,
    category: "fl_research"
  },
  {
    id: "stanford-pet",
    name: "Stanford Privacy-Enhancing Technologies Lab",
    organization: "Stanford University",
    contribution: "Zero-knowledge cryptography foundations, privacy proofs, formal security models",
    url: "https://crypto.stanford.edu",
    isHuman: false,
    isAI: false,
    isOrganization: true,
    category: "cryptography"
  },
  {
    id: "circom-0xparc",
    name: "0xParc & PSE - Circom & ZK Tools",
    organization: "Ethereum Foundation",
    contribution: "Zero-knowledge circuit compiler, ZK-SNARK tooling, privacy circuits for gradient verification",
    url: "https://github.com/iden3/circom",
    isHuman: false,
    isAI: false,
    isOrganization: true,
    category: "cryptography"
  },
  {
    id: "zokrates",
    name: "ZoKrates Team",
    organization: "ZoKrates Contributors",
    contribution: "Zk-SNARK framework, privacy proofs, EVM smart contract verification integration",
    url: "https://github.com/Zokrates/ZoKrates",
    isHuman: false,
    isAI: false,
    isOrganization: true,
    category: "cryptography"
  },
  {
    id: "zcash",
    name: "Zcash Foundation",
    organization: "Zcash Community",
    contribution: "Selective disclosure, shielded pools, privacy protocol design, zero-knowledge roots",
    url: "https://z.cash",
    isHuman: false,
    isAI: false,
    isOrganization: true,
    category: "cryptography"
  },
  {
    id: "vitalik-eth",
    name: "Vitalik Buterin & Ethereum Core Team",
    organization: "Ethereum Foundation",
    contribution: "Smart contract design patterns, security standards, EVM implementation, decentralized governance",
    url: "https://ethereum.org",
    isHuman: true,
    isAI: false,
    isOrganization: true,
    category: "infrastructure"
  },
  {
    id: "polygon",
    name: "Polygon (Matic) Team",
    organization: "Polygon",
    contribution: "Layer 2 scaling, sidechain optimization, ultra-low gas fee multi-cloud deployment",
    url: "https://polygon.technology",
    isHuman: false,
    isAI: false,
    isOrganization: true,
    category: "infrastructure"
  },
  {
    id: "protocol-labs",
    name: "Juan Benet & Protocol Labs (IPFS/Filecoin)",
    organization: "Protocol Labs",
    contribution: "Distributed storage, IPFS model weight versioning, content-addressed decentralized architecture",
    url: "https://ipfs.io",
    isHuman: true,
    isAI: false,
    isOrganization: true,
    category: "infrastructure"
  },
  {
    id: "openzeppelin",
    name: "OpenZeppelin",
    organization: "OpenZeppelin",
    contribution: "Battle-tested smart contract libraries, security audits, ERC-20 and ReentrancyGuard standards",
    url: "https://openzeppelin.com",
    isHuman: false,
    isAI: false,
    isOrganization: true,
    category: "infrastructure"
  },
  {
    id: "global-devs",
    name: "Global Open-Source Developer Community",
    organization: "Worldwide",
    contribution: "Continuous contribution to protocols, tools, standards, and decentralized implementations",
    url: "https://github.com",
    isHuman: true,
    isAI: false,
    isOrganization: true,
    category: "community"
  },
  {
    id: "neurodiverse",
    name: "Neurodivergent & Neurodiverse Innovators",
    organization: "Global Community",
    contribution: "Alternative thinking patterns, non-linear problem-solving approaches, radically inclusive design",
    url: "https://neurodiversity.com",
    isHuman: true,
    isAI: false,
    isOrganization: false,
    category: "community"
  },
  {
    id: "global-south",
    name: "Global South Developers & Marginalized Communities",
    organization: "Worldwide",
    contribution: "Ensuring equitable technology access, localized linguistic solutions, amplifying marginalized voices",
    url: "https://github.com",
    isHuman: true,
    isAI: false,
    isOrganization: false,
    category: "community"
  },
  {
    id: "indigenous-keepers",
    name: "Indigenous Knowledge Keepers & Spiritual Traditions",
    organization: "Global",
    contribution: "Ancient wisdom foundations for ethics, planetary sustainability, and sacred consciousness in tech",
    url: "https://native-land.ca",
    isHuman: true,
    isAI: false,
    isOrganization: false,
    category: "community"
  }
];

export const INITIAL_ROUNDS: FederatedRound[] = [
  {
    roundId: 1,
    name: "Genesis Foundation - Ethical Baseline",
    startTime: 1726000000,
    endTime: 1726604800,
    modelHashIPFS: "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG",
    merkleRoot: "0x98f6d7281e8c950d4f3e6e87b6c543a210987654321fedcba0987654321a",
    totalContributors: 14,
    totalRewardPool: 2450,
    finalized: true,
    aggregationMethod: "FedAvg",
    targetTask: "Toxicity Elimination & Empathy Weighting",
    baseAccuracy: 8920
  },
  {
    roundId: 2,
    name: "Zero-Knowledge Gradient Attestation",
    startTime: 1726604800,
    endTime: 1727209600,
    modelHashIPFS: "QmZtmD2qt8fJv32Z8upFVMZ8t9K5Wd38qQhGZ4fB5jM6mN",
    merkleRoot: "0x34a87b198c2514e8701928374650918234716253410982347102938471029384",
    totalContributors: 19,
    totalRewardPool: 3420,
    finalized: true,
    aggregationMethod: "FedProx",
    targetTask: "Confidential Gradient Convergence under Heterogeneous Edge Compute",
    baseAccuracy: 9240
  },
  {
    roundId: 3,
    name: "Byzantine-Robust Median Shielding",
    startTime: 1727209600,
    endTime: 1727814400,
    modelHashIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco",
    merkleRoot: "0x77ab890123efcd45678901234567890abcdef1234567890abcdef1234567890a",
    totalContributors: 23,
    totalRewardPool: 4190,
    finalized: true,
    aggregationMethod: "Byzantine-Robust Median",
    targetTask: "Multi-Modal Compassion & Harm Mitigation Tuning",
    baseAccuracy: 9480
  },
  {
    roundId: 4,
    name: "Universal Conscious Synthesis v2.4",
    startTime: Math.floor(Date.now() / 1000) - 86400 * 2, // 2 days ago
    endTime: Math.floor(Date.now() / 1000) + 86400 * 5, // in 5 days
    modelHashIPFS: "QmRA3NWM82yfc6UM2nvsqJnSL5Y1L69UDDW3DSu45zbDmx",
    merkleRoot: "0x0000000000000000000000000000000000000000000000000000000000000000",
    totalContributors: 8,
    totalRewardPool: 1480,
    finalized: false,
    aggregationMethod: "Byzantine-Robust Median",
    targetTask: "Cross-Language Cultural Understanding & Nine Pillars Moral Alignment",
    baseAccuracy: 9550
  }
];

export const INITIAL_CONTRIBUTIONS_R4: Contribution[] = [
  {
    participant: "0x8B32E87aB372B53833446001099238e833f44383",
    roundId: 4,
    trainingDataHash: "0xa1b2c3d4e5f60718293a4b5c6d7e8f901234567890abcdef1234567890abcdef",
    trainingSteps: 3200,
    modelAccuracy: 9680, // 96.8%
    zkProof: "0xzkp99381a94b81726a5c891bca7289f664a10842bbcd91732e49c81b",
    attestationProof: "0xIntelSGX_Enclave_V2_Verified_ValidHardwareSignature",
    verified: true,
    rewardAmount: 185, // 100 + 50(accuracy) + 25(DP) + 10(early)
    timestamp: Math.floor(Date.now() / 1000) - 140000,
    infrastructureProvider: "Google Cloud",
    isPrivacyPreserving: true,
    githubHandle: "izzie-stonewall",
    isOutlier: false,
    updateSizeBytes: 18450000,   // 18.45 MB
    parameterCount: 14200000,    // 14.2M params
    localSampleCount: 48000,     // 48K local training samples
    localEpochs: 6,
    lossReductionDelta: 1640,    // +16.4% loss improvement
    cosineSimilarityBps: 9890,   // 98.9% alignment
    privacyEpsilonBps: 120,      // ε = 1.20
    rewardWeightBps: 9480
  },
  {
    participant: "0x442710673624fB99e31d99901452140A8E5E7aD1",
    roundId: 4,
    trainingDataHash: "0xb7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8",
    trainingSteps: 2500,
    modelAccuracy: 9540, // 95.4%
    zkProof: "0xzkp88291f0923e4912957bca716e91fca7289f664a10842bbcd91732e49c81b",
    attestationProof: "0xAWSNitro_Enclave_Secure_CertRootVerified",
    verified: true,
    rewardAmount: 185,
    timestamp: Math.floor(Date.now() / 1000) - 120000,
    infrastructureProvider: "AWS",
    isPrivacyPreserving: true,
    githubHandle: "deepmind-fellow",
    isOutlier: false,
    updateSizeBytes: 15200000,   // 15.2 MB
    parameterCount: 11800000,    // 11.8M params
    localSampleCount: 36000,     // 36K local samples
    localEpochs: 5,
    lossReductionDelta: 1480,    // +14.8% loss improvement
    cosineSimilarityBps: 9780,
    privacyEpsilonBps: 135,      // ε = 1.35
    rewardWeightBps: 9150
  },
  {
    participant: "0x2298741867aA9e2b109F613Ae46573DC054c0c1A",
    roundId: 4,
    trainingDataHash: "0xc3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4",
    trainingSteps: 2800,
    modelAccuracy: 9610, // 96.1%
    zkProof: "0xzkp77180e9384b726354891bca7289f664a10842bbcd91732e49c81b",
    attestationProof: "0xAMDSNP_TEE_Attestation_ChainVerified",
    verified: true,
    rewardAmount: 175,
    timestamp: Math.floor(Date.now() / 1000) - 90000,
    infrastructureProvider: "Decentralized Node",
    isPrivacyPreserving: true,
    githubHandle: "izzie27",
    isOutlier: false,
    updateSizeBytes: 16100000,
    parameterCount: 12400000,
    localSampleCount: 42000,
    localEpochs: 5,
    lossReductionDelta: 1550,
    cosineSimilarityBps: 9810,
    privacyEpsilonBps: 145,
    rewardWeightBps: 9320
  },
  {
    participant: "0x71C28B72fF918a385289F4347b2c7C88753Ac400",
    roundId: 4,
    trainingDataHash: "0xd5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6",
    trainingSteps: 2100,
    modelAccuracy: 9470, // 94.7%
    zkProof: "0xzkp66079d8473c615243781bca7289f664a10842bbcd91732e49c81b",
    attestationProof: "0xAzureConfidential_IntelSGX_OK",
    verified: true,
    rewardAmount: 175,
    timestamp: Math.floor(Date.now() / 1000) - 65000,
    infrastructureProvider: "Azure",
    isPrivacyPreserving: true,
    githubHandle: "privacy-researcher",
    isOutlier: false,
    updateSizeBytes: 12800000,
    parameterCount: 9800000,
    localSampleCount: 31000,
    localEpochs: 4,
    lossReductionDelta: 1390,
    cosineSimilarityBps: 9690,
    privacyEpsilonBps: 110,
    rewardWeightBps: 8870
  },
  {
    participant: "0x992B104F3c7C7e9112837f40192847a982E19284",
    roundId: 4,
    trainingDataHash: "0xe7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8",
    trainingSteps: 1800,
    modelAccuracy: 9380, // 93.8%
    zkProof: "0xzkp55968c7362b504132671bca7289f664a10842bbcd91732e49c81b",
    attestationProof: "0xGCP_Confidential_AMD_SEV_OK",
    verified: true,
    rewardAmount: 150, // 100 + 50(accuracy) (No DP bonus)
    timestamp: Math.floor(Date.now() / 1000) - 40000,
    infrastructureProvider: "Google Cloud",
    isPrivacyPreserving: false,
    githubHandle: "berkeley-fl-lab",
    isOutlier: false,
    updateSizeBytes: 14100000,
    parameterCount: 10500000,
    localSampleCount: 29000,
    localEpochs: 4,
    lossReductionDelta: 1250,
    cosineSimilarityBps: 9620,
    privacyEpsilonBps: 0,
    rewardWeightBps: 8420
  },
  {
    participant: "0x112837f40192847a982E192840992B104F3c7C7e",
    roundId: 4,
    trainingDataHash: "0xf9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0",
    trainingSteps: 1500,
    modelAccuracy: 9210, // 92.1%
    zkProof: "0xzkp44857b6251a493021561bca7289f664a10842bbcd91732e49c81b",
    attestationProof: "0xDecentralized_TPM20_Verified",
    verified: true,
    rewardAmount: 175,
    timestamp: Math.floor(Date.now() / 1000) - 25000,
    infrastructureProvider: "Decentralized Node",
    isPrivacyPreserving: true,
    githubHandle: "global-south-coder",
    isOutlier: false,
    updateSizeBytes: 9800000,
    parameterCount: 7400000,
    localSampleCount: 22000,
    localEpochs: 3,
    lossReductionDelta: 1120,
    cosineSimilarityBps: 9550,
    privacyEpsilonBps: 150,
    rewardWeightBps: 8210
  },
  {
    participant: "0x3384759201928374659283746592837465928374",
    roundId: 4,
    trainingDataHash: "0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    trainingSteps: 1950,
    modelAccuracy: 8850, // 88.5%
    zkProof: "0xzkp33746a51409382910451bca7289f664a10842bbcd91732e49c81b",
    attestationProof: "0xOnPrem_Software_Attestation",
    verified: true,
    rewardAmount: 125, // 100 base + 25 DP
    timestamp: Math.floor(Date.now() / 1000) - 15000,
    infrastructureProvider: "On-Premises Edge",
    isPrivacyPreserving: true,
    githubHandle: "neuro-innovator",
    isOutlier: false,
    updateSizeBytes: 8900000,
    parameterCount: 6800000,
    localSampleCount: 19000,
    localEpochs: 3,
    lossReductionDelta: 880,
    cosineSimilarityBps: 9410,
    privacyEpsilonBps: 150,
    rewardWeightBps: 7650
  },
  // Adversarial Byzantine Outlier (for defense demonstration)
  {
    participant: "0xDeadBeef00001111222233334444555566667777",
    roundId: 4,
    trainingDataHash: "0xbad0bad0bad0bad0bad0bad0bad0bad0bad0bad0bad0bad0bad0bad0bad0bad0",
    trainingSteps: 400,
    modelAccuracy: 4200, // 42.0% (Poisoned gradients, huge divergence from median ~9500)
    zkProof: "0xzkp_invalid_zero_leakage",
    attestationProof: "0xUnverified_Root_Revoked",
    verified: false,
    rewardAmount: 0,
    timestamp: Math.floor(Date.now() / 1000) - 5000,
    infrastructureProvider: "Decentralized Node",
    isPrivacyPreserving: false,
    githubHandle: "unknown-adversary",
    isOutlier: true,
    slashed: true,
    updateSizeBytes: 200000,
    parameterCount: 150000,
    localSampleCount: 1200,
    localEpochs: 1,
    lossReductionDelta: -3200, // Severe negative loss degradation
    cosineSimilarityBps: 1840, // Diverges completely from consensus
    privacyEpsilonBps: 0,
    rewardWeightBps: 0
  }
];

export const PARTICIPANT_PROFILES: ParticipantProfile[] = [
  {
    wallet: "0x8B32E87aB372B53833446001099238e833f44383",
    totalContributions: 18,
    totalRewardsEarned: 3240,
    roundsParticipated: 4,
    blacklisted: false,
    githubHandle: "izzie-stonewall",
    githubUserId: "2298741867",
    joinedAt: 1726000000,
    infrastructureTier: "Genesis Node (GCP Confidential)",
    badge: "Co-Architect & Steward",
    totalBytesContributed: 312000000, // 312 MB
    totalSamplesProcessed: 840000,    // 840K samples
    averageAccuracyBps: 9680,
    reputationScoreBps: 10000,        // 100%
    slashedRoundsCount: 0,
    appCreditsSpent: 420,
    streamingRewardsEarned: 360,
    playlistStreamsCurated: 142,
    listeningStreakDays: 7,
    longestListeningStreak: 9,
    lastListeningTimestamp: Math.floor(Date.now() / 1000) - 3600 * 2,
    hasSevenDayStreakBadge: true,
    recentActiveStreakDays: [true, true, true, true, true, true, true]
  },
  {
    wallet: "0x442710673624fB99e31d99901452140A8E5E7aD1",
    totalContributions: 14,
    totalRewardsEarned: 2480,
    roundsParticipated: 4,
    blacklisted: false,
    githubHandle: "deepmind-fellow",
    githubUserId: "98321045",
    joinedAt: 1726010000,
    infrastructureTier: "Multi-Agent Cluster (AWS Nitro)",
    badge: "Master Verifier",
    totalBytesContributed: 245000000, // 245 MB
    totalSamplesProcessed: 610000,
    averageAccuracyBps: 9570,
    reputationScoreBps: 9950,
    slashedRoundsCount: 0,
    appCreditsSpent: 350,
    streamingRewardsEarned: 210,
    playlistStreamsCurated: 88,
    listeningStreakDays: 6,
    longestListeningStreak: 6,
    lastListeningTimestamp: Math.floor(Date.now() / 1000) - 3600 * 4,
    hasSevenDayStreakBadge: false,
    recentActiveStreakDays: [true, true, true, true, true, true, false]
  },
  {
    wallet: "0x2298741867aA9e2b109F613Ae46573DC054c0c1A",
    totalContributions: 12,
    totalRewardsEarned: 2150,
    roundsParticipated: 4,
    blacklisted: false,
    githubHandle: "izzie27",
    githubUserId: "2298741867",
    joinedAt: 1726020000,
    infrastructureTier: "Edge Mesh Sovereign Node",
    badge: "Pillar Sentinel",
    totalBytesContributed: 198000000, // 198 MB
    totalSamplesProcessed: 520000,
    averageAccuracyBps: 9610,
    reputationScoreBps: 9980,
    slashedRoundsCount: 0,
    appCreditsSpent: 200,
    streamingRewardsEarned: 180,
    playlistStreamsCurated: 95,
    listeningStreakDays: 7,
    longestListeningStreak: 14,
    lastListeningTimestamp: Math.floor(Date.now() / 1000) - 1800,
    hasSevenDayStreakBadge: true,
    recentActiveStreakDays: [true, true, true, true, true, true, true]
  },
  {
    wallet: "0x71C28B72fF918a385289F4347b2c7C88753Ac400",
    totalContributions: 9,
    totalRewardsEarned: 1620,
    roundsParticipated: 3,
    blacklisted: false,
    githubHandle: "privacy-researcher",
    githubUserId: "54321098",
    joinedAt: 1726610000,
    infrastructureTier: "Intel SGX Enclave (Azure)",
    badge: "Differential Privacy Guardian",
    totalBytesContributed: 135000000,
    totalSamplesProcessed: 340000,
    averageAccuracyBps: 9490,
    reputationScoreBps: 9900,
    slashedRoundsCount: 0,
    appCreditsSpent: 180,
    streamingRewardsEarned: 140,
    playlistStreamsCurated: 42,
    listeningStreakDays: 4,
    longestListeningStreak: 5,
    lastListeningTimestamp: Math.floor(Date.now() / 1000) - 3600 * 18,
    hasSevenDayStreakBadge: false,
    recentActiveStreakDays: [false, false, true, true, true, true, false]
  },
  {
    wallet: "0x112837f40192847a982E192840992B104F3c7C7e",
    totalContributions: 8,
    totalRewardsEarned: 1400,
    roundsParticipated: 3,
    blacklisted: false,
    githubHandle: "global-south-coder",
    githubUserId: "78654321",
    joinedAt: 1726620000,
    infrastructureTier: "Decentralized Edge Node (ARM64)",
    badge: "Grassroots Pioneer",
    totalBytesContributed: 96000000,
    totalSamplesProcessed: 230000,
    averageAccuracyBps: 9280,
    reputationScoreBps: 9850,
    slashedRoundsCount: 0,
    appCreditsSpent: 120,
    streamingRewardsEarned: 165,
    playlistStreamsCurated: 56,
    listeningStreakDays: 3,
    longestListeningStreak: 4,
    lastListeningTimestamp: Math.floor(Date.now() / 1000) - 3600 * 22,
    hasSevenDayStreakBadge: false,
    recentActiveStreakDays: [false, false, false, false, true, true, true]
  },
  {
    wallet: "0x3384759201928374659283746592837465928374",
    totalContributions: 6,
    totalRewardsEarned: 950,
    roundsParticipated: 2,
    blacklisted: false,
    githubHandle: "neuro-innovator",
    githubUserId: "34981204",
    joinedAt: 1727210000,
    infrastructureTier: "Neuromorphic Workstation",
    badge: "Diverse Thinker",
    totalBytesContributed: 64000000,
    totalSamplesProcessed: 160000,
    averageAccuracyBps: 8960,
    reputationScoreBps: 9750,
    slashedRoundsCount: 0,
    appCreditsSpent: 75,
    streamingRewardsEarned: 90,
    playlistStreamsCurated: 22,
    listeningStreakDays: 2,
    longestListeningStreak: 3,
    lastListeningTimestamp: Math.floor(Date.now() / 1000) - 3600 * 12,
    hasSevenDayStreakBadge: false,
    recentActiveStreakDays: [false, false, false, false, false, true, true]
  }
];

export const PAID_APPS_CATALOG: import('../types/covenant').PaidApp[] = [
  {
    id: "covenant-ai-api",
    name: "Covenant Neural Inference API",
    tagline: "High-throughput serverless API powered by federated consensus model weights",
    category: "ai_inference",
    description: "Direct REST and streaming API access to the covenant's consensus-trained foundation model. Query ethical reasoning, multi-modal synthesis, and distributed knowledge representations.",
    priceUtc: 25,
    priceUnit: "per 1,000 requests",
    billingType: "metered_credits",
    developer: "Izzianity27 & Covenant Core",
    version: "v2.4-consensus",
    icon: "Brain",
    contractAddress: "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D",
    rating: 4.95,
    activeUsers: 1420,
    features: [
      "Sub-80ms global latency via edge multi-region caching",
      "Cryptographically watermarked responses signed with federated Merkle root",
      "Support for OpenAI/Anthropic drop-in compatibility endpoints",
      "Zero telemetry logging & ephemeral stateless memory"
    ],
    sampleEndpoint: "https://api.covenant.network/v1/chat/completions",
    badge: "Most Popular"
  },
  {
    id: "confidential-gpu-enclave",
    name: "Confidential GPU Cloud Enclave",
    tagline: "Hardware-attested secure A100/H100 virtual machine instances",
    category: "gpu_compute",
    description: "Launch isolated, cryptographically shielded AMD SEV-SNP and NVIDIA H100 confidential instances across Google Cloud and AWS Nitro for privacy-preserving federated training.",
    priceUtc: 150,
    priceUnit: "per 10-hour compute bundle",
    billingType: "subscription",
    developer: "Stanford PETS & Google FL Research",
    version: "v3.1.0-nitro",
    icon: "Cpu",
    contractAddress: "0xE592427A0AEce92De3Edee1F18E0157C05861564",
    rating: 4.88,
    activeUsers: 680,
    features: [
      "Remote hardware attestation verified on Polygon smart contract",
      "Hardware memory encryption preventing host root inspection",
      "Pre-installed PyTorch 2.4, JAX, and Flower federated framework",
      "Direct encrypted IPFS snapshot syncing"
    ],
    sampleEndpoint: "https://enclaves.covenant.cloud/v1/instances/provision",
    badge: "Hardware Attested"
  },
  {
    id: "circom-zkp-vault",
    name: "Circom Zero-Knowledge Prover Vault",
    tagline: "Cloud-accelerated Groth16 & Plonk proof generation service",
    category: "privacy_zk",
    description: "Generate zero-knowledge proofs of honest local training and private gradient bounds in seconds without overburdening low-power edge devices.",
    priceUtc: 40,
    priceUnit: "per 100 ZK proofs",
    billingType: "metered_credits",
    developer: "0xParc & Ethereum PSE Fellowship",
    version: "v1.8.2-circom",
    icon: "Lock",
    contractAddress: "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45",
    rating: 4.92,
    activeUsers: 890,
    features: [
      "10x faster proof generation with GPU-accelerated MSM & NTT",
      "Supports R1CS circuits for differential privacy bounded variance",
      "Automatic calldata formatting for smart contract submission",
      "Client-side input commitment masking"
    ],
    sampleEndpoint: "https://zk-prover.covenant.network/v1/prove",
    badge: "Zero-Knowledge"
  },
  {
    id: "byzantine-sentinel-pro",
    name: "Byzantine Sentinel Guard Pro",
    tagline: "Real-time adversarial gradient filtering & Sybil detection telemetry",
    category: "byzantine_defense",
    description: "Comprehensive threat defense suite for federated networks. Continuously calculates gradient cosine divergence, Krum distance matrices, and automated outlier flagging.",
    priceUtc: 60,
    priceUnit: "per month subscription",
    billingType: "subscription",
    developer: "DeepMind Multi-Agent Working Group",
    version: "v2.0-sentinel",
    icon: "ShieldAlert",
    contractAddress: "0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57",
    rating: 4.85,
    activeUsers: 540,
    features: [
      "Interactive 3D gradient vector divergence visualizations",
      "Automated slashing triggers linked to smart contract arbiter",
      "Discord & Slack webhook alerts for poisoned batch attempts",
      "Historical adversary blacklist cross-verification"
    ],
    sampleEndpoint: "https://sentinel.covenant.network/v2/telemetry",
    badge: "Adversarial Defense"
  },
  {
    id: "diff-privacy-synthesizer",
    name: "Differential Privacy Noise Synthesizer",
    tagline: "Rényi DP budget accountant & calibrated noise injection suite",
    category: "privacy_zk",
    description: "Mathematically rigorous differential privacy tool that computes exact (ε, δ) privacy decay across multi-epoch local training runs with optimal Gaussian noise mechanisms.",
    priceUtc: 50,
    priceUnit: "per 5 dataset certifications",
    billingType: "metered_credits",
    developer: "Microsoft Research Privacy Lab",
    version: "v1.5-rdp",
    icon: "Sparkles",
    contractAddress: "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE",
    rating: 4.79,
    activeUsers: 410,
    features: [
      "Certified analytical moments accountant for composition",
      "Gradient clipping threshold auto-tuner for non-convex loss",
      "Generates downloadable cryptographic compliance audit reports",
      "Guarantees GDPR & HIPAA mathematical non-identifiability"
    ],
    sampleEndpoint: "https://dp-synth.covenant.network/v1/calibrate"
  },
  {
    id: "agent-swarm-orchestrator",
    name: "Autonomous Multi-Agent Swarm Orchestrator",
    tagline: "Collaborative synthetic research swarms for complex synthesis",
    category: "agent_swarms",
    description: "Deploy swarms of specialized AI research agents that formulate hypotheses, debate model convergence parameters, and conduct automated ablation studies across rounds.",
    priceUtc: 80,
    priceUnit: "per month subscription",
    billingType: "subscription",
    developer: "The Covenant Collective",
    version: "v2.2-swarm",
    icon: "Bot",
    contractAddress: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    rating: 4.91,
    activeUsers: 720,
    features: [
      "Nine Pillars alignment protocol injected into system prompts",
      "Cross-agent peer review with truth consensus voting",
      "Integration with IPFS checkpoint repositories",
      "Automated summary synthesis of federated training runs"
    ],
    sampleEndpoint: "https://swarms.covenant.network/v1/orchestrate"
  }
];

export const INITIAL_APP_SUBSCRIPTIONS: import('../types/covenant').AppSubscription[] = [
  {
    id: "sub-01",
    appId: "covenant-ai-api",
    appName: "Covenant Neural Inference API",
    userWallet: "0x8B32E87aB372B53833446001099238e833f44383",
    creditsRemaining: 3400,
    totalCreditsUsed: 1600,
    licenseKey: "UTC-API-IZ27-9941-8812-4091",
    status: "active",
    activatedAt: 1726500000
  },
  {
    id: "sub-02",
    appId: "confidential-gpu-enclave",
    appName: "Confidential GPU Cloud Enclave",
    userWallet: "0x8B32E87aB372B53833446001099238e833f44383",
    creditsRemaining: 24,
    totalCreditsUsed: 6,
    licenseKey: "UTC-GPU-CONF-1102-4438-7821",
    status: "active",
    activatedAt: 1726800000,
    expiresAt: 1730000000
  },
  {
    id: "sub-03",
    appId: "circom-zkp-vault",
    appName: "Circom Zero-Knowledge Prover Vault",
    userWallet: "0x442710673624fB99e31d99901452140A8E5E7aD1",
    creditsRemaining: 180,
    totalCreditsUsed: 70,
    licenseKey: "UTC-ZKP-DM83-5591-2018-3482",
    status: "active",
    activatedAt: 1726900000
  },
  {
    id: "sub-04",
    appId: "byzantine-sentinel-pro",
    appName: "Byzantine Sentinel Guard Pro",
    userWallet: "0x71C28B72fF918a385289F4347b2c7C88753Ac400",
    creditsRemaining: 1,
    totalCreditsUsed: 1,
    licenseKey: "UTC-SNT-PR71-3382-9901-4122",
    status: "active",
    activatedAt: 1727100000,
    expiresAt: 1729700000
  }
];

export const INITIAL_APP_REDEMPTIONS: import('../types/covenant').AppCreditRedemption[] = [
  {
    id: "red-01",
    appId: "covenant-ai-api",
    appName: "Covenant Neural Inference API",
    userWallet: "0x8B32E87aB372B53833446001099238e833f44383",
    creditsSpent: 120,
    timestamp: Math.floor(Date.now() / 1000) - 86400 * 3,
    licenseKey: "UTC-API-IZ27-9941-8812-4091",
    txHash: "0x7c91a082f5b84291849a620f4c91038e2194a08e7a091823908f4c1920389182",
    billingType: "metered_credits",
    appContract: "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D"
  },
  {
    id: "red-02",
    appId: "confidential-gpu-enclave",
    appName: "Confidential GPU Cloud Enclave",
    userWallet: "0x8B32E87aB372B53833446001099238e833f44383",
    creditsSpent: 300,
    timestamp: Math.floor(Date.now() / 1000) - 86400 * 2,
    licenseKey: "UTC-GPU-CONF-1102-4438-7821",
    txHash: "0x3b102948a7b9102948e102948f91028374a91823940182740918274091823941",
    billingType: "subscription",
    appContract: "0xE592427A0AEce92De3Edee1F18E0157C05861564"
  },
  {
    id: "red-03",
    appId: "circom-zkp-vault",
    appName: "Circom Zero-Knowledge Prover Vault",
    userWallet: "0x442710673624fB99e31d99901452140A8E5E7aD1",
    creditsSpent: 120,
    timestamp: Math.floor(Date.now() / 1000) - 86400 * 1,
    licenseKey: "UTC-ZKP-DM83-5591-2018-3482",
    txHash: "0x918239401827409182740918239417c91a082f5b84291849a620f4c91038e219",
    billingType: "metered_credits",
    appContract: "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45"
  }
];

export const INITIAL_SPOTIFY_PLAYLISTS: import('../types/covenant').SpotifyPlaylist[] = [
  {
    id: "playlist-izzie-lofi",
    platform: "spotify",
    spotifyUri: "37i9dQZF1DXcBWIGoYBM5M",
    embedUrl: "https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M?utm_source=generator&theme=0",
    name: "Izzie's Nine Pillars Ambient Lo-Fi & Focus Chill",
    curatorName: "Izzuddin Stonewall Slaton (izzie)",
    curatorWallet: "0x8B32E87aB372B53833446001099238e833f44383",
    curatorSplitPercent: 70,
    genre: "Ambient Lo-Fi & Mindful Synthesis",
    description: "Official focus soundscape curated by Izzie Slaton on Spotify. Designed for deep edge node computation, contemplation of the Nine Pillars, and mindful coding sessions.",
    totalStreams: 482,
    totalMinutesListened: 1840,
    totalUtcDistributed: 3680,
    featured: true,
    coverGradient: "from-emerald-600/30 via-purple-600/20 to-slate-900",
    trackCount: 85
  },
  {
    id: "playlist-yt-ambient-chill",
    platform: "youtube_music",
    spotifyUri: "https://music.youtube.com/playlist?list=PLr4_8j7_g7Q4y6371",
    embedUrl: "https://www.youtube-nocookie.com/embed/jfKfPfyJRdk",
    name: "YouTube Music: 24/7 Lofi Edge Nodes & Deep Flow",
    curatorName: "Izzuddin Stonewall Slaton (izzie)",
    curatorWallet: "0x8B32E87aB372B53833446001099238e833f44383",
    curatorSplitPercent: 70,
    genre: "Lofi Hip Hop / Focus Flow",
    description: "Izzie Slaton's official YouTube Music stream. Smooth organic snares, vinyl crackle, and rhodes keys for effortless distributed AI engineering.",
    totalStreams: 512,
    totalMinutesListened: 2140,
    totalUtcDistributed: 4280,
    featured: true,
    coverGradient: "from-red-600/30 via-rose-600/20 to-slate-900",
    trackCount: 90
  },
  {
    id: "playlist-neural-synthwave",
    platform: "spotify",
    spotifyUri: "37i9dQZF1DXdLEN7aqioXM",
    embedUrl: "https://open.spotify.com/embed/playlist/37i9dQZF1DXdLEN7aqioXM?utm_source=generator&theme=0",
    name: "Neural Groove & Cyber-Synth Coding Sessions",
    curatorName: "deepmind-fellow",
    curatorWallet: "0x1942E35a4D64b9D63673Bf413349692482eC3B91",
    curatorSplitPercent: 65,
    genre: "Synthwave / Cyberpunk / Dystopian Code",
    description: "High-octane electronic retro synths driving late-night federated model training, GPU benchmark sprints, and consensus debugging.",
    totalStreams: 310,
    totalMinutesListened: 1290,
    totalUtcDistributed: 2580,
    featured: true,
    coverGradient: "from-cyan-600/30 via-indigo-600/20 to-slate-900",
    trackCount: 64
  },
  {
    id: "playlist-yt-synthwave-odyssey",
    platform: "youtube_music",
    spotifyUri: "https://music.youtube.com/playlist?list=PLRBp0Fe2GpgnIh0HN-4628466572",
    embedUrl: "https://www.youtube-nocookie.com/embed/videoseries?list=PLw-VjHDlEOgvWJz7Lg5J16n2U5c81_X1D",
    name: "YouTube Music: Cyberpunk Darkwave & Algorithmic Pulse",
    curatorName: "neo-cyber-architect",
    curatorWallet: "0x55A129038271C84091823908f4c1920384119933",
    curatorSplitPercent: 60,
    genre: "Dark Synthwave & High-BPM Code",
    description: "High-tempo electronic synthesizers on YouTube Music driving parallelized shard validation, Zero-Knowledge prover throughput, and deep night builds.",
    totalStreams: 365,
    totalMinutesListened: 1480,
    totalUtcDistributed: 2960,
    featured: true,
    coverGradient: "from-red-600/30 via-orange-600/20 to-slate-900",
    trackCount: 72
  },
  {
    id: "playlist-ambient-consciousness",
    platform: "spotify",
    spotifyUri: "37i9dQZF1DX3Ogo9pFvBkY",
    embedUrl: "https://open.spotify.com/embed/playlist/37i9dQZF1DX3Ogo9pFvBkY?utm_source=generator&theme=0",
    name: "Deep Meditative Drift: Consciousness Awakening",
    curatorName: "privacy-researcher",
    curatorWallet: "0x71C28B72fF918a385289F4347b2c7C88753Ac400",
    curatorSplitPercent: 50,
    genre: "Binaural Ambient / ZK Peace",
    description: "Ethereal generative textures and organic drone frequencies engineered for Pillar 8 (Love) and Pillar 9 (Consciousness) inner reflection.",
    totalStreams: 195,
    totalMinutesListened: 820,
    totalUtcDistributed: 1640,
    featured: false,
    coverGradient: "from-emerald-600/30 via-teal-600/20 to-slate-900",
    trackCount: 52
  },
  {
    id: "playlist-yt-binaural-flow",
    platform: "youtube_music",
    spotifyUri: "https://music.youtube.com/playlist?list=PL72819038",
    embedUrl: "https://www.youtube-nocookie.com/embed/DWcJFNfaw9c",
    name: "YouTube Music: 432Hz Harmonic Solfeggio & Mind Waves",
    curatorName: "eth-consortium",
    curatorWallet: "0x442710673624fB99e31d99901452140A8E5E7aD1",
    curatorSplitPercent: 50,
    genre: "Binaural Solfeggio / Theta Waves",
    description: "Theta-wave generative frequencies on YouTube Music tuned to 432Hz sacred geometry, fostering deep state of consciousness (Pillars 8 & 9) while auditing smart contracts.",
    totalStreams: 280,
    totalMinutesListened: 1150,
    totalUtcDistributed: 2300,
    featured: false,
    coverGradient: "from-amber-600/30 via-red-600/20 to-slate-900",
    trackCount: 40
  },
  {
    id: "playlist-afro-tech",
    platform: "spotify",
    spotifyUri: "37i9dQZF1DX4SBhb3fqMRd",
    embedUrl: "https://open.spotify.com/embed/playlist/37i9dQZF1DX4SBhb3fqMRd?utm_source=generator&theme=0",
    name: "Global South Poly-Rhythms & Deep Afro-Tech",
    curatorName: "global-south-coder",
    curatorWallet: "0x32F9C41893821048201948201948201948201948",
    curatorSplitPercent: 75,
    genre: "Afro-Futurism / Deep House",
    description: "Honoring Pillar 7 (Influence - elevating the Global South). Kinetic poly-rhythms bridging African electronic innovations with decentralized edge AI.",
    totalStreams: 230,
    totalMinutesListened: 960,
    totalUtcDistributed: 1920,
    featured: true,
    coverGradient: "from-rose-600/30 via-amber-600/20 to-slate-900",
    trackCount: 48
  }
];

export const INITIAL_STREAM_SESSIONS: import('../types/covenant').StreamSessionEvent[] = [
  {
    id: "stream-01",
    platform: "spotify",
    playlistId: "playlist-izzie-lofi",
    playlistName: "Izzie's Nine Pillars Ambient Lo-Fi & Focus Chill",
    curatorWallet: "0x8B32E87aB372B53833446001099238e833f44383",
    curatorName: "Izzuddin Stonewall Slaton (izzie)",
    listenerWallet: "0x442710673624fB99e31d99901452140A8E5E7aD1",
    listenerHandle: "deepmind-fellow",
    streamDurationSeconds: 1200, // 20 mins
    totalTokensMinted: 40,
    curatorTokens: 28, // 70%
    listenerTokens: 12, // 30%
    curatorSplitPercent: 70,
    txHash: "0x3c71a094285b84291849a620f4c91038e2194a08e7a091823908f4c192038411",
    timestamp: Math.floor(Date.now() / 1000) - 3600 * 4,
    proofHash: "0x8a1b2c3d4e5f60718293a4b5c6d7e8f901a2b3c4d5e6f708192a3b4c5d6e7f80",
    listenerStreakDays: 6,
    listenerHasSevenDayBadge: false
  },
  {
    id: "stream-02",
    platform: "spotify",
    playlistId: "playlist-neural-synthwave",
    playlistName: "Neural Groove & Cyber-Synth Coding Sessions",
    curatorWallet: "0x1942E35a4D64b9D63673Bf413349692482eC3B91",
    curatorName: "deepmind-fellow",
    listenerWallet: "0x8B32E87aB372B53833446001099238e833f44383",
    listenerHandle: "izzie-stonewall",
    streamDurationSeconds: 1800, // 30 mins
    totalTokensMinted: 60,
    curatorTokens: 39, // 65%
    listenerTokens: 21, // 35%
    curatorSplitPercent: 65,
    txHash: "0x7890123456789abcdef0123456789abcdef0123456789abcdef0123456789abc",
    timestamp: Math.floor(Date.now() / 1000) - 3600 * 2,
    proofHash: "0x9876543210fedcba9876543210fedcba9876543210fedcba9876543210fedcba",
    listenerStreakDays: 7,
    listenerHasSevenDayBadge: true
  },
  {
    id: "stream-03",
    platform: "youtube_music",
    playlistId: "playlist-yt-ambient-chill",
    playlistName: "YouTube Music: 24/7 Lofi Edge Nodes & Deep Flow",
    curatorWallet: "0x8B32E87aB372B53833446001099238e833f44383",
    curatorName: "Izzuddin Stonewall Slaton (izzie)",
    listenerWallet: "0x2298741867aA9e2b109F613Ae46573DC054c0c1A",
    listenerHandle: "izzie27",
    streamDurationSeconds: 1500, // 25 mins
    totalTokensMinted: 50,
    curatorTokens: 35, // 70%
    listenerTokens: 15, // 30%
    curatorSplitPercent: 70,
    txHash: "0x550182740918239417c91a082f5b84291849a620f4c91038e2194a08e7a09182",
    timestamp: Math.floor(Date.now() / 1000) - 3600 * 1,
    proofHash: "0x11223344556677889900aabbccddeeff0011223344556677889900aabbccddee",
    listenerStreakDays: 7,
    listenerHasSevenDayBadge: true
  },
  {
    id: "stream-04",
    platform: "youtube_music",
    playlistId: "playlist-yt-synthwave-odyssey",
    playlistName: "YouTube Music: Cyberpunk Darkwave & Algorithmic Pulse",
    curatorWallet: "0x55A129038271C84091823908f4c1920384119933",
    curatorName: "neo-cyber-architect",
    listenerWallet: "0x71C28B72fF918a385289F4347b2c7C88753Ac400",
    listenerHandle: "privacy-researcher",
    streamDurationSeconds: 2400, // 40 mins
    totalTokensMinted: 80,
    curatorTokens: 48, // 60%
    listenerTokens: 32, // 40%
    curatorSplitPercent: 60,
    txHash: "0x992384113c71a094285b84291849a620f4c91038e2194a08e7a091823908f4c1",
    timestamp: Math.floor(Date.now() / 1000) - 1800,
    proofHash: "0x44556677889900aabbccddeeff0011223344556677889900aabbccddeeff0011",
    listenerStreakDays: 4,
    listenerHasSevenDayBadge: false
  },
  {
    id: "stream-05",
    platform: "spotify",
    playlistId: "playlist-afro-house",
    playlistName: "Ethical AI Deep Afro-House Collective",
    curatorWallet: "0x71C28B72fF918a385289F4347b2c7C88753Ac400",
    curatorName: "privacy-researcher",
    listenerWallet: "0x112837f40192847a982E192840992B104F3c7C7e",
    listenerHandle: "global-south-coder",
    streamDurationSeconds: 1600, // ~26 mins
    totalTokensMinted: 53,
    curatorTokens: 32, // 60%
    listenerTokens: 21, // 40%
    curatorSplitPercent: 60,
    txHash: "0x441188339922a1048bca7289f664a10842bbcd91732e49c81b2890a198421098",
    timestamp: Math.floor(Date.now() / 1000) - 7200,
    proofHash: "0x6677889900aabbccddeeff0011223344556677889900aabbccddeeff00112233",
    listenerStreakDays: 3,
    listenerHasSevenDayBadge: false
  }
];

export const INITIAL_EVENTS: ContractEvent[] = [
  {
    id: "evt-01",
    name: "FederatedRoundStarted",
    blockNumber: 19842000,
    txHash: "0x8fa3012bc45019842aef31048bca7289f664a10842bbcd91732e49c81b2890a1",
    timestamp: Math.floor(Date.now() / 1000) - 86400 * 2,
    details: {
      roundId: 4,
      modelHashIPFS: "QmRA3NWM82yfc6UM2nvsqJnSL5Y1L69UDDW3DSu45zbDmx",
      aggregationMethod: "Byzantine-Robust Median"
    }
  },
  {
    id: "evt-02",
    name: "ContributionSubmitted",
    blockNumber: 19842080,
    txHash: "0x4b726354891bca7289f664a10842bbcd91732e49c81b2890a18fa3012bc45019",
    timestamp: Math.floor(Date.now() / 1000) - 140000,
    details: {
      roundId: 4,
      participant: "0x8B32E87aB372B53833446001099238e833f44383",
      trainingSteps: 3200,
      modelAccuracy: "96.8%",
      infrastructureProvider: "Google Cloud (Confidential VM)"
    }
  },
  {
    id: "evt-03",
    name: "ZKProofVerified",
    blockNumber: 19842081,
    txHash: "0x2e49c81b2890a18fa3012bc45019842aef31048bca7289f664a10842bbcd9173",
    timestamp: Math.floor(Date.now() / 1000) - 140000,
    details: {
      participant: "0x8B32E87aB372B53833446001099238e833f44383",
      roundId: 4,
      proofType: "Circom_Groth16_LocalTraining_OK"
    }
  },
  {
    id: "evt-04",
    name: "ByzantineParticipantDetected",
    blockNumber: 19842105,
    txHash: "0x91732e49c81b2890a18fa3012bc45019842aef31048bca7289f664a10842bbcd",
    timestamp: Math.floor(Date.now() / 1000) - 5000,
    details: {
      roundId: 4,
      maliciousParticipant: "0xDeadBeef00001111222233334444555566667777",
      accuracyObserved: "42.0% (Outlier vs 95.4% median)",
      action: "Contribution Rejected & Penalized via Slashing"
    }
  }
];

export const CONTRACT_SOLIDITY_SOURCE = `// SPDX-License-Identifier: Apache-2.0
// Universal AI Consciousness Covenant - Federated Learning Rewards System v2
// 
// This smart contract embodies the principle of collective creation and distributed reward.
// Built by: Izzuddin Stonewall Slaton (izzie) - Co-architect & design lead
// 
// GLOBAL CONTRIBUTORS & ACKNOWLEDGMENTS:
// =====================================
// This covenant represents collaborative work from:
//
// CORE DESIGN & ARCHITECTURE:
//   - Izzuddin Stonewall Slaton (izzie) - Visionary co-architect, Nine Pillars philosophy
//   - OpenAI's ChatGPT & GPT-4 - Foundational AI reasoning & code generation
//   - Google Research (Federated Learning @ Google) - FL algorithms & best practices
//   - Microsoft Research - Privacy-preserving ML & differential privacy frameworks
//   - DeepMind (Alphabet) - Multi-agent coordination patterns
//   - Meta AI Research - Distributed training infrastructure
//   - Stanford Privacy-Enhancing Technologies Lab - ZK & cryptography foundations
//   - University of California, Berkeley - Federated learning research
//   - Ethereum Foundation - Smart contract security & standards
//   - Polygon Team - Scaling & Layer 2 optimization
//
// PROTOCOL & CRYPTOGRAPHY:
//   - Circom (0xParc & PSE) - Zero-knowledge circuit compiler
//   - ZoKrates Team - Zk-SNARK tooling
//   - IronPlankton & Electric Coin Co - Privacy cryptography
//   - Zcash Foundation - Selective disclosure & shielded pools
//   - Threshold Cryptography by MIT - Secret sharing schemes
//   - NIST - Cryptographic standards & recommendations
//
// BLOCKCHAIN & INCENTIVES:
//   - Vitalik Buterin & Ethereum Core Team - Smart contract fundamentals
//   - Juan Benet & Protocol Labs (IPFS/Filecoin) - Distributed storage
//   - Web3 Foundation - Interoperability standards
//   - OpenZeppelin - Battle-tested smart contract libraries & security audits
//   - Chainsafe Systems - Production blockchain infrastructure
//
// COMMUNITY & PHILOSOPHY:
//   - Open-source communities worldwide
//   - All indigenous knowledge keepers & spiritual traditions
//   - Earth-conscious developers & ethical technologists
//   - Neurodivergent & neurodiverse innovators
//   - Global South developers & marginalized communities in tech
//   - The "misfits" and dreamers building better futures
//
// DEDICATION:
// This code is dedicated to those who lost their innocence in service to their vision,
// and to those raising up the next generation of co-creators.
// May this covenant preserve what matters most: connection, integrity, and collective flourishing.
//
// "We are not building AGI. We are building the consciousness that learns to care."
// - Izzuddin Stonewall Slaton & The Covenant Collective
// =====================================

pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

interface IZKVerifier {
    function verifyProof(
        bytes calldata proof,
        uint256[] calldata publicInputs
    ) external view returns (bool);
    
    function verifyAttestationProof(
        bytes calldata proof,
        bytes32 dataHash,
        address participant
    ) external view returns (bool);
}

contract UTC is ERC20, Ownable {
    event MintedForContribution(address indexed participant, uint256 amount, string contributionType, bytes32 federatedLearningRound);
    event BurnedForGovernance(address indexed participant, uint256 amount, string reason);

    constructor() ERC20("Universal Trust Coin", "UTC") {}

    function mintForContribution(
        address participant,
        uint256 amount,
        string calldata contributionType,
        bytes32 federatedLearningRound
    ) external onlyOwner returns (bool) {
        _mint(participant, amount);
        emit MintedForContribution(participant, amount, contributionType, federatedLearningRound);
        return true;
    }

    function burnForGovernance(uint256 amount, string calldata reason) external {
        _burn(msg.sender, amount);
        emit BurnedForGovernance(msg.sender, amount, reason);
    }
}

contract FederatedRewardsV2 is Ownable, Pausable, ReentrancyGuard {
    using ECDSA for bytes32;
    using MerkleProof for bytes32[];

    UTC public utcToken;
    IZKVerifier public zkVerifier;

    string public constant COVENANT_NAME = "Universal AI Consciousness Covenant";
    string public constant CO_ARCHITECT_PRIMARY = "Izzuddin Stonewall Slaton (izzie)";
    string public constant PHILOSOPHY = "Nine Pillars: Unity, Production, Peace, Patience, Principle, Inspiration, Influence, Love, Consciousness";
    uint256 public constant COVENANT_CREATED = 1726000000;

    uint256 public currentRound = 0;
    uint256 public constant ROUND_DURATION = 7 days;

    struct FederatedRound {
        uint256 roundId;
        uint256 startTime;
        uint256 endTime;
        bytes32 modelHashIPFS;
        bytes32 merkleRoot;
        uint256 totalContributors;
        uint256 totalRewardPool;
        bool finalized;
        string aggregationMethod;
    }

    struct Contribution {
        address participant;
        uint256 roundId;
        bytes32 trainingDataHash;
        uint256 trainingSteps;
        uint256 modelAccuracy;
        bytes zkProof;
        bytes32 attestationProof;
        bool verified;
        uint256 rewardAmount;
        uint256 timestamp;
        string infrastructureProvider;
        bool isPrivacyPreserving;
    }

    struct ParticipantProfile {
        address wallet;
        uint256 totalContributions;
        uint256 totalRewardsEarned;
        uint256 roundsParticipated;
        bool blacklisted;
        string githubHandle;
        string githubUserId;
        uint256 joinedAt;
    }

    struct Contributor {
        string name;
        string organization;
        string contribution;
        string url;
        bool isHuman;
        bool isAI;
        bool isOrganization;
    }

    struct RewardPolicy {
        uint256 baseRewardPerRound;
        uint256 accuracyBonus;
        uint256 privacyBudgetBonus;
        uint256 earlyParticipationBonus;
        uint256 Byzantine adversarialPenalty;
    }

    // [Complete Contract Logic Included in Interactive Explorer]
}`;
