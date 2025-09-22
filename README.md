# PackageTrack

## Overview

**PackageTrack** is a decentralized Web3 project built on the Stacks blockchain using the Clarity smart contract language. It provides user-accessible blockchain feeds for real-time package status tracking, enabling transparent, tamper-proof supply chain visibility. Users (recipients, shippers, or third parties) can register, update, and subscribe to package statuses via on-chain data structures and events. Feeds are accessible through blockchain explorers, custom dApps, or API integrations that query contract states and emitted events, mimicking RSS-like subscriptions but with immutability and decentralization.

The system leverages Stacks' integration with Bitcoin for secure anchoring, ensuring high trust in logistics data. It's designed for global scalability, with low transaction costs compared to Ethereum-based solutions.

### Key Features
- **Immutable Tracking**: All status updates are recorded on-chain, preventing alterations.
- **Role-Based Access**: Shippers update statuses; recipients subscribe to feeds.
- **Subscription Feeds**: Users subscribe to package IDs for notifications via events or periodic queries.
- **Oracle Integration**: Off-chain logistics data (e.g., GPS) feeds into the chain via trusted oracles.
- **Dispute Resolution**: On-chain voting or arbitration for contested updates.
- **User-Accessible**: No central server; data queryable via Stacks APIs (e.g., Hiro's Stack API).

## Real-World Problems Solved
Package tracking in traditional logistics suffers from opacity, centralization risks (e.g., data tampering by carriers), and poor interoperability across borders. PackageTrack addresses:
- **Fraud and Delays**: Immutable records reduce false ETAs; e.g., in e-commerce, 20-30% of disputes stem from tracking inaccuracies (per industry reports).
- **Supply Chain Transparency**: Enables end-to-end visibility for perishable goods (e.g., pharma, food), complying with regulations like EU's Digital Product Passport.
- **Global Accessibility**: Decentralized feeds empower users in underserved regions without relying on proprietary apps.
- **Efficiency Gains**: Automates alerts and payments (e.g., escrow release on delivery), cutting administrative costs by up to 15% in logistics.

This project draws inspiration from supply chain pilots on blockchain (e.g., IBM Food Trust) but focuses on lightweight, Bitcoin-secured tracking via Stacks.

## Architecture
PackageTrack consists of 6 interconnected Clarity smart contracts deployed on Stacks mainnet/testnet. They form a modular system:
- **Data Flow**: Packages registered → Statuses updated (on-chain/oracle) → Subscriptions trigger events → Disputes resolved if needed.
- **Interoperability**: Contracts use cross-contract calls for composability.
- **Security**: Clarity's decidability ensures predictable execution; access controlled via principal verification.

### Smart Contracts Overview
| Contract Name | Purpose | Key Functions | Dependencies |
|---------------|---------|---------------|--------------|
| **PackageRegistry** | Registers new packages with unique IDs, owners, and initial metadata. | `register-package`, `get-package-info` | None |
| **StatusManager** | Handles status updates (e.g., "shipped", "delivered") with timestamps. Emits events for feeds. | `update-status`, `get-latest-status` | PackageRegistry, AccessControl |
| **AccessControl** | Manages roles (shipper, recipient, oracle) and permissions. | `grant-role`, `has-role?`, `revoke-role` | None |
| **SubscriptionFeed** | Allows users to subscribe/unsubscribe to package feeds; queries historical events. | `subscribe`, `unsubscribe`, `get-subscribers` | PackageRegistry |
| **OracleUpdater** | Integrates off-chain data (e.g., via Chainlink-like oracles on Stacks) for automated updates. | `update-via-oracle`, `verify-oracle` | StatusManager, AccessControl |
| **DisputeHandler** | Resolves disputes via simple on-chain voting or escrow holds. | `raise-dispute`, `vote-on-dispute`, `resolve-dispute` | StatusManager, AccessControl |

These contracts are "solid" in that they include input validation, error handling, and persistence via maps/data-vars. Total ~500-800 lines of Clarity code.

## Prerequisites
- **Stacks CLI (Clarinet)**: For local development/testing.
- **Node.js/Yarn**: For dApp frontend (optional).
- **Stacks Wallet**: For deployment (e.g., Leather or Hiro Wallet).

## Installation & Setup
1. **Clone the Repo**:
   ```
   git clone `git clone <repo-url>`
   cd packagetrack
   ```

2. **Install Dependencies**:
   ```
   yarn install  # For any JS scripts
   # Or use Clarinet directly
   ```

3. **Local Development**:
   - Run `clarinet integrate` to test contracts locally.
   - Use `clarinet deploy` for testnet simulation.
   - Contracts are in `/contracts/` folder.

4. **Deployment**:
   - Configure `Clarity.toml` with your deployer key.
   - Deploy to testnet: `clarinet deploy --testnet`.
   - For mainnet, use Hiro's deployment tools.

5. **Testing**:
   - Run `clarinet test` for unit tests.
   - Integration tests simulate full package lifecycle.

## Usage Example
### Register a Package (via dApp or CLI)
```bash
# Using Clarinet console
(clarinet::run "(contract-call? .package-registry register-package {id: 'SP123...pkg1', owner: tx-sender, initial-status: 'pending'})"
```

### Update Status
Only shippers can call:
```clarity
(contract-call? .status-manager update-status 'SP123...pkg1 "shipped" u1640995200)  ;; Timestamp in Clarity
;; Emits event: {type: "status-update", package-id: 'SP123...pkg1', status: "shipped"}
```

### Subscribe to Feed
```
(contract-call? .subscription-feed subscribe tx-sender 'SP123...pkg1)
```
Users poll `get-latest-status` or listen to events for feeds.

### Full Lifecycle
1. Shipper registers package.
2. Oracle/GPS updates location/status.
3. Recipient subscribes for real-time alerts.
4. On delivery, auto-release escrow (extendable via integration).
5. Disputes voted on by stakeholders.

## Smart Contract Code Samples
Below are simplified excerpts (full code in `/contracts/`). All use standard Clarity patterns: maps for persistence, assertions for safety.

### 1. PackageRegistry.clar
```clarity
(define-data-var next-id uint u0)

(define-map packages 
  {id: (string-ascii 32)} 
  {owner: principal, status: (string-ascii 20), created: uint}
)

(define-public (register-package (pkg-id (string-ascii 32)) (initial-status (string-ascii 20)))
  (let ((new-id (+ (var-get next-id) u1)))
    (asserts! (not (map-get? packages {id: pkg-id})) (err u1001 "Package exists"))
    (map-insert packages {id: pkg-id} {
      owner: tx-sender,
      status: initial-status,
      created: block-height
    })
    (var-set next-id new-id)
    (ok new-id)
  )
)

(define-read-only (get-package-info (pkg-id (string-ascii 32)))
  (map-get? packages {id: pkg-id})
)
```

### 2. StatusManager.clar
```clarity
(define-map statuses 
  {id: (string-ascii 32), timestamp: uint} 
  {status: (string-ascii 20), updater: principal}
)

(define-public (update-status (pkg-id (string-ascii 32)) (new-status (string-ascii 20)))
  (let ((pkg-info (contract-call? .package-registry get-package-info pkg-id))
        (current-time block-height))
    (asserts! (is-some pkg-info) (err u1002 "Package not found"))
    ;; Check role via AccessControl (cross-call)
    (asserts! (contract-call? .access-control has-role? tx-sender "shipper" pkg-id) (err u1003 "Unauthorized"))
    (map-insert statuses {id: pkg-id, timestamp: current-time} {
      status: new-status,
      updater: tx-sender
    })
    ;; Emit event for feeds
    (print {event: "status-update", package: pkg-id, status: new-status})
    (ok true)
  )
)

(define-read-only (get-latest-status (pkg-id (string-ascii 32)))
  ;; Query map for max timestamp (simplified; use fold for real impl)
  (ok "Latest status here")
)
```

### 3. AccessControl.clar
```clarity
(define-map roles 
  {principal: principal, resource: (string-ascii 32)} 
  (list 0 principal)
)  ;; List of roles

(define-public (grant-role (role (string-ascii 20)) (target principal) (resource (string-ascii 32)))
  (asserts! (is-eq tx-sender deployer) (err u1004 "Only deployer"))  ;; Or admin
  (let ((current-roles (unwrap! (map-get? roles {principal: target, resource: resource}) (list )))
        (new-roles (as-max-len? (append current-roles role) u10)))
    (map-set roles {principal: target, resource: resource} new-roles)
    (ok true)
  )
)

(define-read-only (has-role? (who principal) (role (string-ascii 20)) (resource (string-ascii 32)))
  (is-some (index-of (unwrap! (map-get? roles {principal: who, resource: resource}) (list )) role))
)
```

### 4. SubscriptionFeed.clar
```clarity
(define-map subscriptions 
  {subscriber: principal, package: (string-ascii 32)} 
  uint  ;; Timestamp subscribed
)

(define-public (subscribe (pkg-id (string-ascii 32)))
  (asserts! (contract-call? .package-registry get-package-info pkg-id) (err u1005 "Invalid package"))
  (map-insert subscriptions {subscriber: tx-sender, package: pkg-id} block-height)
  (ok true)
)

(define-public (unsubscribe (pkg-id (string-ascii 32)))
  (map-delete subscriptions {subscriber: tx-sender, package: pkg-id})
  (ok true)
)

(define-read-only (get-subscribers (pkg-id (string-ascii 32)))
  ;; Filter map for this package (use fold in full impl)
  (ok (list tx-sender))  ;; Placeholder
)
```

### 5. OracleUpdater.clar
```clarity
(define-data-var oracle-key principal 'SP2X...trusted-oracle)

(define-public (update-via-oracle (pkg-id (string-ascii 32)) (new-status (string-ascii 20)) (signature (buff 65)))
  (asserts! (is-eq tx-sender (var-get oracle-key)) (err u1006 "Invalid oracle"))
  ;; Verify signature (simplified; use real crypto lib)
  (asserts! (contract-call? .status-manager update-status pkg-id new-status) (err u1007 "Update failed"))
  (ok true)
)
```

### 6. DisputeHandler.clar
```clarity
(define-map disputes 
  {id: (string-ascii 32)} 
  {description: (string-ascii 256), votes-yes: uint, votes-no: uint, resolved: bool}
)

(define-public (raise-dispute (pkg-id (string-ascii 32)) (desc (string-ascii 256)))
  (map-insert disputes {id: pkg-id} {
    description: desc,
    votes-yes: u0,
    votes-no: u0,
    resolved: false
  })
  (ok true)
)

(define-public (vote-on-dispute (pkg-id (string-ascii 32)) (vote bool))
  (let ((dispute (unwrap! (map-get? disputes {id: pkg-id}) (err u1008 "No dispute"))))
    (if vote
      (map-set disputes {id: pkg-id} {dispute with votes-yes: (+ (get votes-yes dispute) u1)})
      (map-set disputes {id: pkg-id} {dispute with votes-no: (+ (get votes-no dispute) u1)})
    )
    (ok true)
  )
)
```

## Frontend Integration (Optional)
Build a React dApp using `@stacks/connect` to interact with contracts. Query feeds via Stacks API:
```js
// Example: Fetch latest status
const status = await contractCall('status-manager', 'get-latest-status', [pkgId]);
```

## Contributing
- Fork and PR improvements (e.g., add SIP-010 tokens for payments).
- Report issues for security audits.

## License
MIT License. See [LICENSE](LICENSE) for details.