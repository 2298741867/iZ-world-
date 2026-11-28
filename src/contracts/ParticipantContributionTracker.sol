// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title ParticipantContributionTracker
 * @notice Tracks individual participant contributions across federated learning rounds.
 * Records fine-grained metrics: update size (parameters/bytes), quality (loss delta, accuracy),
 * training samples, local epochs, and differential privacy guarantees to compute fair, verifiable rewards.
 * 
 * Part of the Universal AI Consciousness Covenant - Federated Learning Rewards System
 * Built by: Izzuddin Stonewall Slaton (izzie) - Co-architect & design lead
 */
interface IParticipantContributionTracker {
    struct UpdateMetrics {
        uint256 roundId;
        uint256 timestamp;
        uint256 updateSizeBytes;      // Size of gradient payload in bytes
        uint256 parameterCount;       // Number of model parameters tuned
        uint256 localSampleCount;     // Training samples utilized on edge node
        uint256 localEpochs;          // Local training epochs performed
        uint256 modelAccuracyBps;     // Accuracy in basis points (100 = 1.00%)
        int256 lossReductionDelta;    // Loss reduction achieved (basis points, signed)
        uint256 cosineSimilarityBps;  // Alignment with aggregate consensus gradient
        uint256 privacyEpsilonBps;    // Differential privacy epsilon budget (e.g. 150 = 1.50)
        bytes32 updateDigest;         // Cryptographic hash of serialized model update
        bool isVerified;              // Passed ZK proof and TEE attestation
        bool isByzantine;             // Flagged as poisoned / outlier update
    }

    struct ParticipantCumulativeStats {
        uint256 totalRoundsParticipated;
        uint256 verifiedRoundsCount;
        uint256 slashedRoundsCount;
        uint256 totalBytesContributed;
        uint256 totalSamplesProcessed;
        uint256 averageAccuracyBps;
        uint256 totalRewardTokensEarned;
        uint256 reputationScoreBps;   // Dynamic 0-10000 score (10000 = 100%)
        uint256 lastRoundActive;
        bool isBlacklisted;
    }

    event ContributionRecorded(
        address indexed participant,
        uint256 indexed roundId,
        uint256 updateSizeBytes,
        uint256 modelAccuracyBps,
        int256 lossReductionDelta,
        uint256 rewardWeight
    );

    event ParticipantReputationUpdated(
        address indexed participant,
        uint256 newReputationBps,
        uint256 totalRounds
    );

    event ParticipantPenalized(
        address indexed participant,
        uint256 indexed roundId,
        string reason
    );
}

