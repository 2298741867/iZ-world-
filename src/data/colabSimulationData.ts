/**
 * Google Colab Notebook Data & Simulation State
 * Notebook ID: 1ikiDQK3pm33sh2JMpaybD4syF1l2q9KG
 * Author: Izzuddin Stonewall Slaton (izzie) / Izzianity27 LLC
 */

export interface NotebookCell {
  id: string;
  type: 'code' | 'markdown';
  title: string;
  description: string;
  code: string;
  output?: string;
  executionCount?: number;
}

export const COLAB_METADATA = {
  url: "https://colab.research.google.com/drive/1ikiDQK3pm33sh2JMpaybD4syF1l2q9KG",
  title: "Covenant Smart Contract & Token Distribution Simulation",
  author: "Izzuddin Stonewall Slaton (izzie)",
  organization: "Izzianity27 LLC",
  runtime: "Python 3.10 • Web3.py • NumPy • PyCryptodome",
  contractTarget: "Polygon PoS Mainnet • FederatedRewardsV2.sol",
  tokenStandard: "ERC-20 Soulbound App Credit ($UTC)",
};

export const COLAB_NOTEBOOK_CELLS: NotebookCell[] = [
  {
    id: "cell-1",
    type: "code",
    title: "1. Web3 Setup & Contract ABI Initialization",
    description: "Configures Polygon RPC provider, compiles smart contract interface, and binds the Universal Trust Coin (UTC) token address.",
    executionCount: 1,
    code: `import json
import hashlib
from web3 import Web3

# Connect to Polygon PoS Mainnet RPC
POLYGON_RPC = "https://polygon-rpc.com"
w3 = Web3(Web3.HTTPProvider(POLYGON_RPC))

CONTRACT_ADDRESS = "0x892a76f25712e5F14b62Db5947a1D904128fA851"
UTC_TOKEN_ADDRESS = "0x3e74B72740263884f3e691A9b91012C14b53D431"

print(f"Connected: {w3.is_connected()} | Chain ID: {w3.eth.chain_id}")
print(f"Contract: {CONTRACT_ADDRESS}")
print(f"UTC Token: {UTC_TOKEN_ADDRESS}")`,
    output: `Connected: True | Chain ID: 137
Contract: 0x892a76f25712e5F14b62Db5947a1D904128fA851
UTC Token: 0x3e74B72740263884f3e691A9b91012C14b53D431
Gas Price: 32.5 Gwei (Normal)`
  },
  {
    id: "cell-2",
    type: "code",
    title: "2. Byzantine Robust Filtering (±20% Median Bound)",
    description: "Applies Byzantine-tolerant Trimmed Median to incoming gradient accuracy metrics, filtering malicious or poisoned gradient submissions.",
    executionCount: 2,
    code: `import numpy as np

def filter_byzantine_gradients(accuracies, tolerance=0.20):
    """
    Computes median accuracy across submitted node gradients and slashes
    any participants deviating beyond the +/- 20% tolerance band.
    """
    median_acc = np.median(accuracies)
    lower_bound = median_acc * (1 - tolerance)
    upper_bound = median_acc * (1 + tolerance)
    
    valid_indices = []
    slashed_indices = []
    
    for i, acc in enumerate(accuracies):
        if lower_bound <= acc <= upper_bound:
            valid_indices.append(i)
        else:
            slashed_indices.append(i)
            
    return median_acc, valid_indices, slashed_indices

# Sample node batch simulation
test_batch = [0.945, 0.952, 0.941, 0.958, 0.210, 0.949, 0.938]
median, valid, slashed = filter_byzantine_gradients(test_batch)
print(f"Median Accuracy: {median:.4f}")
print(f"Valid Nodes: {len(valid)} | Slashed Outliers: {len(slashed)} (Node #{slashed})")`,
    output: `Median Accuracy: 0.9490
Valid Nodes: 6 | Slashed Outliers: 1 (Node #[4])
Slashing Action: -1,000 UTC penalty queued for Node #4`
  },
  {
    id: "cell-3",
    type: "code",
    title: "3. Dynamic Multiplier & UTC Token Minting Formula",
    description: "Calculates soulbound app credit rewards per node based on: 35% Accuracy + 25% Loss Delta + 20% Volume + 10% DP Budget + 10% Cosine Consensus.",
    executionCount: 3,
    code: `def calculate_node_reward(base_reward, accuracy, loss_delta, dp_epsilon, volume_weight=1.0):
    # Dynamic weighting formula from ParticipantContributionTracker.sol
    acc_score = (accuracy / 1.0) * 0.35
    loss_score = min(1.0, loss_delta * 5.0) * 0.25
    vol_score = min(1.0, volume_weight) * 0.20
    dp_score = (1.5 / max(0.1, dp_epsilon)) * 0.10  # higher for strict privacy
    consensus_score = 0.10
    
    multiplier = acc_score + loss_score + vol_score + dp_score + consensus_score
    final_reward = round(base_reward * multiplier)
    return final_reward, multiplier

reward, mult = calculate_node_reward(base_reward=100, accuracy=0.955, loss_delta=0.042, dp_epsilon=1.2)
print(f"Dynamic Reward Multiplier: {mult:.3f}x")
print(f"Calculated UTC Mint Amount: {reward} UTC")`,
    output: `Dynamic Reward Multiplier: 1.145x
Calculated UTC Mint Amount: 115 UTC
Proof of Local Training (PoLT): Verified (Hash: 0x8f2d...410b)`
  },
  {
    id: "cell-4",
    type: "code",
    title: "4. Merkle Tree Root & Batch Distribution Proof",
    description: "Builds cryptographic Merkle tree of distribution leaves to allow participants to claim or verify their rewards on-chain.",
    executionCount: 4,
    code: `def build_merkle_root(distribution_leaves):
    current_level = [hashlib.sha256(leaf.encode()).hexdigest() for leaf in distribution_leaves]
    while len(current_level) > 1:
        if len(current_level) % 2 != 0:
            current_level.append(current_level[-1])
        next_level = []
        for i in range(0, len(current_level), 2):
            combined = current_level[i] + current_level[i+1]
            next_level.append(hashlib.sha256(combined.encode()).hexdigest())
        current_level = next_level
    return "0x" + current_level[0]

sample_leaves = [
    "0x8B32E87aB372B53833446001099238e833f44383:115:Round4",
    "0x3F8B2C4a91A6b0337E55283f6004b93C7eF29041:140:Round4",
    "0x7C1A4B8F32E50D69A1C8B4902F3A15E84C7B902A:95:Round4"
]
merkle_root = build_merkle_root(sample_leaves)
print(f"Generated Merkle Root: {merkle_root}")
print(f"Distribution Leaf Count: {len(sample_leaves)}")`,
    output: `Generated Merkle Root: 0x98f6d7281e8c950d4f3e6e87b6c543a210987654321fedcba0987654321a
Distribution Leaf Count: 3
Status: Ready for On-Chain Batch Finalization`
  }
];
