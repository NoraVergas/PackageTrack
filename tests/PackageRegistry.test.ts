import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, uintCV, principalCV, stringUtf8CV } from "@stacks/transactions";

const ERR_ALREADY_EXISTS = 1002;
const ERR_UNAUTHORIZED = 1003;
const ERR_INVALID_STATUS = 1004;
const ERR_PACKAGE_INACTIVE = 1006;
const ERR_INVALID_ID = 1007;
const ERR_MAX_PACKAGES_EXCEEDED = 1008;
const ERR_NO_PACKAGE = 1012;
const ERR_INVALID_PARAM = 1014;
const ERR_AUTHORITY_NOT_SET = 1015;
const ERR_INVALID_CREATION_FEE = 1017;
const ERR_INVALID_MAX_PACKAGES = 1018;
const ERR_INVALID_METADATA_URI = 1020;
const ERR_INVALID_LOCATION = 1021;
const ERR_INVALID_CURRENCY = 1022;
const ERR_INVALID_WEIGHT = 1023;
const ERR_INVALID_DIMENSIONS = 1024;
const ERR_INVALID_INSURANCE = 1025;
const ERR_INVALID_TRACKING_CODE = 1028;
const ERR_INVALID_ORIGIN = 1029;
const ERR_INVALID_DESTINATION = 1030;

interface PackageData {
  owner: string;
  createdAt: number;
  initialStatus: string;
  metadataUri: string;
  isActive: boolean;
  location: string;
  currency: string;
  weight: number;
  dimensions: string;
  insuranceValue: number;
  recipient: string;
  sender: string;
  trackingCode: string;
  origin: string;
  destination: string;
}

interface PackageUpdate {
  updateStatus: string;
  updateTimestamp: number;
  updater: string;
  updateLocation: string;
}

interface PackageHistory {
  status: string;
  timestamp: number;
  location: string;
}

interface Result<T> {
  ok: boolean;
  value: T | number;
}

