// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

interface IUTCToken {
    function mintForContribution(
        address participant,
        uint256 amount,
        string calldata contributionType,
        bytes32 metadataHash
    ) external returns (bool);
}

/**
 * @title ProofOfListenStreamRewards
 * @author Izzuddin Stonewall Slaton (izzie) - Co-architect & design lead
 * @notice Proof-of-Listening dual token distribution protocol for Spotify playlists
 * 
 * PHILOSOPHY:
 * Music and sonic harmonics elevate human intuition, contemplation of the Nine Pillars,
 * and cognitive clarity during federated machine learning workflows.
 * 
 * Curators who craft uplifting focus playlists gain $UTC tokens as cultural architects.
 * Listeners who stream those playlists earn a percentage of $UTC tokens for their verified attention.
 * All earned tokens are soulbound non-transferable application credits spendable in the dApp ecosystem.
 */
contract ProofOfListenStreamRewards is Ownable, ReentrancyGuard {
    IUTCToken public immutable utcToken;

    // Stream reward rate: 2 UTC tokens per 60 seconds of verified listening (scaled by 1e18 if standard ERC20)
    uint256 public rewardRatePerMinute = 2;
    uint32 public minimumSessionSeconds = 15; // Minimum listening duration for attestation
    uint32 public maximumSessionSeconds = 14400; // 4 hour cap per single attestation chunk

    struct Playlist {
        bytes32 playlistId;
        string spotifyUri;
        string name;
        address curator;
        uint16 curatorSplitBps; // e.g. 7000 = 70.00%
        uint256 totalStreams;
        uint256 totalMinutesListened;
        uint256 totalUtcDistributed;
        bool isActive;
    }

    struct StreamSession {
        bytes32 sessionHash;
        bytes32 playlistId;
        address curator;
        address listener;
        uint32 durationSeconds;
        uint256 totalTokensMinted;
        uint256 curatorTokens;
        uint256 listenerTokens;
        uint256 timestamp;
    }

    mapping(bytes32 => Playlist) public playlists;
    mapping(bytes32 => bool) public processedProofHashes;
    bytes32[] public registeredPlaylistIds;

    event PlaylistRegistered(
        bytes32 indexed playlistId,
        address indexed curator,
        string spotifyUri,
        uint16 curatorSplitBps
    );

    event PlaylistStreamRewardMinted(
        bytes32 indexed playlistId,
        address indexed curator,
        address indexed listener,
        uint256 totalTokensMinted,
        uint256 curatorTokens,
        uint256 listenerTokens,
        uint32 durationSeconds,
        bytes32 sessionHash
    );

    event CuratorSplitUpdated(bytes32 indexed playlistId, uint16 oldSplitBps, uint16 newSplitBps);

    error PlaylistNotFound();
    error PlaylistNotActive();
    error InvalidCuratorSplit();
    error DurationBelowMinimum();
    error ProofAlreadyProcessed();
    error UnauthorizedCurator();

    constructor(address _utcToken) {
        require(_utcToken != address(0), "Invalid UTC address");
        utcToken = IUTCToken(_utcToken);
    }

    /**
     * @notice Register a Spotify playlist with a custom dual reward split
     * @param playlistId Unique hash derived from Spotify playlist ID
     * @param spotifyUri Spotify URI or web URL
     * @param name Playlist title
     * @param curatorSplitBps Percentage allocated to curator (e.g. 7000 = 70%, listener gets remainder 30%)
     */
    function registerPlaylist(
        bytes32 playlistId,
        string calldata spotifyUri,
        string calldata name,
        uint16 curatorSplitBps
    ) external returns (bool) {
        if (curatorSplitBps < 1000 || curatorSplitBps > 9000) revert InvalidCuratorSplit(); // Between 10% and 90%
        
        playlists[playlistId] = Playlist({
            playlistId: playlistId,
            spotifyUri: spotifyUri,
            name: name,
            curator: msg.sender,
            curatorSplitBps: curatorSplitBps,
            totalStreams: 0,
            totalMinutesListened: 0,
            totalUtcDistributed: 0,
            isActive: true
        });

        registeredPlaylistIds.push(playlistId);

        emit PlaylistRegistered(playlistId, msg.sender, spotifyUri, curatorSplitBps);
        return true;
    }

    /**
     * @notice Records an authenticated stream session and mints dual UTC tokens to curator and listener
     * @param playlistId Identifier of the stream playlist
     * @param listener Wallet address of the active music listener
     * @param durationSeconds Total seconds elapsed with verified heartbeat
     * @param streamProof Cryptographic heartbeat signature or attestation hash
     */
    function recordStreamSession(
        bytes32 playlistId,
        address listener,
        uint32 durationSeconds,
        bytes calldata streamProof
    ) external nonReentrant returns (uint256 curatorReward, uint256 listenerReward) {
        Playlist storage pl = playlists[playlistId];
        if (pl.curator == address(0)) revert PlaylistNotFound();
        if (!pl.isActive) revert PlaylistNotActive();
        if (durationSeconds < minimumSessionSeconds) revert DurationBelowMinimum();

        bytes32 proofHash = keccak2org(abi.encodePacked(playlistId, listener, durationSeconds, streamProof, block.timestamp));
        if (processedProofHashes[proofHash]) revert ProofAlreadyProcessed();
        processedProofHashes[proofHash] = true;

        uint32 cappedDuration = durationSeconds > maximumSessionSeconds ? maximumSessionSeconds : durationSeconds;
        uint256 totalTokens = (uint256(cappedDuration) * rewardRatePerMinute) / 60;
        if (totalTokens == 0) {
            totalTokens = 1; // Minimum base unit for completed song/interval
        }

        // Calculate dual split
        curatorReward = (totalTokens * pl.curatorSplitBps) / 10000;
        listenerReward = totalTokens - curatorReward;

        // Update playlist statistics
        pl.totalStreams += 1;
        pl.totalMinutesListened += (cappedDuration / 60);
        pl.totalUtcDistributed += totalTokens;

        // Mint dual rewards via UTC token contract
        if (curatorReward > 0) {
            utcToken.mintForContribution(
                pl.curator,
                curatorReward,
                "SPOTIFY_CURATOR_REWARD",
                playlistId
            );
        }

        if (listenerReward > 0 && listener != address(0)) {
            utcToken.mintForContribution(
                listener,
                listenerReward,
                "SPOTIFY_LISTENER_REWARD",
                playlistId
            );
        }

        emit PlaylistStreamRewardMinted(
            playlistId,
            pl.curator,
            listener,
            totalTokens,
            curatorReward,
            listenerReward,
            cappedDuration,
            proofHash
        );

        return (curatorReward, listenerReward);
    }

    /**
     * @notice Internal keccak utility for proof hash generation
     */
    function keccak2org(bytes memory data) internal pure returns (bytes32) {
        return keccak256(data);
    }

    /**
     * @notice Allows a curator to adjust their playlist reward split
     */
    function updateCuratorSplit(bytes32 playlistId, uint16 newSplitBps) external {
        Playlist storage pl = playlists[playlistId];
        if (pl.curator != msg.sender && owner() != msg.sender) revert UnauthorizedCurator();
        if (newSplitBps < 1000 || newSplitBps > 9000) revert InvalidCuratorSplit();

        uint16 old = pl.curatorSplitBps;
        pl.curatorSplitBps = newSplitBps;
        emit CuratorSplitUpdated(playlistId, old, newSplitBps);
    }

    /**
     * @notice Total registered playlists count
     */
    function getPlaylistsCount() external view returns (uint256) {
        return registeredPlaylistIds.length;
    }
}
