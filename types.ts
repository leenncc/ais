// User & Auth
export enum Role {
  ADMIN = 'ADMIN',
  WORKER = 'WORKER'
}

export enum EntityType {
  FARM = 'FARM',
  PROCESSOR = 'PROCESSOR'
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  entityId: string;
  active?: boolean; // New field
}

export interface Entity {
  id: string;
  name: string;
  type: EntityType;
  ownerId: string;
}

// System
export interface ActivityLog {
  id: string;
  entityId: string;
  userId: string;
  userName: string;
  action: string;
  details: string;
  timestamp: string;
}

// Master Data
export enum MaterialCategory {
  GRAINS = 'GRAINS',
  SUBSTRATES = 'SUBSTRATES',
  CONSUMABLES = 'CONSUMABLES',
  CHEMICALS = 'CHEMICALS',
  SPECIES = 'SPECIES', // Added
  OTHER = 'OTHER'      // Added
}

export enum UnitOfMeasure {
  KG = 'KG',
  BAG = 'BAG',
  LITER = 'LITER',
  PCS = 'PCS'
}

export interface Vendor {
  id: string;
  entityId: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  paymentTerms: string;
}

export interface Material {
  id: string;
  entityId: string;
  name: string; // Unique constraint check needed logic side
  category: MaterialCategory;
  uom: string; // Changed from UnitOfMeasure to string to allow custom input
  defaultVendorId?: string;
  standardCost: number;
}

export interface InventoryRecord {
  materialId: string;
  entityId: string;
  quantityOnHand: number;
  location: string;
}

// Inventory Movements
export enum InventoryMovementType {
  PROCUREMENT = 'PROCUREMENT',
  CONSUMPTION = 'CONSUMPTION',
  ADJUSTMENT = 'ADJUSTMENT',
  INITIAL = 'INITIAL'
}

export interface InventoryTransaction {
  id: string;
  entityId: string;
  materialId: string;
  type: InventoryMovementType;
  quantityChange: number;
  batchId?: string; // For CONSUMPTION
  poId?: string;    // For PROCUREMENT
  reason?: string;  // For ADJUSTMENT
  date: string;
  performedBy: string;
}

// Production
export enum BatchStatus {
  PLANNING = 'PLANNING',
  INCUBATION = 'INCUBATION',
  FRUITING = 'FRUITING',
  COMPLETED = 'COMPLETED'
}

export interface BatchRecipeItem {
  materialId: string;
  requiredQty: number;
}

export interface Batch {
  id: string; // Format: BT-YY-MM-XXX
  entityId: string;
  
  // Planning Details
  species: string;
  location: string;
  startDate: string; // Estimated Starting Date
  maturityDays: number; // Maturity Index in days
  targetYield: number; // kg
  
  status: BatchStatus;
  recipe: BatchRecipeItem[]; // Batch Material Planning
  actualYield: number;
  notes: string;
}

// Procurement
export enum RequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  ORDERED = 'ORDERED'
}

export interface PurchaseRequest {
  id: string;
  entityId: string;
  requesterId: string;
  batchId: string;
  materialId: string;
  requestedQty: number; // Calculated: Target - Current Stock
  status: RequestStatus;
  dateCreated: string;
  adminNotes?: string; // Added field for comments
}

export enum POStatus {
  PENDING_APPROVAL = 'PENDING_APPROVAL', // New status
  ISSUED = 'ISSUED', // Approved
  RECEIVED = 'RECEIVED', // GRN
  PAID = 'PAID',
  PARTIAL_PAID = 'PARTIAL_PAID'
}

export interface POLineItem {
  materialId: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface PurchaseOrder {
  id: string;
  entityId: string;
  vendorId: string;
  prIds: string[]; // Linked PRs
  items: POLineItem[]; // Snapshot of items
  totalAmount: number;
  status: POStatus;
  dateIssued: string;
  quotationUrl?: string; // URL or Base64 of the uploaded file
  paymentProofUrl?: string;
  createdBy: string;
}

export type Language = 'en' | 'ms';

export interface TranslationDictionary {
  [key: string]: {
    en: string;
    ms: string;
  };
}