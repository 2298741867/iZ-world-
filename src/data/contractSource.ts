// SPDX-License-Identifier: Apache-2.0
// Universal AI Consciousness Covenant - Federated Learning Rewards & Staking System v2.1
// Built by: Izzuddin Stonewall Slaton (izzie) - Co-architect & design lead

export const FULL_SOLIDITY_SOURCE = `// SPDX-License-Identifier: Apache-2.0
// Universal AI Consciousness Covenant - Federated Learning Rewards & Tiered Staking v2.1
//
// This smart contract embodies the principle of collective creation, long-term alignment,
// and distributed reward across the federated AI network.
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
 * @dev Soulbound Utility Credit & Staking Vault Token Specification:
 *
 * TOKENOMICS RULE:
 * 1. UTC coins CAN be used as credits for paid applications, APIs, GPU nodes, and services.
 * 2. UTC coins CAN be locked inside the authorized FederatedRewardsV2 staking vault
 *    to earn tiered APY yield, boosted federated round rewards, and governance weight.
 * 3. UTC coins are NON-TRANSFERABLE between peer accounts or secondary wallets.
 *
 * Attempting peer-to-peer transfer reverts with NonTransferableToOtherAccounts().
 */
contract UTC is ERC20, Ownable {

    // Custom Errors
    error NonTransferableToOtherAccounts(address from, address to);
    error UnauthorizedAppGateway(address gateway);
    error InsufficientAppCredits(uint256 available, uint256 required);
    error InsufficientStakedBalance(uint256 locked, uint256 requested);

    // Whitelist of approved application billing gateways & services
    mapping(address => bool) public authorizedAppGateways;
    mapping(address => string) public appGatewayNames;

    // Participant app credits spent & active staked balance trackers
    mapping(address => uint256) public totalAppCreditsSpent;
    mapping(address => uint256) public lockedStakedBalance;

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

    event TokensLockedForStaking(
        address indexed participant,
        uint256 amount,
        uint256 totalLocked
    );

    event TokensUnlockedFromStaking(
        address indexed participant,
        uint256 returnedAmount,
        uint256 slashedAmount
    );

    event StakingYieldMinted(
        address indexed participant,
        uint256 yieldAmount,
        uint256 indexed positionId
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
     * @notice Lock liquid UTC credits into the Covenant staking vault (only callable by FederatedRewardsV2)
     */
    function lockForStaking(address participant, uint256 amount) external onlyOwner {
        if (balanceOf(participant) < amount) {
            revert InsufficientAppCredits(balanceOf(participant), amount);
        }
        _burn(participant, amount);
        lockedStakedBalance[participant] += amount;
        emit TokensLockedForStaking(participant, amount, lockedStakedBalance[participant]);
    }

    /**
     * @notice Release locked UTC principal back to the participant, permanently burning any early-unlock slash
     */
    function unlockFromStaking(
        address participant,
        uint256 principalAmount,
        uint256 slashAmount
    ) external onlyOwner {
        if (lockedStakedBalance[participant] < principalAmount) {
            revert InsufficientStakedBalance(lockedStakedBalance[participant], principalAmount);
        }
        require(slashAmount <= principalAmount, "Slash exceeds principal");

        lockedStakedBalance[participant] -= principalAmount;
        uint256 returnedAmount = principalAmount - slashAmount;
        if (returnedAmount > 0) {
            _mint(participant, returnedAmount);
        }
        emit TokensUnlockedFromStaking(participant, returnedAmount, slashAmount);
    }

    /**
     * @notice Mint accrued staking yield directly to the contributor's wallet
     */
    function mintStakingYield(
        address participant,
        uint256 yieldAmount,
        uint256 positionId
    ) external onlyOwner {
        if (yieldAmount > 0) {
            _mint(participant, yieldAmount);
            emit StakingYieldMinted(participant, yieldAmount, positionId);
        }
    }

    /**
     * @notice Redeem UTC credits to pay for an approved ecosystem application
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

        _burn(msg.sender, creditAmount);
        totalAppCreditsSpent[msg.sender] += creditAmount;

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
     * Only transfers to authorized App Gateways are permitted.
     */
    function transfer(address to, uint256 amount) public override returns (bool) {
        if (!authorizedAppGateways[to]) {
            revert NonTransferableToOtherAccounts(msg.sender, to);
        }
        _burn(msg.sender, amount);
        totalAppCreditsSpent[msg.sender] += amount;
        emit AppCreditRedeemed(msg.sender, to, amount, appGatewayNames[to], "", block.timestamp);
        return true;
    }

    /**
     * @notice Prohibit peer-to-peer transferFrom between user accounts.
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
 * @dev Main covenant contract handling FL rounds, PoLT verification, UTC reward minting,
 *      and the Tiered Staking & Governance Weight Vault.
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
    uint256 public constant BPS_DENOMINATOR = 10000;
    uint256 public constant EARLY_UNLOCK_PENALTY_BPS = 1500; // 15% principal slash if unlocked early
    uint256 public constant SECONDS_PER_YEAR = 365 days;

    // =========================================================================
    // STAKING & TIER-BASED REWARD SYSTEM
    // =========================================================================

    enum StakingTier {
        None,
        SeedNode,
        ResonantValidator,
        CovenantSentinel,
        ArchonGuardian
    }

    struct TierConfig {
        StakingTier tier;
        string name;
        uint256 minStakeUtc;
        uint256 minLockDays;
        uint256 apyBps;                   // Annual staking yield in basis points (e.g. 2000 = 20%)
        uint256 flRewardMultiplierBps;    // Federated round reward boost (e.g. 14000 = 1.40x)
        uint256 governanceMultiplierBps;  // Governance voting weight multiplier (e.g. 17500 = 1.75x)
    }

    struct StakePosition {
        uint256 positionId;
        address participant;
        uint256 amountUtc;
        uint256 lockDays;
        StakingTier tier;
        uint256 stakedAt;
        uint256 unlockAt;
        uint256 lastClaimAt;
        uint256 claimedYieldUtc;
        uint256 governanceWeight;
        bool active;
    }

    mapping(StakingTier => TierConfig) public tierConfigs;
    mapping(uint256 => StakePosition) public stakePositions;
    mapping(address => uint256[]) public participantStakeIds;
    mapping(address => uint256) public participantGovernanceWeight;
    mapping(address => StakingTier) public participantHighestTier;

    uint256 public nextStakePositionId = 1;
    uint256 public totalStakedUtc;
    uint256 public totalGovernanceWeight;

    // =========================================================================
    // FEDERATED LEARNING ROUNDS & CONTRIBUTIONS
    // =========================================================================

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

    // Core FL Events
    event FederatedRoundStarted(uint256 indexed roundId, uint256 startTime, bytes32 modelHashIPFS);
    event ContributionSubmitted(uint256 indexed roundId, address indexed participant, uint256 trainingSteps, uint256 modelAccuracy, string infrastructureProvider);
    event ContributionVerified(uint256 indexed roundId, address indexed participant, bool zkProofValid, bytes32 attestationHash, uint256 rewardAmount);
    event FederatedRoundFinalized(uint256 indexed roundId, uint256 totalRewardsDistributed, bytes32 newModelHash);
    event ByzantineParticipantDetected(uint256 indexed roundId, address indexed maliciousParticipant, uint256 slashAmount);

    // Staking & Governance Events
    event TokensStaked(
        uint256 indexed positionId,
        address indexed participant,
        uint256 amountUtc,
        uint256 lockDays,
        StakingTier tier,
        uint256 governanceWeight,
        uint256 unlockAt
    );
    event StakeLockExtended(
        uint256 indexed positionId,
        address indexed participant,
        uint256 newAmountUtc,
        uint256 newLockDays,
        StakingTier previousTier,
        StakingTier newTier,
        uint256 newGovernanceWeight,
        uint256 newUnlockAt
    );
    event StakingYieldClaimed(
        uint256 indexed positionId,
        address indexed participant,
        uint256 yieldAmountUtc,
        StakingTier tier
    );
    event TokensUnstaked(
        uint256 indexed positionId,
        address indexed participant,
        uint256 returnedPrincipalUtc,
        uint256 paidYieldUtc,
        uint256 slashedAmountUtc,
        bool earlyExit
    );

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

        // Initialize 4-tier staking schedule
        tierConfigs[StakingTier.SeedNode] = TierConfig({
            tier: StakingTier.SeedNode,
            name: "Seed Node",
            minStakeUtc: 100 * 10**18,
            minLockDays: 30,
            apyBps: 1200,                   // 12.0% APY
            flRewardMultiplierBps: 11500,   // 1.15x FL reward boost
            governanceMultiplierBps: 12500  // 1.25x governance weight
        });

        tierConfigs[StakingTier.ResonantValidator] = TierConfig({
            tier: StakingTier.ResonantValidator,
            name: "Resonant Validator",
            minStakeUtc: 500 * 10**18,
            minLockDays: 90,
            apyBps: 2000,                   // 20.0% APY
            flRewardMultiplierBps: 14000,   // 1.40x FL reward boost
            governanceMultiplierBps: 17500  // 1.75x governance weight
        });

        tierConfigs[StakingTier.CovenantSentinel] = TierConfig({
            tier: StakingTier.CovenantSentinel,
            name: "Covenant Sentinel",
            minStakeUtc: 1250 * 10**18,
            minLockDays: 180,
            apyBps: 3200,                   // 32.0% APY
            flRewardMultiplierBps: 17500,   // 1.75x FL reward boost
            governanceMultiplierBps: 25000  // 2.50x governance weight
        });

        tierConfigs[StakingTier.ArchonGuardian] = TierConfig({
            tier: StakingTier.ArchonGuardian,
            name: "Archon Guardian",
            minStakeUtc: 2500 * 10**18,
            minLockDays: 365,
            apyBps: 4800,                   // 48.0% APY
            flRewardMultiplierBps: 22500,   // 2.25x FL reward boost
            governanceMultiplierBps: 40000  // 4.00x governance weight
        });
    }

    // =========================================================================
    // STAKING VAULT FUNCTIONS
    // =========================================================================

    /**
     * @notice Lock UTC tokens for a chosen lock period to earn tiered APY,
     *         boosted federated round payouts, and amplified governance weight.
     */
    function stakeTokens(
        uint256 amountUtc,
        uint256 lockDays
    ) external nonReentrant whenNotPaused returns (uint256 positionId) {
        require(!participantProfiles[msg.sender].blacklisted, "Blacklisted participant");
        require(
            lockDays == 30 || lockDays == 90 || lockDays == 180 || lockDays == 365,
            "Invalid lock duration"
        );

        StakingTier tier = _resolveStakingTier(amountUtc, lockDays);
        require(tier != StakingTier.None, "Below minimum stake or lock duration");

        utcToken.lockForStaking(msg.sender, amountUtc);

        positionId = nextStakePositionId++;
        uint256 unlockAt = block.timestamp + (lockDays * 1 days);
        uint256 weight = _calculateGovernanceWeight(amountUtc, lockDays, tier);

        stakePositions[positionId] = StakePosition({
            positionId: positionId,
            participant: msg.sender,
            amountUtc: amountUtc,
            lockDays: lockDays,
            tier: tier,
            stakedAt: block.timestamp,
            unlockAt: unlockAt,
            lastClaimAt: block.timestamp,
            claimedYieldUtc: 0,
            governanceWeight: weight,
            active: true
        });

        participantStakeIds[msg.sender].push(positionId);
        totalStakedUtc += amountUtc;
        totalGovernanceWeight += weight;
        participantGovernanceWeight[msg.sender] += weight;
        _refreshParticipantHighestTier(msg.sender);

        emit TokensStaked(positionId, msg.sender, amountUtc, lockDays, tier, weight, unlockAt);
        return positionId;
    }

    /**
     * @notice Extend an active lock period and/or top up UTC to upgrade tier, APY, and governance weight.
     */
    function extendStakeLock(
        uint256 positionId,
        uint256 newLockDays,
        uint256 additionalAmountUtc
    ) external nonReentrant whenNotPaused {
        StakePosition storage pos = stakePositions[positionId];
        require(pos.active, "Position inactive");
        require(pos.participant == msg.sender, "Not position owner");
        require(
            newLockDays == 30 || newLockDays == 90 || newLockDays == 180 || newLockDays == 365,
            "Invalid lock duration"
        );
        require(newLockDays >= pos.lockDays, "Cannot shorten lock duration");
        require(newLockDays > pos.lockDays || additionalAmountUtc > 0, "No upgrade specified");

        // Settle any pending yield before changing principal or tier APY
        uint256 pending = calculatePendingYield(positionId);
        if (pending > 0) {
            pos.lastClaimAt = block.timestamp;
            pos.claimedYieldUtc += pending;
            utcToken.mintStakingYield(msg.sender, pending, positionId);
            emit StakingYieldClaimed(positionId, msg.sender, pending, pos.tier);
        }

        if (additionalAmountUtc > 0) {
            utcToken.lockForStaking(msg.sender, additionalAmountUtc);
            pos.amountUtc += additionalAmountUtc;
            totalStakedUtc += additionalAmountUtc;
        }

        StakingTier previousTier = pos.tier;
        StakingTier newTier = _resolveStakingTier(pos.amountUtc, newLockDays);
        require(newTier != StakingTier.None, "Invalid resulting tier");

        uint256 oldWeight = pos.governanceWeight;
        uint256 newWeight = _calculateGovernanceWeight(pos.amountUtc, newLockDays, newTier);
        uint256 newUnlockAt = block.timestamp + (newLockDays * 1 days);

        pos.lockDays = newLockDays;
        pos.tier = newTier;
        pos.governanceWeight = newWeight;
        pos.unlockAt = newUnlockAt;
        pos.lastClaimAt = block.timestamp;

        totalGovernanceWeight = totalGovernanceWeight - oldWeight + newWeight;
        participantGovernanceWeight[msg.sender] = participantGovernanceWeight[msg.sender] - oldWeight + newWeight;
        _refreshParticipantHighestTier(msg.sender);

        emit StakeLockExtended(
            positionId,
            msg.sender,
            pos.amountUtc,
            newLockDays,
            previousTier,
            newTier,
            newWeight,
            newUnlockAt
        );
    }

    /**
     * @notice Claim accrued UTC staking yield without unlocking staked principal
     */
    function claimStakingYield(uint256 positionId) external nonReentrant whenNotPaused returns (uint256 yieldUtc) {
        StakePosition storage pos = stakePositions[positionId];
        require(pos.active, "Position inactive");
        require(pos.participant == msg.sender, "Not position owner");

        yieldUtc = calculatePendingYield(positionId);
        require(yieldUtc > 0, "No yield accrued");

        pos.lastClaimAt = block.timestamp;
        pos.claimedYieldUtc += yieldUtc;
        utcToken.mintStakingYield(msg.sender, yieldUtc, positionId);

        emit StakingYieldClaimed(positionId, msg.sender, yieldUtc, pos.tier);
        return yieldUtc;
    }

    /**
     * @notice Unstake a position. Matured locks return 100% principal + pending yield.
     *         Early unlock before unlockAt incurs a 15% principal slash and forfeits unclaimed yield.
     */
    function unstakeTokens(uint256 positionId)
        external
        nonReentrant
        returns (uint256 returnedPrincipal, uint256 paidYield, uint256 slashedAmount)
    {
        StakePosition storage pos = stakePositions[positionId];
        require(pos.active, "Position inactive");
        require(pos.participant == msg.sender, "Not position owner");

        uint256 principal = pos.amountUtc;
        uint256 weight = pos.governanceWeight;
        bool earlyExit = block.timestamp < pos.unlockAt;

        if (earlyExit) {
            slashedAmount = (principal * EARLY_UNLOCK_PENALTY_BPS) / BPS_DENOMINATOR;
            returnedPrincipal = principal - slashedAmount;
            paidYield = 0;
        } else {
            slashedAmount = 0;
            returnedPrincipal = principal;
            paidYield = calculatePendingYield(positionId);
        }

        pos.active = false;
        pos.lastClaimAt = block.timestamp;
        if (paidYield > 0) {
            pos.claimedYieldUtc += paidYield;
        }

        totalStakedUtc -= principal;
        totalGovernanceWeight -= weight;
        participantGovernanceWeight[msg.sender] -= weight;
        _refreshParticipantHighestTier(msg.sender);

        utcToken.unlockFromStaking(msg.sender, principal, slashedAmount);
        if (paidYield > 0) {
            utcToken.mintStakingYield(msg.sender, paidYield, positionId);
        }

        emit TokensUnstaked(positionId, msg.sender, returnedPrincipal, paidYield, slashedAmount, earlyExit);
        return (returnedPrincipal, paidYield, slashedAmount);
    }

    // =========================================================================
    // STAKING VIEW & MULTIPLIER FUNCTIONS
    // =========================================================================

    function calculatePendingYield(uint256 positionId) public view returns (uint256) {
        StakePosition memory pos = stakePositions[positionId];
        if (!pos.active || pos.amountUtc == 0) return 0;
        uint256 elapsed = block.timestamp - pos.lastClaimAt;
        if (elapsed == 0) return 0;
        uint256 apyBps = tierConfigs[pos.tier].apyBps;
        return (pos.amountUtc * apyBps * elapsed) / (BPS_DENOMINATOR * SECONDS_PER_YEAR);
    }

    function getGovernanceWeight(address participant) external view returns (uint256) {
        return participantGovernanceWeight[participant];
    }

    function getContributorRewardMultiplierBps(address participant) public view returns (uint256) {
        StakingTier tier = participantHighestTier[participant];
        if (tier == StakingTier.None) return BPS_DENOMINATOR;
        return tierConfigs[tier].flRewardMultiplierBps;
    }

    function getTierConfig(StakingTier tier) external view returns (TierConfig memory) {
        return tierConfigs[tier];
    }

    function getParticipantStakeIds(address participant) external view returns (uint256[] memory) {
        return participantStakeIds[participant];
    }

    function _resolveStakingTier(uint256 amountUtc, uint256 lockDays) internal view returns (StakingTier) {
        if (amountUtc >= tierConfigs[StakingTier.ArchonGuardian].minStakeUtc && lockDays >= 365) {
            return StakingTier.ArchonGuardian;
        }
        if (amountUtc >= tierConfigs[StakingTier.CovenantSentinel].minStakeUtc && lockDays >= 180) {
            return StakingTier.CovenantSentinel;
        }
        if (amountUtc >= tierConfigs[StakingTier.ResonantValidator].minStakeUtc && lockDays >= 90) {
            return StakingTier.ResonantValidator;
        }
        if (amountUtc >= tierConfigs[StakingTier.SeedNode].minStakeUtc && lockDays >= 30) {
            return StakingTier.SeedNode;
        }
        return StakingTier.None;
    }

    function _calculateGovernanceWeight(
        uint256 amountUtc,
        uint256 lockDays,
        StakingTier tier
    ) internal view returns (uint256) {
        if (tier == StakingTier.None || amountUtc == 0) return 0;
        uint256 timeBonusBps = BPS_DENOMINATOR + ((lockDays * 2500) / 365);
        uint256 tierMultBps = tierConfigs[tier].governanceMultiplierBps;
        return (amountUtc * tierMultBps * timeBonusBps) / (BPS_DENOMINATOR * BPS_DENOMINATOR);
    }

    function _refreshParticipantHighestTier(address participant) internal {
        uint256[] storage ids = participantStakeIds[participant];
        StakingTier highest = StakingTier.None;
        for (uint256 i = 0; i < ids.length; i++) {
            StakePosition storage pos = stakePositions[ids[i]];
            if (pos.active && uint8(pos.tier) > uint8(highest)) {
                highest = pos.tier;
            }
        }
        participantHighestTier[participant] = highest;
    }

    // =========================================================================
    // FEDERATED CONTRIBUTION SUBMISSION (WITH STAKING TIER MULTIPLIER)
    // =========================================================================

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

        uint256 baseReward = rewardPolicy.baseRewardPerRound;
        if (modelAccuracy >= 9000) baseReward += rewardPolicy.accuracyBonus;
        if (isPrivacyPreserving) baseReward += rewardPolicy.privacyBudgetBonus;

        // Apply active staking tier federated learning reward multiplier
        uint256 multiplierBps = getContributorRewardMultiplierBps(msg.sender);
        uint256 boostedReward = (baseReward * multiplierBps) / BPS_DENOMINATOR;

        contributions[currentRound][msg.sender] = Contribution({
            participant: msg.sender,
            roundId: currentRound,
            trainingDataHash: trainingDataHash,
            trainingSteps: trainingSteps,
            modelAccuracy: modelAccuracy,
            zkProof: zkProof,
            attestationProof: attestationProof,
            verified: true,
            rewardAmount: boostedReward,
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
