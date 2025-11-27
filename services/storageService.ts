import { 
  User, Entity, Material, Vendor, Batch, PurchaseRequest, PurchaseOrder, 
  Role, EntityType, BatchStatus, InventoryRecord, ActivityLog, InventoryTransaction, InventoryMovementType
} from '../types';

const STORAGE_KEYS = {
  USERS: 'mn_users',
  ENTITIES: 'mn_entities',
  MATERIALS: 'mn_materials',
  VENDORS: 'mn_vendors',
  INVENTORY: 'mn_inventory',
  TRANSACTIONS: 'mn_inv_transactions',
  BATCHES: 'mn_batches',
  PRS: 'mn_prs',
  POS: 'mn_pos',
  ACTIVITY: 'mn_activity',
};

const SETTINGS_KEYS = {
  GOOGLE_SCRIPT_URL: 'mn_google_script_url',
  GOOGLE_SHEET_ID: 'mn_google_sheet_id'
};

// Generic Helper
const getCollection = <T>(key: string): T[] => {
  const str = localStorage.getItem(key);
  return str ? JSON.parse(str) : [];
};

const saveCollection = <T>(key: string, data: T[]) => {
  localStorage.setItem(key, JSON.stringify(data));
};

// Seed initial data if empty
const seedData = () => {
  if (!localStorage.getItem(STORAGE_KEYS.ENTITIES)) {
    const demoEntity: Entity = {
      id: 'ent_001',
      name: 'Green Spore Co-op',
      type: EntityType.FARM,
      ownerId: 'usr_admin'
    };
    
    const demoAdmin: User = {
      id: 'usr_admin',
      name: 'Ali Admin',
      email: 'admin@farm.com',
      role: Role.ADMIN,
      entityId: 'ent_001',
      active: true
    };

    const demoWorker: User = {
      id: 'usr_worker',
      name: 'Siti Worker',
      email: 'worker@farm.com',
      role: Role.WORKER,
      entityId: 'ent_001',
      active: true
    };

    localStorage.setItem(STORAGE_KEYS.ENTITIES, JSON.stringify([demoEntity]));
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify([demoAdmin, demoWorker]));
    
    // Seed some inventory/materials
    const materials: Material[] = [
      { id: 'mat_001', entityId: 'ent_001', name: 'Rye Grain', category: 'GRAINS' as any, uom: 'KG' as any, standardCost: 5.50 },
      { id: 'mat_002', entityId: 'ent_001', name: 'Oak Sawdust', category: 'SUBSTRATES' as any, uom: 'KG' as any, standardCost: 2.00 },
    ];
    localStorage.setItem(STORAGE_KEYS.MATERIALS, JSON.stringify(materials));

    const inventory: InventoryRecord[] = [
      { materialId: 'mat_001', entityId: 'ent_001', quantityOnHand: 20, location: 'Main Storage' }, 
      { materialId: 'mat_002', entityId: 'ent_001', quantityOnHand: 500, location: 'Main Storage' }
    ];
    localStorage.setItem(STORAGE_KEYS.INVENTORY, JSON.stringify(inventory));

    // Seed Initial Transactions so table isn't empty
    const transactions: InventoryTransaction[] = [
      {
        id: 'tx_init_1', entityId: 'ent_001', materialId: 'mat_001', type: InventoryMovementType.INITIAL,
        quantityChange: 20, date: new Date().toISOString(), performedBy: 'System'
      },
      {
        id: 'tx_init_2', entityId: 'ent_001', materialId: 'mat_002', type: InventoryMovementType.INITIAL,
        quantityChange: 500, date: new Date().toISOString(), performedBy: 'System'
      }
    ];
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
  }
};

seedData();

