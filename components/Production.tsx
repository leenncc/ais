import React, { useState, useEffect } from 'react';
import { Plus, Factory, Leaf, Edit2, Calendar, MapPin, Sprout, Trash2 } from 'lucide-react';
import { User, Batch, Material, BatchStatus, BatchRecipeItem } from '../types';
import { StorageService } from '../services/storageService';

interface Props {
  user: User;
}

const LOCATIONS = [
  'Incubation Room 1', 'Incubation Room 2', 
  'Fruiting Chamber A', 'Fruiting Chamber B', 
  'Greenhouse 1', 'Greenhouse 2'
];

const SPECIES_OPTIONS = [
  'Grey Oyster (Pleurotus ostreatus)',
  'White Oyster (Pleurotus florida)',
  'Lion\'s Mane (Hericium erinaceus)',
  'Shiitake (Lentinula edodes)',
  'Reishi (Ganoderma lucidum)'
];

export const Production: React.FC<Props> = ({ user }) => {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [showModal, setShowModal] = useState(false);
  const KEYS = StorageService.getKeys();

  // Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    species: '',
    location: LOCATIONS[0],
    startDate: new Date().toISOString().split('T')[0],
    maturityDays: 45,
    targetYield: 100
  });
  
  const [recipe, setRecipe] = useState<BatchRecipeItem[]>([]);

  const loadData = () => {
    setBatches(StorageService.getAll<Batch>(KEYS.BATCHES, user.entityId));
    setMaterials(StorageService.getAll<Material>(KEYS.MATERIALS, user.entityId));
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const openModal = (batch?: Batch) => {
    if (batch) {
      setEditingId(batch.id);
      setFormData({
        species: batch.species || '',
        location: batch.location || LOCATIONS[0],
        startDate: batch.startDate ? new Date(batch.startDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        maturityDays: batch.maturityDays || 45,
        targetYield: batch.targetYield || 100
      });
      setRecipe(batch.recipe || []);
    } else {
      setEditingId(null);
      setFormData({
        species: SPECIES_OPTIONS[0],
        location: LOCATIONS[0],
        startDate: new Date().toISOString().split('T')[0],
        maturityDays: 45,
        targetYield: 100
      });
      setRecipe([]);
    }
    setShowModal(true);
  };

  const handleSaveBatch = () => {
    if (recipe.length === 0) {
      alert("Please add at least one material to the Batch Material Planning.");
      return;
    }

    if (!formData.species) {
      alert("Please select a species.");
      return;
    }

    const batchData: Batch = {
      id: editingId || StorageService.generateBatchId(user.entityId),
      entityId: user.entityId,
      status: editingId ? (batches.find(b => b.id === editingId)?.status || BatchStatus.PLANNING) : BatchStatus.PLANNING,
      recipe: recipe,
      actualYield: editingId ? (batches.find(b => b.id === editingId)?.actualYield || 0) : 0,
      notes: editingId ? (batches.find(b => b.id === editingId)?.notes || '') : '',
      
      // New Fields
      species: formData.species,
      location: formData.location,
      startDate: new Date(formData.startDate).toISOString(),
      maturityDays: Number(formData.maturityDays),
      targetYield: Number(formData.targetYield),
    };

    if (editingId) {
      StorageService.update(KEYS.BATCHES, batchData);
      StorageService.logActivity(user.entityId, user, 'UPDATE_BATCH', `Updated batch plan: ${batchData.id}`);
    } else {
      StorageService.add(KEYS.BATCHES, batchData);
      StorageService.logActivity(user.entityId, user, 'CREATE_BATCH', `Created new batch plan: ${batchData.id}`);
    }

    setShowModal(false);
    loadData();
  };

  const addToRecipe = (materialId: string) => {
    if (recipe.find(r => r.materialId === materialId)) return;
    setRecipe([...recipe, { materialId, requiredQty: 10 }]);
  };

  const updateRecipeQty = (materialId: string, qty: number) => {
    setRecipe(recipe.map(r => r.materialId === materialId ? { ...r, requiredQty: qty } : r));
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Batch Planning</h2>
        <button 
          onClick={() => openModal()}
          className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 shadow-sm"
        >
          <Plus size={20} /> Add New Plan
        </button>
      </div>

      <div className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        {batches.map(batch => (
          <div key={batch.id} className="bg-white rounded-xl shadow-sm border border-gray-200 hover:border-primary-300 transition-all overflow-hidden">
            {/* Header */}
            <div className="p-5 border-b bg-gray-50 flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-xs px-2 py-1 rounded-full font-bold ${
                    batch.status === BatchStatus.PLANNING ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'
                  }`}>
                    {batch.status}
                  </span>
                  <span className="text-xs text-gray-400 font-mono">{batch.id}</span>
                </div>
                <h3 className="font-bold text-gray-900 leading-tight">{batch.species || 'Unknown Species'}</h3>
              </div>
              <button 
                onClick={() => openModal(batch)}
                className="text-gray-400 hover:text-primary-600 p-1"
              >
                <Edit2 size={18} />
              </button>
            </div>
            
            {/* Body */}
            <div className="p-5 space-y-4">
               <div className="grid grid-cols-2 gap-4 text-sm">
                 <div className="flex items-start gap-2">
                   <Calendar size={16} className="text-gray-400 mt-0.5" />
                   <div>
                     <span className="block text-gray-500 text-xs">Est. Start</span>
                     <span className="font-medium">{new Date(batch.startDate).toLocaleDateString()}</span>
                   </div>
                 </div>
                 <div className="flex items-start gap-2">
                   <MapPin size={16} className="text-gray-400 mt-0.5" />
                   <div>
                     <span className="block text-gray-500 text-xs">Location</span>
                     <span className="font-medium truncate w-24">{batch.location}</span>
                   </div>
                 </div>
               </div>

               <div className="grid grid-cols-2 gap-4 text-sm">
                 <div className="flex items-start gap-2">
                   <Sprout size={16} className="text-gray-400 mt-0.5" />
                   <div>
                     <span className="block text-gray-500 text-xs">Maturity</span>
                     <span className="font-medium">{batch.maturityDays || '-'} days</span>
                   </div>
                 </div>
                 <div className="flex items-start gap-2">
                   <Factory size={16} className="text-gray-400 mt-0.5" />
                   <div>
                     <span className="block text-gray-500 text-xs">Target Yield</span>
                     <span className="font-medium">{batch.targetYield} kg</span>
                   </div>
                 </div>
               </div>

               <div className="pt-2">
                  <h4 className="text-xs font-semibold text-gray-400 uppercase mb-2">Planned Materials</h4>
                  <div className="flex flex-wrap gap-2">
                    {batch.recipe.slice(0, 3).map((r, idx) => {
                      const matName = materials.find(m => m.id === r.materialId)?.name || r.materialId;
                      return (
                        <span key={idx} className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                          {matName}: {r.requiredQty}
                        </span>
                      );
                    })}
                    {batch.recipe.length > 3 && (
                      <span className="text-xs text-gray-400 px-1 py-1">+{batch.recipe.length - 3} more</span>
                    )}
                  </div>
               </div>
            </div>
          </div>
        ))}
        {batches.length === 0 && (
          <div className="col-span-full py-12 text-center text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
             <Sprout size={48} className="mx-auto mb-4 opacity-20" />
             <p>No batch plans created yet.</p>
             <button onClick={() => openModal()} className="mt-2 text-primary-600 font-medium hover:underline">Start a new plan</button>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-6 border-b bg-gray-50 flex justify-between items-center sticky top-0">
              <div>
                <h3 className="text-xl font-bold text-gray-800">{editingId ? 'Edit Batch Plan' : 'New Batch Plan'}</h3>
                <p className="text-sm text-gray-500">Define growing parameters and material requirements.</p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><Plus size={24} className="rotate-45" /></button>
            </div>
            
            <div className="p-6 space-y-8">
              {/* Section 1: Basic Info */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wider border-b pb-2">1. Growing Parameters</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700">Species to be Grown</label>
                    <select 
                      className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      value={formData.species}
                      onChange={e => setFormData({...formData, species: e.target.value})}
                    >
                      <option value="">Select Species...</option>
                      {SPECIES_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700">Location</label>
                    <select 
                      className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      value={formData.location}
                      onChange={e => setFormData({...formData, location: e.target.value})}
                    >
                      {LOCATIONS.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700">Estimated Starting Date</label>
                    <input 
                      type="date" 
                      className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      value={formData.startDate}
                      onChange={e => setFormData({...formData, startDate: e.target.value})}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                     <div>
                      <label className="block text-sm font-medium mb-1 text-gray-700">Maturity Index</label>
                      <div className="relative">
                        <input 
                          type="number" 
                          className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          value={formData.maturityDays}
                          onChange={e => setFormData({...formData, maturityDays: Number(e.target.value)})}
                        />
                        <span className="absolute right-3 top-2.5 text-gray-400 text-sm">Days</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1 text-gray-700">Target Yield</label>
                       <div className="relative">
                        <input 
                          type="number" 
                          className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          value={formData.targetYield}
                          onChange={e => setFormData({...formData, targetYield: Number(e.target.value)})}
                        />
                        <span className="absolute right-3 top-2.5 text-gray-400 text-sm">kg</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Material Planning */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wider border-b pb-2 flex items-center gap-2">
                  2. Batch Material Planning
                </h4>
                
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                  {recipe.length === 0 && (
                    <div className="text-center py-4 text-gray-400 text-sm">
                      No materials added to this plan yet.
                    </div>
                  )}
                  
                  <div className="space-y-3">
                    {recipe.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-3 bg-white p-2 rounded-lg border border-gray-100 shadow-sm">
                        <select 
                          disabled 
                          className="flex-1 bg-transparent font-medium text-gray-800"
                          value={item.materialId}
                        >
                          {materials.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                        <div className="flex items-center gap-2">
                          <input 
                            type="number" 
                            className="w-20 border rounded p-1 text-right"
                            value={item.requiredQty}
                            onChange={(e) => updateRecipeQty(item.materialId, Number(e.target.value))}
                          />
                          <span className="text-xs text-gray-500 w-8">Units</span>
                        </div>
                        <button 
                          onClick={() => setRecipe(recipe.filter(r => r !== item))}
                          className="text-red-400 hover:text-red-600 p-2 hover:bg-red-50 rounded"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 pt-4 border-t border-gray-200 flex gap-2">
                    <select 
                      className="flex-1 border border-gray-300 rounded-lg p-2 text-sm"
                      id="mat-selector"
                    >
                      <option value="">Select Material to Add...</option>
                      {materials.filter(m => !recipe.find(r => r.materialId === m.id)).map(m => (
                        <option key={m.id} value={m.id}>{m.name} ({m.uom})</option>
                      ))}
                    </select>
                    <button 
                      className="px-4 py-2 bg-soil-800 hover:bg-soil-900 text-white rounded-lg text-sm font-medium transition-colors"
                      onClick={() => {
                        const sel = document.getElementById('mat-selector') as HTMLSelectElement;
                        if(sel.value) {
                          addToRecipe(sel.value);
                          sel.value = "";
                        }
                      }}
                    >
                      Add Material
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 border-t bg-gray-50 flex justify-end gap-3 rounded-b-xl sticky bottom-0">
              <button 
                onClick={() => setShowModal(false)} 
                className="px-5 py-2.5 text-gray-600 font-medium hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleSaveBatch} 
                className="bg-primary-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-primary-700 shadow-sm transition-colors"
              >
                {editingId ? 'Save Changes' : 'Create Plan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};