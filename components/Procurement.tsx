import React, { useState, useEffect } from 'react';
import { ShoppingCart, AlertCircle, CheckCircle, FileText, Upload, Plus, Trash2, Edit, Check, X, MessageSquare, ThumbsUp, ThumbsDown } from 'lucide-react';
import { User, Role, PurchaseRequest, PurchaseOrder, RequestStatus, Batch, Material, POStatus, Vendor, POLineItem } from '../types';
import { StorageService } from '../services/storageService';

interface Props {
  user: User;
}

export const Procurement: React.FC<Props> = ({ user }) => {
  const [activeTab, setActiveTab] = useState<'pr' | 'po'>('pr');
  const [prs, setPrs] = useState<PurchaseRequest[]>([]);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  
  // PR Form
  const [showPrModal, setShowPrModal] = useState(false);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [gapAnalysis, setGapAnalysis] = useState<{ required: number, stock: number, request: number } | null>(null);

  // PR Review Form (Admin)
  const [reviewPr, setReviewPr] = useState<PurchaseRequest | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  // PO Form
  const [showPoModal, setShowPoModal] = useState(false);
  const [selectedPrIds, setSelectedPrIds] = useState<string[]>([]);
  const [poForm, setPoForm] = useState<{
    id?: string; // If editing
    vendorId: string;
    items: POLineItem[];
    quotationFile: string | null;
  }>({
    vendorId: '',
    items: [],
    quotationFile: null
  });

  const KEYS = StorageService.getKeys();

  const loadData = () => {
    setPrs(StorageService.getAll<PurchaseRequest>(KEYS.PRS, user.entityId));
    setPos(StorageService.getAll<PurchaseOrder>(KEYS.POS, user.entityId));
    setBatches(StorageService.getAll<Batch>(KEYS.BATCHES, user.entityId));
    setMaterials(StorageService.getAll<Material>(KEYS.MATERIALS, user.entityId));
    setVendors(StorageService.getAll<Vendor>(KEYS.VENDORS, user.entityId));
  };

  useEffect(() => {
    loadData();
  }, [user]);

  // --- PR LOGIC ---

  useEffect(() => {
    if (selectedBatchId && selectedMaterialId) {
      const batch = batches.find(b => b.id === selectedBatchId);
      const recipeItem = batch?.recipe.find(r => r.materialId === selectedMaterialId);
      const stock = StorageService.getInventory(user.entityId, selectedMaterialId);
      
      const required = recipeItem ? recipeItem.requiredQty : 0;
      const request = Math.max(0, required - stock);

      setGapAnalysis({ required, stock, request });
    } else {
      setGapAnalysis(null);
    }
  }, [selectedBatchId, selectedMaterialId, batches]);

  const handleSubmitPR = () => {
    if (!gapAnalysis || !selectedBatchId) return;

    const pr: PurchaseRequest = {
      id: `PR-${Date.now()}`,
      entityId: user.entityId,
      requesterId: user.id,
      batchId: selectedBatchId,
      materialId: selectedMaterialId,
      requestedQty: gapAnalysis.request,
      status: RequestStatus.PENDING,
      dateCreated: new Date().toISOString()
    };

    StorageService.add(KEYS.PRS, pr);
    StorageService.logActivity(user.entityId, user, 'CREATE_PR', `Created PR ${pr.id} for ${gapAnalysis.request} units`);
    setShowPrModal(false);
    loadData();
    setSelectedBatchId('');
    setSelectedMaterialId('');
  };

  const openReviewModal = (pr: PurchaseRequest) => {
      setReviewPr(pr);
      setReviewNotes('');
  };

  const handleProcessReview = (status: RequestStatus) => {
    if (!reviewPr) return;

    const allPrs = StorageService.getAll<PurchaseRequest>(KEYS.PRS, user.entityId);
    const prIndex = allPrs.findIndex(p => p.id === reviewPr.id);
    
    if (prIndex !== -1) {
      allPrs[prIndex].status = status;
      allPrs[prIndex].adminNotes = reviewNotes;

      localStorage.setItem(KEYS.PRS, JSON.stringify(allPrs));
      
      const actionVerb = status === RequestStatus.APPROVED ? 'APPROVED' : 'REJECTED';
      StorageService.logActivity(
          user.entityId, 
          user, 
          `${actionVerb}_PR`, 
          `${actionVerb} PR ${reviewPr.id}. Note: ${reviewNotes || 'None'}`
      );
      
      loadData();
      setReviewPr(null);
    }
  };

  // --- PO LOGIC ---

  const getApprovedPendingPrs = () => {
    // PRs that are Approved AND not already linked to an existing, non-deleted PO
    const linkedPrIds = pos.flatMap(po => po.prIds);
    return prs.filter(pr => pr.status === RequestStatus.APPROVED && !linkedPrIds.includes(pr.id));
  };

  const togglePrSelection = (prId: string) => {
    if (selectedPrIds.includes(prId)) {
      setSelectedPrIds(selectedPrIds.filter(id => id !== prId));
    } else {
      setSelectedPrIds([...selectedPrIds, prId]);
    }
  };

  const handleInitPoCreation = () => {
    if (selectedPrIds.length === 0) return alert("Please select at least one Approved PR.");
    
    // Group items from selected PRs
    const selectedPrs = prs.filter(p => selectedPrIds.includes(p.id));
    const items: POLineItem[] = selectedPrs.map(pr => {
       const mat = materials.find(m => m.id === pr.materialId);
       return {
         materialId: pr.materialId,
         quantity: pr.requestedQty,
         unitPrice: mat?.standardCost || 0,
         total: (mat?.standardCost || 0) * pr.requestedQty
       };
    });

    setPoForm({
      vendorId: '',
      items: items,
      quotationFile: null
    });
    setShowPoModal(true);
  };

  const handleEditPo = (po: PurchaseOrder) => {
    setSelectedPrIds(po.prIds);
    setPoForm({
      id: po.id,
      vendorId: po.vendorId,
      items: po.items,
      quotationFile: po.quotationUrl || null
    });
    setShowPoModal(true);
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // In a real app, upload to server. Here, we use FileReader for a small demo.
      // Warning: LocalStorage quota is small (5MB). Large files will crash it.
      // We will just store the name for simulation if it's too big, or a truncated string.
      const reader = new FileReader();
      reader.onload = (ev) => {
        const res = ev.target?.result as string;
        if (res.length > 1000000) {
            alert("File too large for demo storage. Storing filename only.");
            setPoForm({ ...poForm, quotationFile: `(Simulated) ${file.name}` });
        } else {
            setPoForm({ ...poForm, quotationFile: res });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const calculateTotal = () => {
    return poForm.items.reduce((sum, item) => sum + item.total, 0);
  };

  const handleSavePO = () => {
    if (!poForm.vendorId) return alert("Please select a vendor.");
    if (poForm.items.some(i => i.unitPrice <= 0 || i.quantity <= 0)) return alert("Please ensure all items have valid price and quantity.");
    if (!poForm.quotationFile) return alert("Please upload a supplier quotation.");

    const totalAmount = calculateTotal();
    const isEdit = !!poForm.id;

    const poData: PurchaseOrder = {
      id: poForm.id || `PO-${Date.now()}`,
      entityId: user.entityId,
      vendorId: poForm.vendorId,
      prIds: selectedPrIds,
      items: poForm.items,
      totalAmount: totalAmount,
      status: POStatus.PENDING_APPROVAL,
      dateIssued: new Date().toISOString(),
      quotationUrl: poForm.quotationFile,
      createdBy: user.name
    };

    if (isEdit) {
      StorageService.update(KEYS.POS, poData);
      StorageService.logActivity(user.entityId, user, 'UPDATE_PO', `Updated PO ${poData.id}. Status: Pending Approval.`);
    } else {
      StorageService.add(KEYS.POS, poData);
      StorageService.logActivity(user.entityId, user, 'CREATE_PO', `Created PO ${poData.id}. Status: Pending Approval.`);
    }

    setShowPoModal(false);
    setSelectedPrIds([]);
    loadData();
  };

  const handleApprovePO = (po: PurchaseOrder) => {
    if (user.role !== Role.ADMIN) return alert("Only admins can approve POs.");
    const updatedPO = { ...po, status: POStatus.ISSUED };
    StorageService.update(KEYS.POS, updatedPO);
    StorageService.logActivity(user.entityId, user, 'APPROVE_PO', `Approved PO ${po.id}. It is now ISSUED.`);
    loadData();
  };

  const handleDeletePO = (po: PurchaseOrder) => {
    // Rules:
    // If Pending: Worker or Admin can delete.
    // If Approved/Issued: Only Admin can delete.
    if (po.status !== POStatus.PENDING_APPROVAL && user.role !== Role.ADMIN) {
        return alert("Only Admins can delete approved Purchase Orders.");
    }
    
    if (confirm("Are you sure you want to delete this Purchase Order? Linked PRs will be released.")) {
        const allPos = StorageService.getAll<PurchaseOrder>(KEYS.POS, user.entityId);
        const filtered = allPos.filter(p => p.id !== po.id);
        localStorage.setItem(KEYS.POS, JSON.stringify(filtered));
        StorageService.logActivity(user.entityId, user, 'DELETE_PO', `Deleted PO ${po.id}`);
        loadData();
    }
  };

  const updatePoItem = (index: number, field: 'quantity' | 'unitPrice', value: number) => {
    const newItems = [...poForm.items];
    newItems[index] = { ...newItems[index], [field]: value };
    newItems[index].total = newItems[index].quantity * newItems[index].unitPrice;
    setPoForm({ ...poForm, items: newItems });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Procurement</h2>
        <div className="flex bg-white rounded-lg p-1 border">
          <button 
            className={`px-4 py-1 rounded ${activeTab === 'pr' ? 'bg-primary-100 text-primary-700 font-medium' : 'text-gray-500'}`}
            onClick={() => setActiveTab('pr')}
          >Requests (PR)</button>
          <button 
             className={`px-4 py-1 rounded ${activeTab === 'po' ? 'bg-primary-100 text-primary-700 font-medium' : 'text-gray-500'}`}
            onClick={() => setActiveTab('po')}
          >Orders (PO)</button>
        </div>
      </div>

      {/* --- PR TAB --- */}
      {activeTab === 'pr' && (
        <>
          <div className="flex justify-end">
            <button 
              onClick={() => setShowPrModal(true)}
              className="bg-primary-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-primary-700"
            >
              <ShoppingCart size={18} /> Create Request
            </button>
          </div>

          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="p-4">ID</th>
                  <th className="p-4">Batch Context</th>
                  <th className="p-4">Material</th>
                  <th className="p-4">Qty</th>
                  <th className="p-4">Status & Notes</th>
                  <th className="p-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {prs.map(pr => {
                    const matName = materials.find(m => m.id === pr.materialId)?.name;
                    return (
                        <tr key={pr.id}>
                            <td className="p-4 font-mono text-xs text-gray-500">{pr.id}</td>
                            <td className="p-4"><span className="bg-gray-100 px-2 py-1 rounded text-xs">{pr.batchId}</span></td>
                            <td className="p-4 font-medium">{matName}</td>
                            <td className="p-4">{pr.requestedQty}</td>
                            <td className="p-4">
                                <span className={`px-2 py-1 rounded-full text-xs ${
                                    pr.status === RequestStatus.APPROVED ? 'bg-green-100 text-green-700' : 
                                    pr.status === RequestStatus.REJECTED ? 'bg-red-100 text-red-700' :
                                    'bg-yellow-100 text-yellow-700'
                                }`}>
                                    {pr.status}
                                </span>
                                {pr.adminNotes && (
                                  <div className="mt-1 text-xs text-gray-500 flex items-start gap-1">
                                    <MessageSquare size={10} className="mt-0.5" />
                                    <span className="italic">{pr.adminNotes}</span>
                                  </div>
                                )}
                            </td>
                            <td className="p-4">
                                {user.role === Role.ADMIN && pr.status === RequestStatus.PENDING && (
                                    <button 
                                        onClick={() => openReviewModal(pr)}
                                        className="bg-gray-800 text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-gray-900 shadow-sm"
                                    >
                                        Review
                                    </button>
                                )}
                            </td>
                        </tr>
                    );
                })}
                {prs.length === 0 && (
                    <tr><td colSpan={6} className="p-8 text-center text-gray-500">No requests found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* --- PO TAB --- */}
      {activeTab === 'po' && (
        <div className="space-y-8">
            
            {/* Ready for Ordering Section */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
                <div className="flex justify-between items-center mb-4">
                    <div>
                        <h3 className="font-bold text-blue-900 flex items-center gap-2">
                            <CheckCircle size={20} /> Ready for Ordering
                        </h3>
                        <p className="text-sm text-blue-700">Approved PRs waiting for Vendor selection.</p>
                    </div>
                    {selectedPrIds.length > 0 && (
                        <button 
                            onClick={handleInitPoCreation}
                            className="bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-sm hover:bg-blue-800"
                        >
                            Generate PO from Selected ({selectedPrIds.length})
                        </button>
                    )}
                </div>
                
                <div className="bg-white rounded-lg border border-blue-100 overflow-hidden">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-blue-100/50 text-blue-800">
                            <tr>
                                <th className="p-3 w-10"></th>
                                <th className="p-3">PR ID</th>
                                <th className="p-3">Material</th>
                                <th className="p-3">Qty</th>
                                <th className="p-3">Batch</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-blue-50">
                            {getApprovedPendingPrs().map(pr => {
                                const mat = materials.find(m => m.id === pr.materialId);
                                return (
                                    <tr key={pr.id} className="hover:bg-blue-50/50">
                                        <td className="p-3">
                                            <input 
                                                type="checkbox" 
                                                checked={selectedPrIds.includes(pr.id)}
                                                onChange={() => togglePrSelection(pr.id)}
                                                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                            />
                                        </td>
                                        <td className="p-3 font-mono text-xs">{pr.id}</td>
                                        <td className="p-3 font-medium">{mat?.name}</td>
                                        <td className="p-3">{pr.requestedQty} {mat?.uom}</td>
                                        <td className="p-3 text-xs text-gray-500">{pr.batchId}</td>
                                    </tr>
                                )
                            })}
                            {getApprovedPendingPrs().length === 0 && (
                                <tr>
                                    <td colSpan={5} className="p-6 text-center text-gray-400 italic">
                                        No approved requests pending order.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* PO List Section */}
            <div>
                <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                    <FileText className="text-gray-500" /> Purchase Orders
                </h3>
                <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
                     <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 border-b">
                            <tr>
                                <th className="p-4">PO ID</th>
                                <th className="p-4">Vendor</th>
                                <th className="p-4">Total Amount</th>
                                <th className="p-4">Status</th>
                                <th className="p-4">Created By</th>
                                <th className="p-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {pos.map(po => {
                                const vendor = vendors.find(v => v.id === po.vendorId);
                                return (
                                    <tr key={po.id} className="hover:bg-gray-50">
                                        <td className="p-4 font-mono font-medium">{po.id}</td>
                                        <td className="p-4">{vendor?.name || 'Unknown'}</td>
                                        <td className="p-4 font-semibold">${po.totalAmount.toFixed(2)}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded-full text-xs border ${
                                                po.status === POStatus.PENDING_APPROVAL 
                                                    ? 'bg-orange-50 text-orange-700 border-orange-200' 
                                                    : po.status === POStatus.ISSUED 
                                                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                                                    : 'bg-green-50 text-green-700 border-green-200'
                                            }`}>
                                                {po.status.replace('_', ' ')}
                                            </span>
                                        </td>
                                        <td className="p-4 text-xs text-gray-500">{po.createdBy}</td>
                                        <td className="p-4 flex justify-end gap-2">
                                            {/* Approve Button (Admin Only, Pending Only) */}
                                            {po.status === POStatus.PENDING_APPROVAL && user.role === Role.ADMIN && (
                                                <button 
                                                    onClick={() => handleApprovePO(po)}
                                                    className="p-1.5 text-green-600 hover:bg-green-50 rounded" title="Approve"
                                                >
                                                    <Check size={16} />
                                                </button>
                                            )}

                                            {/* Edit Button (Pending Only) */}
                                            {po.status === POStatus.PENDING_APPROVAL && (
                                                <button 
                                                    onClick={() => handleEditPo(po)}
                                                    className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="Edit"
                                                >
                                                    <Edit size={16} />
                                                </button>
                                            )}

                                            {/* Delete Button */}
                                            <button 
                                                onClick={() => handleDeletePO(po)}
                                                className="p-1.5 text-red-600 hover:bg-red-50 rounded" title="Delete"
                                            >
                                                <Trash2 size={16} />
                                            </button>

                                            {po.quotationUrl && (
                                                <a 
                                                    href={po.quotationUrl} 
                                                    download={`Quotation-${po.id}`}
                                                    className="p-1.5 text-gray-600 hover:bg-gray-100 rounded" title="Download Quote"
                                                    onClick={(e) => {
                                                        if (po.quotationUrl?.startsWith('(Simulated)')) {
                                                            e.preventDefault();
                                                            alert("This is a simulated file name only, cannot download.");
                                                        }
                                                    }}
                                                >
                                                    <FileText size={16} />
                                                </a>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                            {pos.length === 0 && (
                                <tr><td colSpan={6} className="p-8 text-center text-gray-400">No Purchase Orders created yet.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
      )}

      {/* PR Creation Modal */}
      {showPrModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-xl w-full max-w-lg">
            <h3 className="text-xl font-bold mb-4">New Purchase Request</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Select Production Batch</label>
                <select 
                  className="w-full border rounded p-2"
                  value={selectedBatchId}
                  onChange={e => setSelectedBatchId(e.target.value)}
                >
                  <option value="">-- Select Batch --</option>
                  {batches.map(b => <option key={b.id} value={b.id}>{b.id}</option>)}
                </select>
                <p className="text-xs text-gray-500 mt-1">Requests must be linked to active production plans.</p>
              </div>

              {selectedBatchId && (
                <div>
                   <label className="block text-sm font-medium mb-1">Select Material from Recipe</label>
                   <select 
                      className="w-full border rounded p-2"
                      value={selectedMaterialId}
                      onChange={e => setSelectedMaterialId(e.target.value)}
                    >
                      <option value="">-- Select Material --</option>
                      {/* Filter materials that are actually in this batch recipe */}
                      {batches.find(b => b.id === selectedBatchId)?.recipe.map(r => {
                          const m = materials.find(mat => mat.id === r.materialId);
                          return <option key={r.materialId} value={r.materialId}>{m?.name}</option>
                      })}
                    </select>
                </div>
              )}

              {/* GAP ANALYSIS VISUALIZATION */}
              {gapAnalysis && (
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 space-y-2">
                    <h4 className="font-semibold text-blue-800 text-sm flex items-center gap-2">
                        <AlertCircle size={16} /> Intelligent Gap Analysis
                    </h4>
                    <div className="grid grid-cols-3 gap-2 text-center text-sm">
                        <div className="bg-white p-2 rounded">
                            <span className="block text-gray-500 text-xs">Required</span>
                            <span className="font-bold">{gapAnalysis.required}</span>
                        </div>
                        <div className="bg-white p-2 rounded">
                            <span className="block text-gray-500 text-xs">In Stock</span>
                            <span className="font-bold text-green-600">{gapAnalysis.stock}</span>
                        </div>
                        <div className="bg-white p-2 rounded ring-2 ring-primary-500">
                            <span className="block text-gray-500 text-xs">To Order</span>
                            <span className="font-bold text-primary-600">{gapAnalysis.request}</span>
                        </div>
                    </div>
                </div>
              )}

            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setShowPrModal(false)} className="text-gray-500">Cancel</button>
              <button 
                onClick={handleSubmitPR} 
                disabled={!gapAnalysis || gapAnalysis.request <= 0}
                className="bg-primary-600 disabled:bg-gray-300 text-white px-4 py-2 rounded"
              >
                Submit Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PR Review Modal (Admin) */}
      {reviewPr && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl">
             <div className="p-4 border-b flex justify-between items-center bg-gray-50 rounded-t-xl">
                <h3 className="font-bold text-lg text-gray-800">Review Request</h3>
                <button onClick={() => setReviewPr(null)} className="text-gray-400 hover:text-gray-600"><X size={20}/></button>
             </div>
             <div className="p-6 space-y-4">
                <div className="text-sm space-y-2">
                   <div className="flex justify-between border-b pb-2">
                      <span className="text-gray-500">Request ID</span>
                      <span className="font-mono font-medium">{reviewPr.id}</span>
                   </div>
                   <div className="flex justify-between border-b pb-2">
                      <span className="text-gray-500">Material</span>
                      <span className="font-medium">{materials.find(m => m.id === reviewPr.materialId)?.name}</span>
                   </div>
                   <div className="flex justify-between border-b pb-2">
                      <span className="text-gray-500">Requested Qty</span>
                      <span className="font-bold text-primary-600">{reviewPr.requestedQty}</span>
                   </div>
                </div>

                <div>
                   <label className="block text-sm font-medium mb-1 text-gray-700">Comments / Reason</label>
                   <textarea 
                     className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                     rows={3}
                     placeholder="Optional notes for approval or rejection..."
                     value={reviewNotes}
                     onChange={(e) => setReviewNotes(e.target.value)}
                   />
                </div>
             </div>
             <div className="p-4 bg-gray-50 rounded-b-xl flex gap-3">
                 <button 
                   onClick={() => handleProcessReview(RequestStatus.REJECTED)}
                   className="flex-1 bg-white border border-red-200 text-red-600 py-2.5 rounded-lg font-medium hover:bg-red-50 flex justify-center items-center gap-2"
                 >
                   <ThumbsDown size={18} /> Reject
                 </button>
                 <button 
                   onClick={() => handleProcessReview(RequestStatus.APPROVED)}
                   className="flex-1 bg-primary-600 text-white py-2.5 rounded-lg font-medium hover:bg-primary-700 shadow-sm flex justify-center items-center gap-2"
                 >
                   <ThumbsUp size={18} /> Approve
                 </button>
             </div>
          </div>
        </div>
      )}

      {/* PO Creation/Edit Modal */}
      {showPoModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                  <div className="p-6 border-b flex justify-between items-center">
                      <h3 className="text-xl font-bold">{poForm.id ? 'Edit' : 'Create'} Purchase Order</h3>
                      <button onClick={() => setShowPoModal(false)}><X className="text-gray-400" /></button>
                  </div>

                  <div className="p-6 space-y-6">
                      {/* Vendor Selection */}
                      <div>
                          <label className="block text-sm font-medium mb-1">Supplier / Vendor</label>
                          <select 
                            className="w-full border rounded-lg p-2.5 bg-gray-50"
                            value={poForm.vendorId}
                            onChange={(e) => setPoForm({...poForm, vendorId: e.target.value})}
                          >
                              <option value="">-- Select Vendor --</option>
                              {vendors.map(v => (
                                  <option key={v.id} value={v.id}>{v.name} (Terms: {v.paymentTerms})</option>
                              ))}
                          </select>
                          {vendors.length === 0 && <p className="text-xs text-red-500 mt-1">No vendors in Master Data.</p>}
                      </div>

                      {/* Items Table */}
                      <div>
                          <label className="block text-sm font-medium mb-2">Order Items (Input Negotiated Price)</label>
                          <div className="border rounded-lg overflow-hidden">
                              <table className="w-full text-sm text-left">
                                  <thead className="bg-gray-50 text-gray-600">
                                      <tr>
                                          <th className="p-3">Material</th>
                                          <th className="p-3 w-24 text-right">Qty</th>
                                          <th className="p-3 w-32 text-right">Unit Price ($)</th>
                                          <th className="p-3 w-24 text-right">Total</th>
                                      </tr>
                                  </thead>
                                  <tbody className="divide-y">
                                      {poForm.items.map((item, idx) => {
                                          const mat = materials.find(m => m.id === item.materialId);
                                          return (
                                              <tr key={idx}>
                                                  <td className="p-3 font-medium">{mat?.name}</td>
                                                  <td className="p-3">
                                                      <input 
                                                        type="number" 
                                                        className="w-full text-right border rounded p-1"
                                                        value={item.quantity}
                                                        onChange={(e) => updatePoItem(idx, 'quantity', Number(e.target.value))}
                                                      />
                                                  </td>
                                                  <td className="p-3">
                                                      <input 
                                                        type="number" 
                                                        className="w-full text-right border rounded p-1"
                                                        value={item.unitPrice}
                                                        onChange={(e) => updatePoItem(idx, 'unitPrice', Number(e.target.value))}
                                                      />
                                                  </td>
                                                  <td className="p-3 text-right font-semibold">
                                                      ${item.total.toFixed(2)}
                                                  </td>
                                              </tr>
                                          )
                                      })}
                                  </tbody>
                                  <tfoot className="bg-gray-50 font-bold">
                                      <tr>
                                          <td colSpan={3} className="p-3 text-right">Grand Total:</td>
                                          <td className="p-3 text-right text-primary-700">${calculateTotal().toFixed(2)}</td>
                                      </tr>
                                  </tfoot>
                              </table>
                          </div>
                      </div>

                      {/* File Upload */}
                      <div>
                          <label className="block text-sm font-medium mb-1">Upload Supplier Quotation (Required)</label>
                          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:bg-gray-50 transition-colors relative">
                              <input 
                                type="file" 
                                accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                onChange={handleFileUpload}
                              />
                              <div className="flex flex-col items-center gap-2 text-gray-500">
                                  <Upload size={24} />
                                  <span className="text-sm">Click to upload PDF, Image or Word doc</span>
                                  {poForm.quotationFile && (
                                      <div className="flex items-center gap-2 text-green-600 bg-green-50 px-3 py-1 rounded-full mt-2">
                                          <FileText size={14} /> 
                                          <span className="text-xs font-medium truncate max-w-[200px]">
                                              {poForm.quotationFile.substring(0, 30)}...
                                          </span>
                                      </div>
                                  )}
                              </div>
                          </div>
                      </div>
                  </div>

                  <div className="p-6 border-t bg-gray-50 flex justify-end gap-3 rounded-b-xl">
                      <button onClick={() => setShowPoModal(false)} className="text-gray-500 font-medium hover:text-gray-700">Cancel</button>
                      <button 
                        onClick={handleSavePO}
                        className="bg-primary-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-primary-700 shadow-sm"
                      >
                          {poForm.id ? 'Update Order' : 'Submit for Approval'}
                      </button>
                  </div>
              </div>
          </div>
      )}

    </div>
  );
};