import React, { useState, useEffect } from 'react';
import { Package, RefreshCw, X, Save, History, ArrowUpRight, ArrowDownLeft, AlertCircle } from 'lucide-react';
import { User, InventoryRecord, Material, Role, InventoryTransaction, InventoryMovementType } from '../types';
import { StorageService } from '../services/storageService';

interface Props {
  user: User;
}

export const Inventory: React.FC<Props> = ({ user }) => {
  const [inventory, setInventory] = useState<InventoryRecord[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const KEYS = StorageService.getKeys();

  // Adjustment Modal State
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    materialId: '',
    actualQty: 0,
    reason: ''
  });

  const loadData = () => {
    const inv = StorageService.getAll<InventoryRecord>(KEYS.INVENTORY, user.entityId);
    setInventory(inv);
    setMaterials(StorageService.getAll<Material>(KEYS.MATERIALS, user.entityId));
    setTransactions(StorageService.getTransactions(user.entityId));
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const openAdjustModal = () => {
    if (materials.length === 0) {
      alert("No materials defined in Master Data yet.");
      return;
    }
    setAdjustForm({
      materialId: materials[0].id,
      actualQty: 0,
      reason: 'Periodic Stocktake'
    });
    // Set initial quantity for the first item
    const currentQty = StorageService.getInventory(user.entityId, materials[0].id);
    setAdjustForm(prev => ({ ...prev, actualQty: currentQty }));
    
    setShowAdjustModal(true);
  };

  const handleMaterialChange = (matId: string) => {
    const currentQty = StorageService.getInventory(user.entityId, matId);
    setAdjustForm({
      ...adjustForm,
      materialId: matId,
      actualQty: currentQty
    });
  };

  const handleSaveAdjustment = () => {
    if (!adjustForm.materialId) return;

    const currentQty = StorageService.getInventory(user.entityId, adjustForm.materialId);
    const delta = adjustForm.actualQty - currentQty;

    if (delta === 0) {
      setShowAdjustModal(false);
      return;
    }

    const matName = materials.find(m => m.id === adjustForm.materialId)?.name || 'Unknown Item';

    StorageService.updateStock(
      user.entityId, 
      adjustForm.materialId, 
      delta,
      {
        type: InventoryMovementType.ADJUSTMENT,
        reason: adjustForm.reason,
        performedBy: user.name
      }
    );
    
    StorageService.logActivity(
      user.entityId, 
      user, 
      'ADJUST_STOCK', 
      `Manual adjustment for ${matName}: Changed ${currentQty} to ${adjustForm.actualQty} (${delta > 0 ? '+' : ''}${delta}).`
    );

    setShowAdjustModal(false);
    loadData();
  };

  return (
    <div className="space-y-8">
       <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Inventory Management</h2>
        {user.role === Role.ADMIN && (
             <button 
               onClick={openAdjustModal}
               className="text-sm bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg shadow-sm hover:bg-gray-50 flex items-center gap-2 font-medium"
             >
                 <RefreshCw size={16} /> Adjust Stock (Admin)
             </button>
        )}
      </div>

      {/* Stock Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {materials.map(mat => {
            const stock = inventory.find(i => i.materialId === mat.id);
            const qty = stock ? stock.quantityOnHand : 0;
            const isLow = qty < 10; // Demo threshold

            return (
                <div key={mat.id} className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between">
                    <div>
                        <h4 className="font-semibold text-gray-800">{mat.name}</h4>
                        <span className="text-xs text-gray-500">{mat.category} • {mat.uom}</span>
                    </div>
                    <div className="text-right">
                        <span className={`text-2xl font-bold block ${isLow ? 'text-red-600' : 'text-gray-800'}`}>
                            {qty}
                        </span>
                        <span className="text-xs text-gray-400">On Hand</span>
                    </div>
                </div>
            );
        })}
        {materials.length === 0 && (
          <div className="col-span-full p-8 text-center text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
             No materials found. Please go to Master Data to define materials first.
          </div>
        )}
      </div>
      
      {/* Movement Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-4 border-b bg-gray-50 flex items-center gap-2">
            <History size={18} className="text-gray-500" />
            <h3 className="font-bold text-gray-700">Inventory Movement History</h3>
        </div>
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600 uppercase border-b">
                    <tr>
                        <th className="p-4 w-32">Date</th>
                        <th className="p-4">Material</th>
                        <th className="p-4">Movement Type</th>
                        <th className="p-4">Details</th>
                        <th className="p-4 text-right">Qty Change</th>
                        <th className="p-4 text-right">User</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {transactions.map(tx => {
                        const mat = materials.find(m => m.id === tx.materialId);
                        const isPositive = tx.quantityChange > 0;
                        
                        let badgeColor = 'bg-gray-100 text-gray-600';
                        if (tx.type === InventoryMovementType.PROCUREMENT) badgeColor = 'bg-blue-100 text-blue-700';
                        if (tx.type === InventoryMovementType.CONSUMPTION) badgeColor = 'bg-amber-100 text-amber-700';
                        if (tx.type === InventoryMovementType.ADJUSTMENT) badgeColor = 'bg-purple-100 text-purple-700';

                        return (
                            <tr key={tx.id} className="hover:bg-gray-50">
                                <td className="p-4 text-gray-500 font-mono text-xs">
                                    {new Date(tx.date).toLocaleDateString()}<br/>
                                    {new Date(tx.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                </td>
                                <td className="p-4 font-medium text-gray-900">
                                    {mat?.name || tx.materialId}
                                    <span className="block text-xs text-gray-400 font-normal">{mat?.uom}</span>
                                </td>
                                <td className="p-4">
                                    <span className={`px-2 py-1 rounded text-xs font-semibold ${badgeColor}`}>
                                        {tx.type}
                                    </span>
                                </td>
                                <td className="p-4 text-gray-600 text-xs">
                                    {tx.type === InventoryMovementType.CONSUMPTION && (
                                        <div className="flex items-center gap-1">
                                            <span className="font-mono bg-gray-100 px-1 rounded">{tx.batchId}</span>
                                        </div>
                                    )}
                                    {tx.type === InventoryMovementType.PROCUREMENT && tx.poId && (
                                         <div>PO: <span className="font-mono">{tx.poId}</span></div>
                                    )}
                                    {tx.type === InventoryMovementType.ADJUSTMENT && (
                                        <span className="italic">{tx.reason}</span>
                                    )}
                                    {tx.type === InventoryMovementType.INITIAL && "Initial Balance"}
                                </td>
                                <td className={`p-4 text-right font-mono font-bold ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
                                    {isPositive ? '+' : ''}{tx.quantityChange}
                                </td>
                                <td className="p-4 text-right text-gray-500 text-xs">
                                    {tx.performedBy}
                                </td>
                            </tr>
                        );
                    })}
                    {transactions.length === 0 && (
                        <tr><td colSpan={6} className="p-8 text-center text-gray-400">No movements recorded yet.</td></tr>
                    )}
                </tbody>
            </table>
        </div>
      </div>

      {/* Adjustment Modal */}
      {showAdjustModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl">
            <div className="p-4 border-b flex justify-between items-center">
              <h3 className="font-bold text-lg">Adjust Stock Level</h3>
              <button onClick={() => setShowAdjustModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>
            
            <div className="p-6 space-y-4">
               <div>
                 <label className="block text-sm font-medium mb-1 text-gray-700">Select Material</label>
                 <select 
                   className="w-full border rounded-lg p-2.5 bg-gray-50"
                   value={adjustForm.materialId}
                   onChange={e => handleMaterialChange(e.target.value)}
                 >
                   {materials.map(m => (
                     <option key={m.id} value={m.id}>{m.name} ({m.uom})</option>
                   ))}
                 </select>
               </div>

               <div>
                 <label className="block text-sm font-medium mb-1 text-gray-700">Actual Quantity (Physical Count)</label>
                 <input 
                    type="number" 
                    className="w-full border border-gray-300 rounded-lg p-2.5 text-lg font-bold"
                    value={adjustForm.actualQty}
                    onChange={e => setAdjustForm({...adjustForm, actualQty: Number(e.target.value)})}
                 />
                 <p className="text-xs text-gray-500 mt-1">
                   System will calculate the adjustment automatically based on current stock.
                 </p>
               </div>

               <div>
                 <label className="block text-sm font-medium mb-1 text-gray-700">Reason</label>
                 <input 
                    type="text" 
                    className="w-full border border-gray-300 rounded-lg p-2.5"
                    placeholder="e.g. Broken bag, Monthly Stocktake"
                    value={adjustForm.reason}
                    onChange={e => setAdjustForm({...adjustForm, reason: e.target.value})}
                 />
               </div>
            </div>

            <div className="p-4 bg-gray-50 border-t rounded-b-xl flex justify-end gap-3">
               <button onClick={() => setShowAdjustModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
               <button 
                 onClick={handleSaveAdjustment} 
                 className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 flex items-center gap-2"
               >
                 <Save size={16} /> Save Adjustment
               </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};