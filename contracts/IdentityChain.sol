// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IdentityChain - Employee identity registry
/// @notice Stores encrypted profiles and document CIDs; never store plaintext personal data.
contract IdentityChain {
    enum Role { NONE, EMPLOYEE, HR, ADMIN }
    struct Identity {
        uint256 id; address owner; address createdBy;
        string encryptedProfile; string documentCID; bytes32 contentHash;
        uint64 createdAt; uint64 updatedAt; bool active;
    }

    address public admin;
    uint256 public nextIdentityId = 1;
    bool public paused;
    mapping(address => Role) public roles;
    mapping(address => uint256) public identityIdOf;
    mapping(uint256 => Identity) private identities;
    mapping(address => mapping(address => bool)) public accessGranted;
    address[] private registeredEmployees;
    address[] private knownAccounts;
    mapping(address => bool) private accountKnown;

    event RoleChanged(address indexed account, Role role);
    event IdentityCreated(uint256 indexed id, address indexed owner, address indexed createdBy, bytes32 contentHash);
    event IdentityUpdated(uint256 indexed id, address indexed owner, bytes32 contentHash);
    event DocumentLinked(uint256 indexed id, string cid);
    event AccessChanged(address indexed owner, address indexed viewer, bool granted);
    event IdentityRevoked(uint256 indexed id, address indexed owner);
    event PauseChanged(bool paused);

    modifier onlyAdmin() { require(msg.sender == admin, "Admin only"); _; }
    modifier onlyHRorAdmin() { require(roles[msg.sender] == Role.HR || roles[msg.sender] == Role.ADMIN, "HR/Admin only"); _; }
    modifier whenNotPaused() { require(!paused, "Contract paused"); _; }

    constructor() { admin = msg.sender; roles[msg.sender] = Role.ADMIN; _remember(msg.sender); emit RoleChanged(msg.sender, Role.ADMIN); }

    function _remember(address account) internal { if (!accountKnown[account]) { accountKnown[account] = true; knownAccounts.push(account); } }

    function setRole(address account, Role role) external onlyAdmin {
        require(account != address(0), "Zero address");
        require(account != admin || role == Role.ADMIN, "Cannot remove admin role");
        roles[account] = role; _remember(account); emit RoleChanged(account, role);
    }

    function createIdentity(address employee, string calldata encryptedProfile, string calldata documentCID, bytes32 contentHash)
        external onlyHRorAdmin whenNotPaused returns (uint256 id)
    {
        require(employee != address(0), "Zero employee");
        require(identityIdOf[employee] == 0, "Identity already exists");
        require(bytes(encryptedProfile).length > 0, "Encrypted profile required");
        id = nextIdentityId++;
        identities[id] = Identity(id, employee, msg.sender, encryptedProfile, documentCID, contentHash,
            uint64(block.timestamp), uint64(block.timestamp), true);
        identityIdOf[employee] = id; registeredEmployees.push(employee); _remember(employee);
        if (roles[employee] == Role.NONE) roles[employee] = Role.EMPLOYEE;
        emit IdentityCreated(id, employee, msg.sender, contentHash);
        if (bytes(documentCID).length > 0) emit DocumentLinked(id, documentCID);
    }

    function updateIdentity(string calldata encryptedProfile, string calldata documentCID, bytes32 contentHash) external whenNotPaused {
        uint256 id = identityIdOf[msg.sender]; require(id != 0, "No identity");
        Identity storage item = identities[id]; require(item.active, "Identity revoked");
        item.encryptedProfile = encryptedProfile; item.documentCID = documentCID; item.contentHash = contentHash;
        item.updatedAt = uint64(block.timestamp); emit IdentityUpdated(id, msg.sender, contentHash);
        if (bytes(documentCID).length > 0) emit DocumentLinked(id, documentCID);
    }

    function grantAccess(address viewer) external whenNotPaused {
        require(identityIdOf[msg.sender] != 0, "No identity"); require(viewer != address(0) && viewer != msg.sender, "Invalid viewer");
        accessGranted[msg.sender][viewer] = true; emit AccessChanged(msg.sender, viewer, true);
    }
    function revokeAccess(address viewer) external {
        require(identityIdOf[msg.sender] != 0, "No identity"); accessGranted[msg.sender][viewer] = false;
        emit AccessChanged(msg.sender, viewer, false);
    }
    function revokeIdentity(address employee) external onlyHRorAdmin {
        uint256 id = identityIdOf[employee]; require(id != 0, "No identity");
        require(msg.sender == admin || identities[id].createdBy == msg.sender, "HR can only revoke own creations");
        identities[id].active = false;
        emit IdentityRevoked(id, employee);
    }
    function restoreIdentity(address employee) external onlyHRorAdmin {
        uint256 id = identityIdOf[employee]; require(id != 0, "No identity"); identities[id].active = true;
    }
    function getIdentity(address employee) external view returns (Identity memory) {
        uint256 id = identityIdOf[employee]; require(id != 0, "No identity"); Identity storage item = identities[id];
        require(msg.sender == item.owner || roles[msg.sender] == Role.ADMIN || (roles[msg.sender] == Role.HR && item.createdBy == msg.sender) || accessGranted[employee][msg.sender], "Access denied");
        return item;
    }
    function verifyIdentity(address employee, bytes32 suppliedHash) external view returns (bool) {
        uint256 id = identityIdOf[employee]; require(id != 0, "No identity"); Identity storage item = identities[id];
        require(msg.sender == item.owner || roles[msg.sender] == Role.ADMIN || (roles[msg.sender] == Role.HR && item.createdBy == msg.sender) || accessGranted[employee][msg.sender], "Access denied");
        return item.active && item.contentHash == suppliedHash;
    }
    function employeeCount() external view returns (uint256) { return registeredEmployees.length; }
    function accountCount() external view returns (uint256) { return knownAccounts.length; }
    function accountAt(uint256 index) external view returns (address) { return knownAccounts[index]; }
    function employeeAt(uint256 index) external view returns (address) { return registeredEmployees[index]; }
    function getIdentityCreator(address employee) external view returns (address) {
        uint256 id = identityIdOf[employee]; require(id != 0, "No identity"); return identities[id].createdBy;
    }
    function setPaused(bool value) external onlyAdmin { paused = value; emit PauseChanged(value); }
}
