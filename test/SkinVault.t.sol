// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "../contracts/SkinVault.sol";

contract MockToken {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    function mint(address to, uint256 amt) external { balanceOf[to] += amt; }
    function approve(address sp, uint256 amt) external returns (bool) { allowance[msg.sender][sp] = amt; return true; }
    function transfer(address to, uint256 amt) external returns (bool) {
        require(balanceOf[msg.sender] >= amt); balanceOf[msg.sender] -= amt; balanceOf[to] += amt; return true;
    }
    function transferFrom(address f, address to, uint256 amt) external returns (bool) {
        require(balanceOf[f] >= amt && allowance[f][msg.sender] >= amt);
        allowance[f][msg.sender] -= amt; balanceOf[f] -= amt; balanceOf[to] += amt; return true;
    }
}

/// @notice Foundry tests (forge test). pqRequired=false locally: no
///         precompile on a plain test chain; PQ path verified on X Layer.
contract SkinVaultTest {
    SkinVault vault; MockToken token;
    address creator = address(this);
    receive() external payable {}

    function setUp() public {
        vault = new SkinVault(false);
        token = new MockToken();
        token.mint(creator, 1_000_000);
        token.approve(address(vault), 1_000_000);
    }
    function _launch() internal returns (uint256 id) {
        // bond 5 ether, 50% coverage -> capacity 10 ether; creator keeps
        // 400k side balance after locking 100k allocation + 500k sale supply
        id = vault.createLaunch{value: 5 ether}(SkinVault.LaunchInput(
            address(token), 100_000, 500_000, 1000, 5000, 1000,
            uint64(block.timestamp + 7 days), hex"01", hex"02"));
    }
    function testCapacityCapped() public {
        uint256 id = _launch();
        require(vault.capacity(id) == 10 ether, "capacity");
        try vault.buy{value: 11 ether}(id) { revert("should cap"); } catch {}
    }
    function testBuyAndSlashPaysHalf() public {
        uint256 id = _launch();
        vault.buy{value: 10 ether}(id); // this contract is also buyer here
        vault.breakLaunch(id);
        uint256 before = address(this).balance;
        vault.claim(id);
        require(address(this).balance - before == 5 ether, "50% back");
        (, uint32 rugged, ) = vault.historyOf(keccak256(hex"01"));
        require(rugged == 1, "marked rugged");
    }
    function testSideDumpTriggersSlash() public {
        uint256 id = _launch();
        require(!vault.termsBroken(id), "quiet at start");
        token.transfer(address(0xDEAD), 50_000); // side 400k -> 350k, floor 360k
        require(vault.termsBroken(id), "dump observable");
        vault.slash(id);
    }
    function testNearMissStaysQuiet() public {
        uint256 id = _launch();
        token.transfer(address(0xDEAD), 40_000); // exactly at floor 360k
        require(!vault.termsBroken(id), "near miss quiet");
        try vault.slash(id) { revert("should not slash"); } catch {}
    }
    function testBadgeNonTransferable() public {
        _launch();
        try vault.transferBadge(address(1), 1) { revert("sbt"); } catch {}
    }
}
