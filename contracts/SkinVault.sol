// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SKIN — Put money where your mouth is
/// @notice A memecoin creator locks a money bond + their allocation on
///         X Layer and post-quantum-signs the launch terms. If they break
///         the terms inside the lock window, the bond pays buyers pro-rata
///         automatically and their soulbound PQ identity is marked RUGGED
///         forever. If they survive the window, the bond returns and the
///         identity is marked SURVIVED. History follows the PQ key, not
///         the wallet, so a fresh wallet does not reset reputation.
/// @dev Honest limits: the bond covers a stated % of buyer money (capacity
///      is capped so coverage is real). Creator side-wallets bought
///      separately are not locked; a drop in the registered creator
///      wallet's token balance beyond maxSellBps is the observable break.
///      A bond proves money at risk, never that a coin is good.
contract SkinVault {
    /// @notice X Layer ML-DSA-65 verification precompile.
    /// @dev Input: packed publicKey(1952) || signature(3309) || message.
    ///      Output: 32-byte word, 1 = valid. Confirmed 2026-12-30.
    address public constant MLDSA65_PRECOMPILE =
        0x786C617965720000000000000000000000000100;

    enum State { ACTIVE, BROKEN, SURVIVED }

    struct Identity {
        bytes32 pqKeyHash;
        uint32 launches;
        uint32 rugged;
        uint32 survived;
        bool exists;
    }

    struct Launch {
        address creator;
        address token;
        bytes32 pqKeyHash;
        uint256 bond;            // native OKB locked
        uint16 coverageBps;      // bond as % of max buyer inflow, e.g. 5000 = 50%
        uint256 totalBought;     // native OKB paid in by buyers
        uint256 allocationLocked;
        uint256 saleSupplyLeft;
        uint256 tokensPerWei;    // fixed sale rate
        uint256 creatorSideStart;// creator wallet token balance at launch
        uint16 maxSellBps;       // allowed drop of side balance in window
        uint64 lockUntil;
        State state;
        bool pqVerified;
        bool exists;
    }

    address public owner;
    bool public pqRequired;
    uint256 public launchCount;
    uint256 public identityCount;
    bool private _entered;

    mapping(uint256 => Launch) public launches;
    mapping(bytes32 => Identity) public identities;      // pqKeyHash -> identity
    mapping(uint256 => mapping(address => uint256)) public contribution;
    mapping(uint256 => mapping(address => bool)) public claimed;
    // Soulbound badge: one per PQ identity, never transferable.
    mapping(bytes32 => uint256) public badgeOfIdentity;
    mapping(uint256 => bytes32) public badgeIdentity;
    uint256 public badgeCount;

    event LaunchCreated(uint256 indexed id, address indexed creator, address indexed token,
        bytes32 pqKeyHash, uint256 bond, uint16 coverageBps, uint64 lockUntil, bool pqVerified);
    event Bought(uint256 indexed id, address indexed buyer, uint256 paid, uint256 tokens);
    event BondToppedUp(uint256 indexed id, uint256 added, uint256 bond);
    event Broken(uint256 indexed id, address indexed triggeredBy, uint256 bondToBuyers);
    event Claimed(uint256 indexed id, address indexed buyer, uint256 payout);
    event Survived(uint256 indexed id, address indexed creator, uint256 bondReturned);
    event BadgeMinted(uint256 indexed badgeId, bytes32 indexed pqKeyHash);

    error NotOwner(); error BadInput(); error NotCreator(); error NotActive();
    error CapacityExceeded(); error SoldOut(); error TermsNotBroken();
    error WindowNotOver(); error AlreadyClaimed(); error NothingToClaim();
    error PqVerificationFailed(); error BadgeNonTransferable(); error Reentrant();
    error TransferFailed();

    modifier nonReentrant() {
        if (_entered) revert Reentrant();
        _entered = true; _; _entered = false;
    }

    constructor(bool _pqRequired) { owner = msg.sender; pqRequired = _pqRequired; }

    function setPqRequired(bool required) external {
        if (msg.sender != owner) revert NotOwner();
        pqRequired = required;
    }

    /// @notice Verify an ML-DSA-65 signature via the X Layer precompile.
    function verifyPQ(bytes memory publicKey, bytes32 messageHash, bytes memory signature)
        public view returns (bool)
    {
        if (publicKey.length != 1952 || signature.length != 3309) return false;
        (bool ok, bytes memory ret) = MLDSA65_PRECOMPILE.staticcall(
            abi.encodePacked(publicKey, signature, messageHash));
        return ok && ret.length == 32 && abi.decode(ret, (uint256)) == 1;
    }

    struct LaunchInput {
        address token;
        uint256 allocation;      // creator tokens locked in vault
        uint256 saleSupply;      // tokens sold to buyers through the vault
        uint256 tokensPerWei;    // fixed rate
        uint16 coverageBps;      // 100..10000
        uint16 maxSellBps;       // allowed side-balance drop, e.g. 1000 = 10%
        uint64 lockUntil;
        bytes pqPublicKey;
        bytes pqSignature;
    }

    /// @notice Create a bonded launch. msg.value is the bond (native OKB).
    /// @dev Creator must approve allocation + saleSupply to this vault first.
    function createLaunch(LaunchInput calldata s) external payable nonReentrant returns (uint256 id) {
        if (s.token == address(0) || msg.value == 0) revert BadInput();
        if (s.coverageBps < 100 || s.coverageBps > 10_000) revert BadInput();
        if (s.maxSellBps > 10_000 || s.lockUntil <= block.timestamp) revert BadInput();
        if (s.allocation == 0 || s.saleSupply == 0 || s.tokensPerWei == 0) revert BadInput();
        bytes32 termsHash = keccak256(abi.encode(msg.sender, s.token, s.allocation,
            s.saleSupply, s.tokensPerWei, s.coverageBps, s.maxSellBps, s.lockUntil, msg.value));
        bool pqVerified = verifyPQ(s.pqPublicKey, termsHash, s.pqSignature);
        if (pqRequired && !pqVerified) revert PqVerificationFailed();
        bytes32 keyHash = keccak256(s.pqPublicKey);
        _pull(s.token, msg.sender, s.allocation + s.saleSupply);
        id = ++launchCount;
        Launch storage l = launches[id];
        l.creator = msg.sender; l.token = s.token; l.pqKeyHash = keyHash;
        l.bond = msg.value; l.coverageBps = s.coverageBps;
        l.allocationLocked = s.allocation; l.saleSupplyLeft = s.saleSupply;
        l.tokensPerWei = s.tokensPerWei; l.maxSellBps = s.maxSellBps;
        l.lockUntil = s.lockUntil; l.state = State.ACTIVE;
        l.pqVerified = pqVerified; l.exists = true;
        l.creatorSideStart = IERC20(s.token).balanceOf(msg.sender);
        _touchIdentity(keyHash);
        emit LaunchCreated(id, msg.sender, s.token, keyHash, msg.value,
            s.coverageBps, s.lockUntil, pqVerified);
    }

    /// @notice Max buyer inflow the bond actually covers.
    function capacity(uint256 id) public view returns (uint256) {
        Launch storage l = launches[id];
        return l.bond * 10_000 / l.coverageBps;
    }

    function capacityLeft(uint256 id) external view returns (uint256) {
        uint256 cap = capacity(id);
        uint256 bought = launches[id].totalBought;
        return cap > bought ? cap - bought : 0;
    }

    /// @notice Buy into a bonded launch at the fixed rate. Capacity-capped
    ///         so the stated coverage % is always backed by the bond.
    function buy(uint256 id) external payable nonReentrant {
        Launch storage l = launches[id];
        if (!l.exists || l.state != State.ACTIVE) revert NotActive();
        if (msg.value == 0) revert BadInput();
        if (l.totalBought + msg.value > capacity(id)) revert CapacityExceeded();
        uint256 tokens = msg.value * l.tokensPerWei;
        if (tokens > l.saleSupplyLeft) revert SoldOut();
        l.totalBought += msg.value;
        l.saleSupplyLeft -= tokens;
        contribution[id][msg.sender] += msg.value;
        _push(l.token, msg.sender, tokens);
        emit Bought(id, msg.sender, msg.value, tokens);
    }

    /// @notice Creator tops up the bond to raise bonded capacity.
    function topUpBond(uint256 id) external payable {
        Launch storage l = launches[id];
        if (!l.exists || l.state != State.ACTIVE) revert NotActive();
        if (msg.sender != l.creator) revert NotCreator();
        if (msg.value == 0) revert BadInput();
        l.bond += msg.value;
        emit BondToppedUp(id, msg.value, l.bond);
    }

    /// @notice Is the break condition observable right now? Creator side
    ///         balance dropped beyond maxSellBps inside the lock window.
    function termsBroken(uint256 id) public view returns (bool) {
        Launch storage l = launches[id];
        if (!l.exists || l.state != State.ACTIVE) return false;
        if (block.timestamp >= l.lockUntil) return false;
        if (l.creatorSideStart == 0) return false;
        uint256 nowBal = IERC20(l.token).balanceOf(l.creator);
        uint256 floorBal = l.creatorSideStart * (10_000 - l.maxSellBps) / 10_000;
        return nowBal < floorBal;
    }

    /// @notice Anyone can slash once terms are observably broken. The bond
    ///         becomes claimable by buyers pro-rata; identity marked RUGGED.
    function slash(uint256 id) external nonReentrant {
        Launch storage l = launches[id];
        if (!l.exists || l.state != State.ACTIVE) revert NotActive();
        if (!termsBroken(id)) revert TermsNotBroken();
        l.state = State.BROKEN;
        identities[l.pqKeyHash].rugged += 1;
        emit Broken(id, msg.sender, l.bond);
    }

    /// @notice Creator voluntarily breaks: same slash, no hiding.
    function breakLaunch(uint256 id) external nonReentrant {
        Launch storage l = launches[id];
        if (!l.exists || l.state != State.ACTIVE) revert NotActive();
        if (msg.sender != l.creator) revert NotCreator();
        if (block.timestamp >= l.lockUntil) revert WindowNotOver();
        l.state = State.BROKEN;
        identities[l.pqKeyHash].rugged += 1;
        emit Broken(id, msg.sender, l.bond);
    }

    /// @notice Buyer claims their pro-rata share of the slashed bond.
    ///         Payout = contribution * bond / totalBought, capped at
    ///         contribution (coverage % of what they put in).
    function claim(uint256 id) external nonReentrant {
        Launch storage l = launches[id];
        if (!l.exists || l.state != State.BROKEN) revert NotActive();
        if (claimed[id][msg.sender]) revert AlreadyClaimed();
        uint256 paid = contribution[id][msg.sender];
        if (paid == 0 || l.totalBought == 0) revert NothingToClaim();
        uint256 payout = paid * l.bond / l.totalBought;
        if (payout > paid) payout = paid;
        claimed[id][msg.sender] = true;
        (bool ok, ) = msg.sender.call{value: payout}("");
        if (!ok) revert TransferFailed();
        emit Claimed(id, msg.sender, payout);
    }

    /// @notice Window survived: bond + allocation + unsold supply return,
    ///         identity marked SURVIVED. Buyer inflow goes to the creator.
    function finalizeSurvived(uint256 id) external nonReentrant {
        Launch storage l = launches[id];
        if (!l.exists || l.state != State.ACTIVE) revert NotActive();
        if (block.timestamp < l.lockUntil) revert WindowNotOver();
        l.state = State.SURVIVED;
        identities[l.pqKeyHash].survived += 1;
        uint256 bondBack = l.bond;
        uint256 inflow = l.totalBought;
        l.bond = 0; l.totalBought = 0;
        _push(l.token, l.creator, l.allocationLocked + l.saleSupplyLeft);
        l.allocationLocked = 0; l.saleSupplyLeft = 0;
        (bool ok, ) = l.creator.call{value: bondBack + inflow}("");
        if (!ok) revert TransferFailed();
        emit Survived(id, l.creator, bondBack);
    }

    /// @notice Full history for a PQ identity: the anti-reset record.
    function historyOf(bytes32 pqKeyHash) external view
        returns (uint32 launches_, uint32 rugged_, uint32 survived_)
    {
        Identity storage i = identities[pqKeyHash];
        return (i.launches, i.rugged, i.survived);
    }

    function _touchIdentity(bytes32 keyHash) internal {
        Identity storage i = identities[keyHash];
        if (!i.exists) {
            i.exists = true; i.pqKeyHash = keyHash; identityCount += 1;
            uint256 badgeId = ++badgeCount;
            badgeOfIdentity[keyHash] = badgeId;
            badgeIdentity[badgeId] = keyHash;
            emit BadgeMinted(badgeId, keyHash);
        }
        i.launches += 1;
    }

    // Soulbound: every transfer path reverts.
    function transferBadge(address, uint256) external pure { revert BadgeNonTransferable(); }
    function approveBadge(address, uint256) external pure { revert BadgeNonTransferable(); }

    function _pull(address token, address from, uint256 amount) internal {
        if (!IERC20(token).transferFrom(from, address(this), amount)) revert TransferFailed();
    }
    function _push(address token, address to, uint256 amount) internal {
        if (amount == 0) return;
        if (!IERC20(token).transfer(to, amount)) revert TransferFailed();
    }
}

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function transfer(address, uint256) external returns (bool);
    function transferFrom(address, address, uint256) external returns (bool);
}