contract ParticipantContributionTracker is Ownable, Pausable, ReentrancyGuard, IParticipantContributionTracker {

    // ============================================================================
    // STATE VARIABLES
    // ============================================================================

    // Authorized callers (Federated Coordinator, Rewards Engine, Consensus Aggregator)
    mapping(address => bool) public authorizedCallers;

    // Participant address => Round ID => Detailed update metrics
    mapping(address => mapping(uint256 => UpdateMetrics)) public participantRoundMetrics;

    // Participant address => Cumulative federated career statistics
    mapping(address => ParticipantCumulativeStats) public participantStats;

    // List of all unique participating node addresses
    address[] public registeredParticipants;
    mapping(address => bool) public isRegistered;

    // Round ID => List of participants in that round
    mapping(uint256 => address[]) private roundParticipants;

    // Global federated aggregates
    uint256 public totalCumulativeBytesProcessed;
    uint256 public totalCumulativeSamplesProcessed;
    uint256 public totalContributionsRecorded;

    // Weight coefficients for reward calculation (in basis points)
    uint256 public constant ACCURACY_WEIGHT_BPS = 3500;       // 35% weight on model accuracy
    uint256 public constant LOSS_DELTA_WEIGHT_BPS = 2500;     // 25% weight on loss improvement
    uint256 public constant DATA_VOLUME_WEIGHT_BPS = 2000;    // 20% weight on training sample volume
    uint256 public constant PRIVACY_BONUS_WEIGHT_BPS = 1000;  // 10% weight on DP epsilon strictness
    uint256 public constant COSINE_SIMILARITY_WEIGHT = 1000;  // 10% weight on consensus alignment

    // ============================================================================
    // MODIFIERS
    // ============================================================================

    modifier onlyAuthorized() {
        require(authorizedCallers[msg.sender] || msg.sender == owner(), "Caller not authorized");
        _;
    }

    // ============================================================================
    // CONSTRUCTOR
    // ============================================================================

    constructor() Ownable() {
        authorizedCallers[msg.sender] = true;
    }

    // ============================================================================
    // AUTHORIZATION MANAGEMENT
    // ============================================================================

    function setAuthorizedCaller(address caller, bool authorized) external onlyOwner {
        require(caller != address(0), "Invalid caller address");
        authorizedCallers[caller] = authorized;
    }

    // ============================================================================
    // CORE TRACKING LOGIC
    // ============================================================================

    /**
     * @notice Records an individual participant's federated model update and metrics for a round.
     * @param participant Wallet address of the contributing federated node
     * @param roundId Active federated learning round identifier
     * @param updateSizeBytes Size of gradient delta in bytes
     * @param parameterCount Count of neural network weights adjusted
     * @param localSampleCount Number of local data items used during training
     * @param localEpochs Number of local training passes performed
     * @param modelAccuracyBps Validation accuracy achieved (basis points)
     * @param lossReductionDelta Relative improvement in training loss
     * @param cosineSimilarityBps Directional alignment with median consensus gradient
     * @param privacyEpsilonBps Differential privacy budget used (basis points)
     * @param updateDigest SHA-256 / Keccak256 hash of model artifact
     */
    function recordContribution(
        address participant,
        uint256 roundId,
        uint256 updateSizeBytes,
        uint256 parameterCount,
        uint256 localSampleCount,
        uint256 localEpochs,
        uint256 modelAccuracyBps,
        int256 lossReductionDelta,
        uint256 cosineSimilarityBps,
        uint256 privacyEpsilonBps,
        bytes32 updateDigest
    ) external onlyAuthorized whenNotPaused nonReentrant {
        require(participant != address(0), "Zero address participant");
        require(roundId > 0, "Invalid round ID");
        require(updateSizeBytes > 0, "Update size cannot be zero");
        require(modelAccuracyBps <= 10000, "Accuracy exceeds 100%");

        ParticipantCumulativeStats storage stats = participantStats[participant];
        require(!stats.isBlacklisted, "Participant is blacklisted");

        // Register participant on first contribution
        if (!isRegistered[participant]) {
            isRegistered[participant] = true;
            registeredParticipants.push(participant);
            stats.reputationScoreBps = 10000; // Start with 100% reputation
        }

        // Prevent double recording for the same round
        require(participantRoundMetrics[participant][roundId].timestamp == 0, "Round already recorded for participant");

        // Store round metrics
        participantRoundMetrics[participant][roundId] = UpdateMetrics({
            roundId: roundId,
            timestamp: block.timestamp,
            updateSizeBytes: updateSizeBytes,
            parameterCount: parameterCount,
            localSampleCount: localSampleCount,
            localEpochs: localEpochs,
            modelAccuracyBps: modelAccuracyBps,
            lossReductionDelta: lossReductionDelta,
            cosineSimilarityBps: cosineSimilarityBps,
            privacyEpsilonBps: privacyEpsilonBps,
            updateDigest: updateDigest,
            isVerified: true,
            isByzantine: false
        });

        roundParticipants[roundId].push(participant);

        // Update cumulative participant statistics
        stats.totalRoundsParticipated++;
        stats.verifiedRoundsCount++;
        stats.totalBytesContributed += updateSizeBytes;
        stats.totalSamplesProcessed += localSampleCount;
        stats.lastRoundActive = roundId;

        // Recompute rolling average accuracy
        stats.averageAccuracyBps = ((stats.averageAccuracyBps * (stats.verifiedRoundsCount - 1)) + modelAccuracyBps) / stats.verifiedRoundsCount;

        // Update global protocol counters
        totalCumulativeBytesProcessed += updateSizeBytes;
        totalCumulativeSamplesProcessed += localSampleCount;
        totalContributionsRecorded++;

        uint256 rewardWeight = calculateRewardWeight(participant, roundId);

        emit ContributionRecorded(
            participant,
            roundId,
            updateSizeBytes,
            modelAccuracyBps,
            lossReductionDelta,
            rewardWeight
        );
    }

    /**
     * @notice Flags a participant update as Byzantine / poisoned, applying slashing penalties.
     */
    function flagByzantineContribution(
        address participant,
        uint256 roundId,
        string calldata reason
    ) external onlyAuthorized whenNotPaused {
        UpdateMetrics storage metrics = participantRoundMetrics[participant][roundId];
        require(metrics.timestamp > 0, "Contribution not found");
        require(!metrics.isByzantine, "Already flagged as Byzantine");

        metrics.isByzantine = true;
        metrics.isVerified = false;

        ParticipantCumulativeStats storage stats = participantStats[participant];
        stats.slashedRoundsCount++;
        if (stats.verifiedRoundsCount > 0) {
            stats.verifiedRoundsCount--;
        }

        // Severe penalty to reputation score
        if (stats.reputationScoreBps > 3000) {
            stats.reputationScoreBps -= 3000; // Slashes 30% reputation
        } else {
            stats.reputationScoreBps = 0;
            stats.isBlacklisted = true;
        }

        emit ParticipantPenalized(participant, roundId, reason);
        emit ParticipantReputationUpdated(participant, stats.reputationScoreBps, stats.totalRoundsParticipated);
    }

    // ============================================================================
    // REWARD CALCULATION & INCENTIVE METRICS
    // ============================================================================

    /**
     * @notice Calculates an objective reward weighting score (in basis points)
     * using the verified size, accuracy, loss delta, sample volume, and privacy guarantees.
     */
    function calculateRewardWeight(
        address participant,
        uint256 roundId
    ) public view returns (uint256) {
        UpdateMetrics memory m = participantRoundMetrics[participant][roundId];
        if (m.timestamp == 0 || m.isByzantine || !m.isVerified) {
            return 0;
        }

        // 1. Accuracy Component (0 - 3500 bps)
        uint256 accuracyScore = (m.modelAccuracyBps * ACCURACY_WEIGHT_BPS) / 10000;

        // 2. Loss Delta Component (0 - 2500 bps, capped at positive gains)
        uint256 lossScore = 0;
        if (m.lossReductionDelta > 0) {
            uint256 normalizedLoss = uint256(m.lossReductionDelta);
            if (normalizedLoss > 2000) normalizedLoss = 2000; // Cap at 20% loss reduction
            lossScore = (normalizedLoss * LOSS_DELTA_WEIGHT_BPS) / 2000;
        }

        // 3. Volume / Sample Component (0 - 2000 bps)
        uint256 volumeScore = 0;
        if (m.localSampleCount >= 50000) {
            volumeScore = DATA_VOLUME_WEIGHT_BPS;
        } else {
            volumeScore = (m.localSampleCount * DATA_VOLUME_WEIGHT_BPS) / 50000;
        }

        // 4. Differential Privacy Bonus (0 - 1000 bps)
        // Stricter epsilon (e.g. <= 1.50) receives full bonus
        uint256 privacyScore = 0;
        if (m.privacyEpsilonBps > 0 && m.privacyEpsilonBps <= 150) {
            privacyScore = PRIVACY_BONUS_WEIGHT_BPS;
        } else if (m.privacyEpsilonBps > 150 && m.privacyEpsilonBps <= 300) {
            privacyScore = PRIVACY_BONUS_WEIGHT_BPS / 2;
        }

        // 5. Cosine Consensus Similarity (0 - 1000 bps)
        uint256 similarityScore = (m.cosineSimilarityBps * COSINE_SIMILARITY_WEIGHT) / 10000;

        uint256 totalWeight = accuracyScore + lossScore + volumeScore + privacyScore + similarityScore;

        // Apply participant reputation factor
        ParticipantCumulativeStats memory stats = participantStats[participant];
        if (stats.reputationScoreBps > 0) {
            totalWeight = (totalWeight * stats.reputationScoreBps) / 10000;
        }

        return totalWeight;
    }

    /**
     * @notice Registers tokens distributed to a participant by the primary rewards contract.
     */
    function creditParticipantReward(
        address participant,
        uint256 rewardAmount
    ) external onlyAuthorized {
        require(participant != address(0), "Zero address");
        participantStats[participant].totalRewardTokensEarned += rewardAmount;
    }

    // ============================================================================
    // VIEW GETTERS
    // ============================================================================

    function getParticipantRoundMetrics(
        address participant,
        uint256 roundId
    ) external view returns (UpdateMetrics memory) {
        return participantRoundMetrics[participant][roundId];
    }

    function getParticipantStats(
        address participant
    ) external view returns (ParticipantCumulativeStats memory) {
        return participantStats[participant];
    }

    function getRoundParticipantCount(uint256 roundId) external view returns (uint256) {
        return roundParticipants[roundId].length;
    }

    function getRoundParticipants(uint256 roundId) external view returns (address[] memory) {
        return roundParticipants[roundId];
    }

    function getTotalRegisteredParticipants() external view returns (uint256) {
        return registeredParticipants.length;
    }

    function getAllRegisteredParticipants() external view returns (address[] memory) {
        return registeredParticipants;
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }
}
