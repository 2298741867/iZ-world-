// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title UTCAppCreditGateway
 * @author Izzuddin Stonewall Slaton (izzie) - Co-architect & design lead
 * @notice Enforces Universal Trust Coin ($UTC) Tokenomics:
 * 
 * CORE RULES:
 * 1. UTC coins can be used as credits for ecosystem applications that participants pay for.
 * 2. UTC coins are strictly non-transferable between peer accounts/wallets (Soulbound credits).
 * 
 * Any invocation of transfer(peerAddress, amount) reverts with NonTransferableTokenError.
 * Credits can only be redeemed through authorized App Gateways.
 */
contract UTCAppCreditGateway is ERC20, Ownable {

    /// @dev Thrown when a user attempts to send UTC to another peer account or non-approved address
    error NonTransferableToOtherAccounts(address from, address to);
    
    /// @dev Thrown when trying to redeem against an unauthorized app contract
    error UnauthorizedAppGateway(address gateway);

    /// @dev Thrown when user has insufficient UTC credit balance
    error InsufficientAppCredits(uint256 available, uint256 required);

    struct RegisteredApp {
        address appGateway;
        string appName;
        string category;
        uint256 ratePerUnitUtc;
        bool isActive;
    }

    mapping(address => RegisteredApp) public registeredApps;
    address[] public allAppGateways;

    // Track total credits spent per participant
    mapping(address => uint256) public participantCreditsSpent;

    event AppGatewayRegistered(address indexed appGateway, string appName, uint256 ratePerUnit);
    event AppCreditsRedeemed(
        address indexed participant,
        address indexed appGateway,
        uint256 creditsSpent,
        string appName,
        bytes32 indexed licenseId,
        uint256 timestamp
    );
    event TransferBlockedP2P(address indexed sender, address indexed recipient, uint256 attemptedAmount);

    constructor() ERC20("Universal Trust Coin", "UTC") Ownable(msg.sender) {
        // App Gateway registry initializes with verified ecosystem apps
    }

    /**
     * @notice Register an authorized application that accepts UTC credits
     */
    function registerAppGateway(
        address appGateway,
        string calldata appName,
        string calldata category,
        uint256 ratePerUnitUtc
    ) external onlyOwner {
        require(appGateway != address(0), "Invalid gateway address");
        registeredApps[appGateway] = RegisteredApp({
            appGateway: appGateway,
            appName: appName,
            category: category,
            ratePerUnitUtc: ratePerUnitUtc,
            isActive: true
        });
        allAppGateways.push(appGateway);
        emit AppGatewayRegistered(appGateway, appName, ratePerUnitUtc);
    }

    /**
     * @notice Redeem UTC credits to pay for an approved application
     * @param appGateway Contract address of the application
     * @param creditAmount Amount of UTC credits to spend
     * @return licenseId Unique cryptographic license identifier for access
     */
    function payForAppWithCredits(
        address appGateway,
        uint256 creditAmount
    ) external returns (bytes32 licenseId) {
        RegisteredApp storage app = registeredApps[appGateway];
        if (!app.isActive) {
            revert UnauthorizedAppGateway(appGateway);
        }
        if (balanceOf(msg.sender) < creditAmount) {
            revert InsufficientAppCredits(balanceOf(msg.sender), creditAmount);
        }

        // Burn / consume credits for the application license
        _burn(msg.sender, creditAmount);
        participantCreditsSpent[msg.sender] += creditAmount;

        licenseId = keccak256(
            abi.encodePacked(msg.sender, appGateway, creditAmount, block.timestamp, block.prevrandao)
        );

        emit AppCreditsRedeemed(
            msg.sender,
            appGateway,
            creditAmount,
            app.appName,
            licenseId,
            block.timestamp
        );

        return licenseId;
    }

    /**
     * @notice Non-transferability enforcement:
     * Overrides ERC-20 transfer. Disallows transfer between arbitrary accounts.
     * Only authorized App Gateways may receive transfers as service payments.
     */
    function transfer(address to, uint256 amount) public override returns (bool) {
        if (!registeredApps[to].isActive) {
            emit TransferBlockedP2P(msg.sender, to, amount);
            revert NonTransferableToOtherAccounts(msg.sender, to);
        }
        
        // Treat transfer to active app gateway as an app credit spend
        _burn(msg.sender, amount);
        participantCreditsSpent[msg.sender] += amount;
        emit AppCreditsRedeemed(msg.sender, to, amount, registeredApps[to].appName, bytes32(0), block.timestamp);
        return true;
    }

    /**
     * @notice Non-transferability enforcement for transferFrom
     */
    function transferFrom(address from, address to, uint256 amount) public override returns (bool) {
        if (!registeredApps[to].isActive) {
            emit TransferBlockedP2P(from, to, amount);
            revert NonTransferableToOtherAccounts(from, to);
        }
        _spendAllowance(from, msg.sender, amount);
        _burn(from, amount);
        participantCreditsSpent[from] += amount;
        emit AppCreditsRedeemed(from, to, amount, registeredApps[to].appName, bytes32(0), block.timestamp);
        return true;
    }

    /**
     * @notice Mint rewards for verified federated learning contributions
     */
    function mintForContribution(address participant, uint256 amount) external onlyOwner {
        _mint(participant, amount);
    }
}
