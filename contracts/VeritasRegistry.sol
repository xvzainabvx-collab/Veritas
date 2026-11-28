// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
/// Avalanche C-Chain credential registry. Only hashes/refs on-chain; no personal data.
contract VeritasRegistry {
    enum Level { AIAssessed, PracticallyDemonstrated, HumanAttested, CredentialVerified }
    struct Credential {
        address recipient; address issuer; string credType; bytes32 metadataHash;
        bytes32 evidenceHash; string schemaRef; Level level;
        uint64 issuedAt; uint64 expiresAt; bool revoked; uint256 replacedBy;
    }
    address public owner;
    uint256 public nextId = 1;
    mapping(address => bool) public isIssuer;
    mapping(uint256 => Credential) private creds;
    mapping(uint256 => address[]) public verifiers;
    event IssuerSet(address indexed issuer, bool allowed);
    event Issued(uint256 indexed id, address indexed recipient, address indexed issuer, bytes32 metadataHash);
    event Revoked(uint256 indexed id, address indexed by);
    event Replaced(uint256 indexed oldId, uint256 indexed newId);
    event Verified(uint256 indexed id, address indexed verifier, uint64 at);
    modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }
    modifier onlyIssuer() { require(isIssuer[msg.sender], "not authorized issuer"); _; }
    constructor() { owner = msg.sender; }
    function setIssuer(address a, bool ok) external onlyOwner { isIssuer[a] = ok; emit IssuerSet(a, ok); }
    function _issue(address to, string memory t, bytes32 m, bytes32 e, string memory s, Level l, uint64 exp) internal returns (uint256 id) {
        require(to != address(0), "bad recipient");
        require(to != msg.sender, "self-issuance forbidden");
        require(exp == 0 || exp > block.timestamp, "bad expiry");
        id = nextId++;
        creds[id] = Credential(to, msg.sender, t, m, e, s, l, uint64(block.timestamp), exp, false, 0);
        emit Issued(id, to, msg.sender, m);
    }
    function issue(address to, string calldata t, bytes32 m, bytes32 e, string calldata s, Level l, uint64 exp)
        external onlyIssuer returns (uint256) { return _issue(to, t, m, e, s, l, exp); }
    function replace(uint256 oldId, string calldata t, bytes32 m, bytes32 e, string calldata s, Level l, uint64 exp)
        external onlyIssuer returns (uint256 id) {
        Credential storage c = creds[oldId];
        require(c.issuer == msg.sender && !c.revoked, "cannot replace");
        id = _issue(c.recipient, t, m, e, s, l, exp);
        c.revoked = true; c.replacedBy = id; emit Replaced(oldId, id);
    }
    function revoke(uint256 id) external {
        Credential storage c = creds[id];
        require(c.issuer == msg.sender || msg.sender == owner, "not allowed");
        require(!c.revoked, "already revoked");
        c.revoked = true; emit Revoked(id, msg.sender);
    }
    function get(uint256 id) external view returns (Credential memory) { require(creds[id].issuedAt != 0, "unknown"); return creds[id]; }
    function isValid(uint256 id) public view returns (bool) {
        Credential storage c = creds[id];
        return c.issuedAt != 0 && !c.revoked && isIssuer[c.issuer] && (c.expiresAt == 0 || c.expiresAt > block.timestamp);
    }
    function recordVerification(uint256 id) external { require(creds[id].issuedAt != 0, "unknown"); verifiers[id].push(msg.sender); emit Verified(id, msg.sender, uint64(block.timestamp)); }
    function verificationCount(uint256 id) external view returns (uint256) { return verifiers[id].length; }
}