class PackageRegistryMock {
  state: {
    nextId: number;
    maxPackages: number;
    creationFee: number;
    authorityContract: string | null;
    contractOwner: string;
    packages: Map<string, PackageData>;
    packageUpdates: Map<string, PackageUpdate>;
    packageHistory: Map<string, Map<number, PackageHistory>>;
    historyIndex: Map<string, number>;
  } = {
    nextId: 0,
    maxPackages: 1000000,
    creationFee: 100,
    authorityContract: null,
    contractOwner: "ST1TEST",
    packages: new Map(),
    packageUpdates: new Map(),
    packageHistory: new Map(),
    historyIndex: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextId: 0,
      maxPackages: 1000000,
      creationFee: 100,
      authorityContract: null,
      contractOwner: "ST1TEST",
      packages: new Map(),
      packageUpdates: new Map(),
      packageHistory: new Map(),
      historyIndex: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (this.caller !== this.state.contractOwner) {
      return { ok: false, value: ERR_UNAUTHORIZED };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: ERR_AUTHORITY_NOT_SET };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMaxPackages(newMax: number): Result<boolean> {
    if (this.caller !== this.state.contractOwner) {
      return { ok: false, value: ERR_UNAUTHORIZED };
    }
    if (newMax <= 0) {
      return { ok: false, value: ERR_INVALID_MAX_PACKAGES };
    }
    this.state.maxPackages = newMax;
    return { ok: true, value: true };
  }

  setCreationFee(newFee: number): Result<boolean> {
    if (this.caller !== this.state.contractOwner) {
      return { ok: false, value: ERR_UNAUTHORIZED };
    }
    if (newFee < 0) {
      return { ok: false, value: ERR_INVALID_CREATION_FEE };
    }
    this.state.creationFee = newFee;
    return { ok: true, value: true };
  }

  registerPackage(
    packageId: string,
    initialStatus: string,
    metadataUri: string,
    location: string,
    currency: string,
    weight: number,
    dimensions: string,
    insuranceValue: number,
    recipient: string,
    sender: string,
    trackingCode: string,
    origin: string,
    destination: string
  ): Result<string> {
    if (this.state.nextId >= this.state.maxPackages) {
      return { ok: false, value: ERR_MAX_PACKAGES_EXCEEDED };
    }
    if (packageId.length === 0 || packageId.length > 32) {
      return { ok: false, value: ERR_INVALID_ID };
    }
    if (!["pending", "shipped", "delivered", "returned"].includes(initialStatus)) {
      return { ok: false, value: ERR_INVALID_STATUS };
    }
    if (metadataUri.length === 0 || metadataUri.length > 256) {
      return { ok: false, value: ERR_INVALID_METADATA_URI };
    }
    if (location.length === 0 || location.length > 100) {
      return { ok: false, value: ERR_INVALID_LOCATION };
    }
    if (!["STX", "USD", "BTC"].includes(currency)) {
      return { ok: false, value: ERR_INVALID_CURRENCY };
    }
    if (weight <= 0) {
      return { ok: false, value: ERR_INVALID_WEIGHT };
    }
    if (dimensions.length === 0) {
      return { ok: false, value: ERR_INVALID_DIMENSIONS };
    }
    if (insuranceValue < 0) {
      return { ok: false, value: ERR_INVALID_INSURANCE };
    }
    if (recipient === this.caller) {
      return { ok: false, value: ERR_INVALID_PARAM };
    }
    if (sender === this.caller) {
      return { ok: false, value: ERR_INVALID_PARAM };
    }
    if (trackingCode.length === 0 || trackingCode.length > 50) {
      return { ok: false, value: ERR_INVALID_TRACKING_CODE };
    }
    if (origin.length === 0 || origin.length > 100) {
      return { ok: false, value: ERR_INVALID_ORIGIN };
    }
    if (destination.length === 0 || destination.length > 100) {
      return { ok: false, value: ERR_INVALID_DESTINATION };
    }
    if (this.state.packages.has(packageId)) {
      return { ok: false, value: ERR_ALREADY_EXISTS };
    }
    if (!this.state.authorityContract) {
      return { ok: false, value: ERR_AUTHORITY_NOT_SET };
    }

    this.stxTransfers.push({ 
      amount: this.state.creationFee, 
      from: this.caller, 
      to: this.state.authorityContract 
    });

    const pkg: PackageData = {
      owner: this.caller,
      createdAt: this.blockHeight,
      initialStatus,
      metadataUri,
      isActive: true,
      location,
      currency,
      weight,
      dimensions,
      insuranceValue,
      recipient,
      sender,
      trackingCode,
      origin,
      destination,
    };
    this.state.packages.set(packageId, pkg);
    
    if (!this.state.packageHistory.has(packageId)) {
      this.state.packageHistory.set(packageId, new Map());
    }
    this.state.packageHistory.get(packageId)!.set(0, { 
      status: initialStatus, 
      timestamp: this.blockHeight, 
      location 
    });
    this.state.historyIndex.set(packageId, 1);
    this.state.nextId++;
    return { ok: true, value: packageId };
  }

  updatePackageStatus(packageId: string, newStatus: string, newLocation: string): Result<boolean> {
    const pkg = this.state.packages.get(packageId);
    if (!pkg) {
      return { ok: false, value: ERR_NO_PACKAGE };
    }
    if (pkg.owner !== this.caller) {
      return { ok: false, value: ERR_UNAUTHORIZED };
    }
    if (!pkg.isActive) {
      return { ok: false, value: ERR_PACKAGE_INACTIVE };
    }
    if (!["pending", "shipped", "delivered", "returned"].includes(newStatus)) {
      return { ok: false, value: ERR_INVALID_STATUS };
    }
    if (newLocation.length === 0 || newLocation.length > 100) {
      return { ok: false, value: ERR_INVALID_LOCATION };
    }

    const currentIndex = this.state.historyIndex.get(packageId) || 0;
    this.state.packageHistory.get(packageId)!.set(currentIndex, { 
      status: newStatus, 
      timestamp: this.blockHeight, 
      location: newLocation 
    });
    this.state.historyIndex.set(packageId, currentIndex + 1);
    this.state.packageUpdates.set(packageId, {
      updateStatus: newStatus,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
      updateLocation: newLocation,
    });
    return { ok: true, value: true };
  }

  transferOwnership(packageId: string, newOwner: string): Result<boolean> {
    const pkg = this.state.packages.get(packageId);
    if (!pkg) {
      return { ok: false, value: ERR_NO_PACKAGE };
    }
    if (pkg.owner !== this.caller) {
      return { ok: false, value: ERR_UNAUTHORIZED };
    }
    if (!pkg.isActive) {
      return { ok: false, value: ERR_PACKAGE_INACTIVE };
    }
    if (newOwner === this.caller) {
      return { ok: false, value: ERR_INVALID_PARAM };
    }
    this.state.packages.set(packageId, { ...pkg, owner: newOwner });
    return { ok: true, value: true };
  }

  deactivatePackage(packageId: string): Result<boolean> {
    const pkg = this.state.packages.get(packageId);
    if (!pkg) {
      return { ok: false, value: ERR_NO_PACKAGE };
    }
    if (pkg.owner !== this.caller) {
      return { ok: false, value: ERR_UNAUTHORIZED };
    }
    this.state.packages.set(packageId, { ...pkg, isActive: false });
    return { ok: true, value: true };
  }

  getPackageInfo(packageId: string): PackageData | null {
    return this.state.packages.get(packageId) || null;
  }

  packageExists(packageId: string): boolean {
    return this.state.packages.has(packageId);
  }

  isPackageOwner(packageId: string, who: string): boolean {
    const pkg = this.state.packages.get(packageId);
    return pkg ? pkg.owner === who : false;
  }

  getPackageHistory(packageId: string, index: number): PackageHistory | null {
    return this.state.packageHistory.get(packageId)?.get(index) || null;
  }

  getHistoryLength(packageId: string): number {
    return this.state.historyIndex.get(packageId) || 0;
  }

  getLastUpdate(packageId: string): PackageUpdate | null {
    return this.state.packageUpdates.get(packageId) || null;
  }

  getContractStats(): { totalPackages: number; maxPackages: number; creationFee: number } {
    return {
      totalPackages: this.state.nextId,
      maxPackages: this.state.maxPackages,
      creationFee: this.state.creationFee,
    };
  }
}

describe("PackageRegistry Contract", () => {
  let registry: PackageRegistryMock;

  beforeEach(() => {
    registry = new PackageRegistryMock();
    registry.reset();
  });

  it("registers a package successfully", () => {
    registry.setAuthorityContract("ST2TEST");
    const result = registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe("PKG001");

    const pkg = registry.getPackageInfo("PKG001");
    expect(pkg?.owner).toBe("ST1TEST");
    expect(pkg?.initialStatus).toBe("pending");
    expect(pkg?.metadataUri).toBe("ipfs://meta");
    expect(pkg?.isActive).toBe(true);
    expect(pkg?.location).toBe("Warehouse A");
    expect(pkg?.currency).toBe("STX");
    expect(pkg?.weight).toBe(500);
    expect(pkg?.dimensions).toBe("10x10x10");
    expect(pkg?.insuranceValue).toBe(1000);
    expect(pkg?.recipient).toBe("ST3RECIP");
    expect(pkg?.sender).toBe("ST4SENDER");
    expect(pkg?.trackingCode).toBe("TRACK123");
    expect(pkg?.origin).toBe("Origin City");
    expect(pkg?.destination).toBe("Dest City");
    expect(registry.stxTransfers).toEqual([{ amount: 100, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects duplicate package ids", () => {
    registry.setAuthorityContract("ST2TEST");
    registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    const result = registry.registerPackage(
      "PKG001",
      "shipped",
      "ipfs://meta2",
      "Warehouse B",
      "USD",
      600,
      "12x12x12",
      2000,
      "ST5RECIP",
      "ST6SENDER",
      "TRACK456",
      "Origin Town",
      "Dest Town"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ALREADY_EXISTS);
  });

  it("rejects registration without authority contract", () => {
    const result = registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_SET);
  });

  it("rejects invalid status", () => {
    registry.setAuthorityContract("ST2TEST");
    const result = registry.registerPackage(
      "PKG001",
      "invalid",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_STATUS);
  });

  it("updates package status successfully", () => {
    registry.setAuthorityContract("ST2TEST");
    registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    const result = registry.updatePackageStatus("PKG001", "shipped", "Transit Hub");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);

    const update = registry.getLastUpdate("PKG001");
    expect(update?.updateStatus).toBe("shipped");
    expect(update?.updateLocation).toBe("Transit Hub");
    expect(update?.updater).toBe("ST1TEST");

    const history = registry.getPackageHistory("PKG001", 1);
    expect(history?.status).toBe("shipped");
    expect(history?.location).toBe("Transit Hub");
    expect(registry.getHistoryLength("PKG001")).toBe(2);
  });

  it("rejects status update by non-owner", () => {
    registry.setAuthorityContract("ST2TEST");
    registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    registry.caller = "ST5FAKE";
    const result = registry.updatePackageStatus("PKG001", "shipped", "Transit Hub");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_UNAUTHORIZED);
  });

  it("transfers ownership successfully", () => {
    registry.setAuthorityContract("ST2TEST");
    registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    const result = registry.transferOwnership("PKG001", "ST6NEWOWNER");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const pkg = registry.getPackageInfo("PKG001");
    expect(pkg?.owner).toBe("ST6NEWOWNER");
  });

  it("deactivates package successfully", () => {
    registry.setAuthorityContract("ST2TEST");
    registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    const result = registry.deactivatePackage("PKG001");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const pkg = registry.getPackageInfo("PKG001");
    expect(pkg?.isActive).toBe(false);
  });

  it("returns correct contract stats", () => {
    registry.setAuthorityContract("ST2TEST");
    registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    registry.registerPackage(
      "PKG002",
      "shipped",
      "ipfs://meta2",
      "Warehouse B",
      "USD",
      600,
      "12x12x12",
      2000,
      "ST5RECIP",
      "ST6SENDER",
      "TRACK456",
      "Origin Town",
      "Dest Town"
    );
    const stats = registry.getContractStats();
    expect(stats.totalPackages).toBe(2);
    expect(stats.maxPackages).toBe(1000000);
    expect(stats.creationFee).toBe(100);
  });

  it("checks package existence correctly", () => {
    registry.setAuthorityContract("ST2TEST");
    registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(registry.packageExists("PKG001")).toBe(true);
    expect(registry.packageExists("PKG999")).toBe(false);
  });

  it("verifies package owner correctly", () => {
    registry.setAuthorityContract("ST2TEST");
    registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(registry.isPackageOwner("PKG001", "ST1TEST")).toBe(true);
    expect(registry.isPackageOwner("PKG001", "ST7FAKE")).toBe(false);
  });

  it("rejects registration with max packages exceeded", () => {
    registry.setAuthorityContract("ST2TEST");
    registry.state.maxPackages = 1;
    registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    const result = registry.registerPackage(
      "PKG002",
      "shipped",
      "ipfs://meta2",
      "Warehouse B",
      "USD",
      600,
      "12x12x12",
      2000,
      "ST5RECIP",
      "ST6SENDER",
      "TRACK456",
      "Origin Town",
      "Dest Town"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_PACKAGES_EXCEEDED);
  });

  it("sets creation fee successfully", () => {
    const result = registry.setCreationFee(200);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(registry.state.creationFee).toBe(200);
    registry.setAuthorityContract("ST2TEST");
    registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(registry.stxTransfers).toEqual([{ amount: 200, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects invalid package ID length", () => {
    registry.setAuthorityContract("ST2TEST");
    const result = registry.registerPackage(
      "TOOLONGPACKAGEID1234567890123456789012345678901234567890",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_ID);
  });

  it("rejects empty metadata URI", () => {
    registry.setAuthorityContract("ST2TEST");
    const result = registry.registerPackage(
      "PKG001",
      "pending",
      "",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_METADATA_URI);
  });

  it("rejects invalid currency", () => {
    registry.setAuthorityContract("ST2TEST");
    const result = registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "INVALID",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CURRENCY);
  });

  it("rejects zero weight", () => {
    registry.setAuthorityContract("ST2TEST");
    const result = registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      0,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_WEIGHT);
  });

  it("rejects negative insurance value", () => {
    registry.setAuthorityContract("ST2TEST");
    const result = registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      -100,
      "ST3RECIP",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_INSURANCE);
  });

  it("rejects self as recipient", () => {
    registry.setAuthorityContract("ST2TEST");
    const result = registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST1TEST",
      "ST4SENDER",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_PARAM);
  });

  it("rejects self as sender", () => {
    registry.setAuthorityContract("ST2TEST");
    const result = registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST1TEST",
      "TRACK123",
      "Origin City",
      "Dest City"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_PARAM);
  });

  it("rejects invalid tracking code", () => {
    registry.setAuthorityContract("ST2TEST");
    const result = registry.registerPackage(
      "PKG001",
      "pending",
      "ipfs://meta",
      "Warehouse A",
      "STX",
      500,
      "10x10x10",
      1000,
      "ST3RECIP",
      "ST4SENDER",
      "",
      "Origin City",
      "Dest City"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_TRACKING_CODE);
  });
});