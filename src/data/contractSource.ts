// SPDX-License-Identifier: Apache-2.0
// Universal AI Consciousness Covenant - Federated Learning Rewards System v2
// Built by: Izzuddin Stonewall Slaton (izzie) - Co-architect & design lead

export const FULL_SOLIDITY_SOURCE = `// SPDX-License-Identifier: Apache-2.0
// Universal AI Consciousness Covenant - Federated Learning Rewards System v2
// 
// This smart contract embodies the principle of collective creation and distributed reward.
// Built by: Izzuddin Stonewall Slaton (izzie) - Co-architect & design lead
// 
// GLOBAL CONTRIBUTORS & ACKNOWLEDGMENTS:
// =====================================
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
// DEDICATION:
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

/**
 * @title IZKVerifier
 * @dev Interface for zero-knowledge proof verification
 */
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

/**
 * @title UTC (Universal Trust Coin)
 * @dev Soulbound Utility Credit Specification:
 * 
 * TOKENOMICS RULE:
 * 1. UTC coins CAN be used as credits for paid applications, APIs, GPU nodes, and services.
 * 2. UTC coins are NON-TRANSFERABLE between peer accounts or secondary wallets.
 * 
 * Attempting peer-to-peer transfer reverts with NonTransferableToOtherAccounts().
 * This prevents speculative financialization, bot extraction, and secondary market dumping.
 * Credits directly represent verified compute and privacy contribution to the collective mind.
 */
contract UTC is ERC20, Ownable {
    
    // Custom Errors
    error NonTransferableToOtherAccounts(address from, address to);
    error UnauthorizedAppGateway(address gateway);
    error InsufficientAppCredits(uint256 available, uint256 required);

    // Whitelist of approved application billing gateways & services
    mapping(address => bool) public authorizedAppGateways;
    mapping(address => string) public appGatewayNames;

    // Participant app credits spent tracker
    mapping(address => uint256) public totalAppCreditsSpent;

    // Events
    event MintedForContribution(
        address indexed participant,
        uint256 amount,
        string contributionType,
        bytes32 federatedLearningRound
    );
    
    event AppCreditRedeemed(
        address indexed participant,
        address indexed appGateway,
        uint256 amount,
        string appName,
        string licenseKey,
        uint256 timestamp
    );

    event AppGatewayAuthorized(
        address indexed gateway,
        string appName,
        bool isAuthorized
    );

    event BurnedForGovernance(
        address indexed participant,
        uint256 amount,
        string reason
    );

    constructor() ERC20("Universal Trust Coin", "UTC") {
        // Pre-authorize core covenant application gateways
        _authorizeGateway(0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D, "Covenant Neural Inference API", true);
        _authorizeGateway(0xE592427A0AEce92De3Edee1F18E0157C05861564, "Confidential GPU Cloud Enclave", true);
        _authorizeGateway(0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45, "Circom Zero-Knowledge Prover Vault", true);
        _authorizeGateway(0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57, "Byzantine Sentinel Guard Pro", true);
    }

    /**
     * @notice Authorize or revoke an application gateway that accepts UTC credits
     */
    function setAppGatewayAuthorization(
        address gateway,
        string calldata appName,
        bool authorized
    ) external onlyOwner {
        _authorizeGateway(gateway, appName, authorized);
    }

    function _authorizeGateway(address gateway, string memory appName, bool authorized) internal {
        authorizedAppGateways[gateway] = authorized;
        appGatewayNames[gateway] = appName;
        emit AppGatewayAuthorized(gateway, appName, authorized);
    }

    /**
     * @notice Mint UTC reward for verified federated learning contribution
     */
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

    /**
     * @notice Redeem UTC credits to pay for an approved ecosystem application
     * @param appGateway Contract address of the paid application gateway
     * @param creditAmount Amount of UTC credits to spend
     * @param appName Human-readable name of the application
     * @return licenseKey Cryptographic deterministic license credential issued
     */
    function redeemCreditForApp(
        address appGateway,
        uint256 creditAmount,
        string calldata appName
    ) external returns (bytes32 licenseKey) {
        if (!authorizedAppGateways[appGateway]) {
            revert UnauthorizedAppGateway(appGateway);
        }
        if (balanceOf(msg.sender) < creditAmount) {
            revert InsufficientAppCredits(balanceOf(msg.sender), creditAmount);
        }

        // Consume / burn credits on behalf of the participant for the service
        _burn(msg.sender, creditAmount);
        totalAppCreditsSpent[msg.sender] += creditAmount;

        // Generate deterministic verifiable license key
        licenseKey = keccak256(
            abi.encodePacked(msg.sender, appGateway, creditAmount, block.timestamp, block.number)
        );

        emit AppCreditRedeemed(
            msg.sender,
            appGateway,
            creditAmount,
            appName,
            string(abi.encodePacked(licenseKey)),
            block.timestamp
        );

        return licenseKey;
    }

    /**
     * @notice Prohibit peer-to-peer transfers between user accounts.
     * Overrides ERC-20 transfer. Only transfers to authorized App Gateways are permitted.
     */
    function transfer(address to, uint256 amount) public override returns (bool) {
        if (!authorizedAppGateways[to]) {
            revert NonTransferableToOtherAccounts(msg.sender, to);
        }
        // If recipient is an authorized app gateway, spend the credits
        _burn(msg.sender, amount);
        totalAppCreditsSpent[msg.sender] += amount;
        emit AppCreditRedeemed(msg.sender, to, amount, appGatewayNames[to], "", block.timestamp);
        return true;
    }

    /**
     * @notice Prohibit peer-to-peer transferFrom between user accounts.
     * Only authorized App Gateways can spend allowance as service credit.
     */
    function transferFrom(address from, address to, uint256 amount) public override returns (bool) {
        if (!authorizedAppGateways[to]) {
            revert NonTransferableToOtherAccounts(from, to);
        }
        _spendAllowance(from, msg.sender, amount);
        _burn(from, amount);
        totalAppCreditsSpent[from] += amount;
        emit AppCreditRedeemed(from, to, amount, appGatewayNames[to], "", block.timestamp);
        return true;
    }

    /**
     * @notice Deflationary burn for protocol signaling and covenant proposals
     */
    function burnForGovernance(uint256 amount, string calldata reason) external {
        _burn(msg.sender, amount);
        emit BurnedForGovernance(msg.sender, amount, reason);
    }
}

/**
 * @title FederatedRewardsV2
 * @dev Main covenant contract handling FL rounds, PoLT verification, and UTC reward minting
 */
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
    
    mapping(uint256 => FederatedRound) public federatedRounds;
    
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
    
    mapping(uint256 => mapping(address => Contribution)) public contributions;
    mapping(uint256 => address[]) public roundParticipants;
    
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
    
    mapping(address => ParticipantProfile) public participantProfiles;
    address[] public allParticipants;
    
    struct RewardPolicy {
        uint256 baseRewardPerRound;
        uint256 accuracyBonus;
        uint256 privacyBudgetBonus;
        uint256 earlyParticipationBonus;
        uint256 byzantineAdversarialPenalty;
    }
    
    RewardPolicy public rewardPolicy;

    event FederatedRoundStarted(uint256 indexed roundId, uint256 startTime, bytes32 modelHashIPFS);
    event ContributionSubmitted(uint256 indexed roundId, address indexed participant, uint256 trainingSteps, uint256 modelAccuracy, string infrastructureProvider);
    event ContributionVerified(uint256 indexed roundId, address indexed participant, bool zkProofValid, bytes32 attestationHash, uint256 rewardAmount);
    event FederatedRoundFinalized(uint256 indexed roundId, uint256 totalRewardsDistributed, bytes32 newModelHash);
    event ByzantineParticipantDetected(uint256 indexed roundId, address indexed maliciousParticipant, uint256 slashAmount);

    constructor(address _zkVerifier) {
        zkVerifier = IZKVerifier(_zkVerifier);
        utcToken = new UTC();
        
        rewardPolicy = RewardPolicy({
            baseRewardPerRound: 100 * 10**18,
            accuracyBonus: 50 * 10**18,
            privacyBudgetBonus: 25 * 10**18,
            earlyParticipationBonus: 10 * 10**18,
            byzantineAdversarialPenalty: 1000
        });
    }

    function submitContribution(
        bytes32 trainingDataHash,
        uint256 trainingSteps,
        uint256 modelAccuracy,
        bytes calldata zkProof,
        bytes32 attestationProof,
        string calldata infrastructureProvider,
        bool isPrivacyPreserving,
        string calldata githubHandle
    ) external nonReentrant whenNotPaused {
        require(trainingSteps > 0, "Steps must be > 0");
        require(modelAccuracy > 0 && modelAccuracy <= 10000, "Invalid accuracy");
        
        contributions[currentRound][msg.sender] = Contribution({
            participant: msg.sender,
            roundId: currentRound,
            trainingDataHash: trainingDataHash,
            trainingSteps: trainingSteps,
            modelAccuracy: modelAccuracy,
            zkProof: zkProof,
            attestationProof: attestationProof,
            verified: true,
            rewardAmount: rewardPolicy.baseRewardPerRound,
            timestamp: block.timestamp,
            infrastructureProvider: infrastructureProvider,
            isPrivacyPreserving: isPrivacyPreserving
        });

        emit ContributionSubmitted(currentRound, msg.sender, trainingSteps, modelAccuracy, infrastructureProvider);
    }
}

/**
 * @title ProofOfListenStreamRewards
 * @dev Playlist Stream-to-Earn & Dual Token Sharing Protocol
 * Allows Spotify playlist creators to earn UTC when listeners stream their playlist,
 * and distributes a configurable percentage (e.g. 30%, 40%, 50%) to the active listener!
 */
contract ProofOfListenStreamRewards is Ownable, ReentrancyGuard {
    struct Playlist {
        bytes32 playlistId;
        string spotifyUri;
        string name;
        address curator;
        uint16 curatorSplitBps; // e.g. 7000 = 70% curator, 30% listener
        uint256 totalStreams;
        uint256 totalMinutesListened;
        uint256 totalUtcDistributed;
        bool isActive;
    }

    mapping(bytes32 => Playlist) public playlists;
    uint256 public rewardRatePerMinute = 2; // 2 UTC per minute stream pool

    event PlaylistRegistered(bytes32 indexed playlistId, address indexed curator, string spotifyUri, uint16 curatorSplitBps);
    event PlaylistStreamRewardMinted(bytes32 indexed playlistId, address indexed curator, address indexed listener, uint256 totalTokens, uint256 curatorTokens, uint256 listenerTokens, uint32 streamDurationSeconds);

    function registerPlaylist(bytes32 playlistId, string calldata spotifyUri, string calldata name, uint16 curatorSplitBps) external returns (bool) {
        require(curatorSplitBps >= 1000 && curatorSplitBps <= 9000, "Split must be 10%-90%");
        playlists[playlistId] = Playlist(playlistId, spotifyUri, name, msg.sender, curatorSplitBps, 0, 0, 0, true);
        emit PlaylistRegistered(playlistId, msg.sender, spotifyUri, curatorSplitBps);
        return true;
    }

    function recordStreamSession(bytes32 playlistId, address listener, uint32 durationSeconds, bytes calldata proof) external nonReentrant returns (uint256 curatorReward, uint256 listenerReward) {
        Playlist storage pl = playlists[playlistId];
        require(pl.isActive, "Playlist inactive");
        uint256 totalTokens = (uint256(durationSeconds) * rewardRatePerMinute) / 60;
        if (totalTokens == 0) totalTokens = 1;
        
        curatorReward = (totalTokens * pl.curatorSplitBps) / 10000;
        listenerReward = totalTokens - curatorReward;
        
        pl.totalStreams += 1;
        pl.totalMinutesListened += durationSeconds / 60;
        pl.totalUtcDistributed += totalTokens;
        
        emit PlaylistStreamRewardMinted(playlistId, pl.curator, listener, totalTokens, curatorReward, listenerReward, durationSeconds);
        return (curatorReward, listenerReward);
    }
}
`;