export const StorageService = {
  // Auth simulation
  login: async (email: string): Promise<User | null> => {
    const users = getCollection<User>(STORAGE_KEYS.USERS);
    // Ensure active check
    const user = users.find(u => u.email === email);
    if (user && user.active === false) return null; // Block inactive
    return user || null;
  },

  // Generics with Entity Isolation
  getAll: <T extends { entityId: string }>(key: string, entityId: string): T[] => {
    const all = getCollection<T>(key);
    return all.filter(item => item.entityId === entityId);
  },

  // Basic add/update without automatic logging (manual logging in components)
  add: <T>(key: string, item: T) => {
    const all = getCollection<T>(key);
    all.push(item);
    saveCollection(key, all);
  },

  update: <T extends { id: string }>(key: string, item: T) => {
    const all = getCollection<T>(key);
    const index = all.findIndex(i => i.id === item.id);
    if (index !== -1) {
      all[index] = item;
      saveCollection(key, all);
    }
  },

  // Logging
  logActivity: (entityId: string, user: User, action: string, details: string) => {
    const logs = getCollection<ActivityLog>(STORAGE_KEYS.ACTIVITY);
    const newLog: ActivityLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      entityId,
      userId: user.id,
      userName: user.name,
      action,
      details,
      timestamp: new Date().toISOString()
    };
    logs.unshift(newLog); // Prepend for newest first
    // Keep only last 100 logs
    if (logs.length > 100) logs.pop();
    saveCollection(STORAGE_KEYS.ACTIVITY, logs);
  },

  getActivities: (entityId: string): ActivityLog[] => {
    return getCollection<ActivityLog>(STORAGE_KEYS.ACTIVITY)
      .filter(l => l.entityId === entityId);
  },

  // Specific Logic
  getInventory: (entityId: string, materialId: string): number => {
    const all = getCollection<InventoryRecord>(STORAGE_KEYS.INVENTORY);
    const record = all.find(i => i.entityId === entityId && i.materialId === materialId);
    return record ? record.quantityOnHand : 0;
  },

  // Updated to support transactions
  updateStock: (
    entityId: string, 
    materialId: string, 
    qtyDelta: number,
    meta: {
      type: InventoryMovementType,
      batchId?: string,
      poId?: string,
      reason?: string,
      performedBy?: string
    }
  ) => {
    // 1. Update Balance
    const allInv = getCollection<InventoryRecord>(STORAGE_KEYS.INVENTORY);
    let record = allInv.find(i => i.entityId === entityId && i.materialId === materialId);
    
    if (record) {
      record.quantityOnHand += qtyDelta;
    } else {
      allInv.push({
        entityId,
        materialId,
        quantityOnHand: qtyDelta,
        location: 'Main Storage'
      });
    }
    saveCollection(STORAGE_KEYS.INVENTORY, allInv);

    // 2. Log Transaction
    const transactions = getCollection<InventoryTransaction>(STORAGE_KEYS.TRANSACTIONS);
    const newTx: InventoryTransaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      entityId,
      materialId,
      quantityChange: qtyDelta,
      type: meta.type,
      batchId: meta.batchId,
      poId: meta.poId,
      reason: meta.reason,
      date: new Date().toISOString(),
      performedBy: meta.performedBy || 'System'
    };
    transactions.unshift(newTx);
    saveCollection(STORAGE_KEYS.TRANSACTIONS, transactions);
  },

  getTransactions: (entityId: string): InventoryTransaction[] => {
    return getCollection<InventoryTransaction>(STORAGE_KEYS.TRANSACTIONS)
      .filter(t => t.entityId === entityId);
  },

  generateBatchId: (entityId: string): string => {
    const now = new Date();
    const yy = now.getFullYear().toString().slice(-2);
    const mm = (now.getMonth() + 1).toString().padStart(2, '0');
    const prefix = `BT-${yy}-${mm}`;
    
    const batches = getCollection<Batch>(STORAGE_KEYS.BATCHES)
      .filter(b => b.entityId === entityId && b.id.startsWith(prefix));
    
    const seq = (batches.length + 1).toString().padStart(3, '0');
    return `${prefix}-${seq}`;
  },

  // --- GOOGLE SHEETS CONNECTION ---

  setConnectionSettings: (url: string, sheetId: string) => {
    localStorage.setItem(SETTINGS_KEYS.GOOGLE_SCRIPT_URL, url);
    localStorage.setItem(SETTINGS_KEYS.GOOGLE_SHEET_ID, sheetId);
  },

  getConnectionSettings: () => {
    return {
      url: localStorage.getItem(SETTINGS_KEYS.GOOGLE_SCRIPT_URL) || '',
      sheetId: localStorage.getItem(SETTINGS_KEYS.GOOGLE_SHEET_ID) || ''
    };
  },
  
  // Backwards compat
  getGoogleScriptUrl: () => localStorage.getItem(SETTINGS_KEYS.GOOGLE_SCRIPT_URL) || '',
  setGoogleScriptUrl: (url: string) => localStorage.setItem(SETTINGS_KEYS.GOOGLE_SCRIPT_URL, url),

  syncToGoogle: async (): Promise<boolean> => {
    const url = localStorage.getItem(SETTINGS_KEYS.GOOGLE_SCRIPT_URL);
    const sheetId = localStorage.getItem(SETTINGS_KEYS.GOOGLE_SHEET_ID);
    
    if (!url) throw new Error("Google Apps Script URL not configured.");
    if (!sheetId) throw new Error("Google Spreadsheet ID not configured.");

    const rawData = {
      [STORAGE_KEYS.MATERIALS]: getCollection(STORAGE_KEYS.MATERIALS),
      [STORAGE_KEYS.VENDORS]: getCollection(STORAGE_KEYS.VENDORS),
      [STORAGE_KEYS.INVENTORY]: getCollection(STORAGE_KEYS.INVENTORY),
      [STORAGE_KEYS.TRANSACTIONS]: getCollection(STORAGE_KEYS.TRANSACTIONS),
      [STORAGE_KEYS.BATCHES]: getCollection(STORAGE_KEYS.BATCHES),
      [STORAGE_KEYS.PRS]: getCollection(STORAGE_KEYS.PRS),
      [STORAGE_KEYS.POS]: getCollection(STORAGE_KEYS.POS),
      [STORAGE_KEYS.USERS]: getCollection(STORAGE_KEYS.USERS),
      [STORAGE_KEYS.ACTIVITY]: getCollection(STORAGE_KEYS.ACTIVITY),
      [STORAGE_KEYS.ENTITIES]: getCollection(STORAGE_KEYS.ENTITIES),
    };

    // New wrapper structure
    const payload = {
      spreadsheetId: sheetId,
      data: rawData
    };

    // Use no-cors mode for simplicity
    await fetch(url, {
      method: 'POST',
      mode: 'no-cors', 
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload)
    });

    return true;
  },

  syncFromGoogle: async (): Promise<boolean> => {
    const url = localStorage.getItem(SETTINGS_KEYS.GOOGLE_SCRIPT_URL);
    const sheetId = localStorage.getItem(SETTINGS_KEYS.GOOGLE_SHEET_ID);

    if (!url) throw new Error("Google Apps Script URL not configured.");
    if (!sheetId) throw new Error("Google Spreadsheet ID not configured.");

    // Append spreadsheetId as query param
    const fetchUrl = `${url}${url.includes('?') ? '&' : '?'}spreadsheetId=${encodeURIComponent(sheetId)}`;

    const response = await fetch(fetchUrl, { method: 'GET' });
    const data = await response.json();

    if (data && !data.error) {
      Object.keys(data).forEach(key => {
        if (Object.values(STORAGE_KEYS).includes(key)) {
          localStorage.setItem(key, JSON.stringify(data[key]));
        }
      });
      return true;
    } else if (data.error) {
       throw new Error(data.error);
    }
    return false;
  },

  getKeys: () => STORAGE_KEYS
};