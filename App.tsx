import React, { useState, useEffect } from 'react';
import { Layout } from './components/Layout';
import { MasterData } from './components/MasterData';
import { Production } from './components/Production';
import { Inventory } from './components/Inventory';
import { Procurement } from './components/Procurement';
import { PeopleManagement } from './components/PeopleManagement';
import { ActivityLog } from './components/ActivityLog';
import { DataManagement } from './components/DataManagement';
import { StorageService } from './services/storageService';
import { User, Role } from './types';
import { Sprout } from 'lucide-react';

// Login Component (Inline for simplicity within file limit)
const LoginScreen = ({ onLogin }: { onLogin: (email: string) => void }) => {
  const [email, setEmail] = useState('admin@farm.com');

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-soil-900 p-8 text-center">
           <h1 className="text-3xl font-bold text-white mb-2">MyceliumNexus</h1>
           <p className="text-primary-100">Integrated Farming System</p>
        </div>
        <div className="p-8 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
            />
          </div>
          <button 
            onClick={() => onLogin(email)}
            className="w-full bg-primary-600 text-white py-3 rounded-lg font-semibold hover:bg-primary-700 transition-colors"
          >
            Sign In
          </button>
          <div className="text-center text-xs text-gray-400 mt-4">
            <p>Demo Accounts:</p>
            <p className="cursor-pointer hover:text-primary-600" onClick={() => setEmail('admin@farm.com')}>admin@farm.com (Admin)</p>
            <p className="cursor-pointer hover:text-primary-600" onClick={() => setEmail('worker@farm.com')}>worker@farm.com (Worker)</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [lang, setLang] = useState<'en' | 'ms'>('en');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check session
    const storedUser = localStorage.getItem('mn_session');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  const handleLogin = async (email: string) => {
    const u = await StorageService.login(email);
    if (u) {
      setUser(u);
      localStorage.setItem('mn_session', JSON.stringify(u));
    } else {
      alert("User not found or account inactive.");
    }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('mn_session');
    setActiveTab('dashboard');
  };

  if (loading) {
    return (
      <div className="h-screen w-full bg-soil-900 flex flex-col items-center justify-center text-white">
        <Sprout size={48} className="animate-bounce text-primary-500 mb-4" />
        <h2 className="text-xl font-bold">MyceliumNexus</h2>
        <p className="text-gray-400 text-sm mt-2">Initializing Environment...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="bg-gradient-to-br from-primary-600 to-primary-800 rounded-xl p-6 text-white shadow-lg col-span-1 md:col-span-3">
              <h2 className="text-3xl font-bold mb-2">Welcome back, {user.name}</h2>
              <p className="opacity-90">Entity: {user.entityId === 'ent_001' ? 'Green Spore Co-op' : user.entityId}</p>
              <div className="mt-6 flex gap-4">
                <button 
                   onClick={() => setActiveTab('production')}
                   className="bg-white text-primary-900 px-4 py-2 rounded-lg font-semibold text-sm hover:bg-gray-100"
                >
                  View Active Batches
                </button>
                {user.role === Role.ADMIN && (
                   <button 
                      onClick={() => setActiveTab('procurement')}
                      className="bg-primary-900 bg-opacity-30 text-white border border-white/20 px-4 py-2 rounded-lg font-semibold text-sm hover:bg-opacity-50"
                   >
                     Approve Requests
                   </button>
                )}
              </div>
            </div>
            {/* Recent Activity Widget */}
             <div className="bg-white p-6 rounded-xl shadow-sm border col-span-1 md:col-span-2">
                <h3 className="font-bold text-gray-800 mb-4">Quick Stats</h3>
                <div className="grid grid-cols-3 gap-4 text-center">
                    <div className="p-4 bg-gray-50 rounded-lg">
                        <span className="block text-2xl font-bold text-primary-600">
                             {StorageService.getAll(StorageService.getKeys().BATCHES, user.entityId).length}
                        </span>
                        <span className="text-xs text-gray-500">Active Batches</span>
                    </div>
                     <div className="p-4 bg-gray-50 rounded-lg">
                        <span className="block text-2xl font-bold text-blue-600">
                             {StorageService.getAll(StorageService.getKeys().PRS, user.entityId).length}
                        </span>
                        <span className="text-xs text-gray-500">Open PRs</span>
                    </div>
                     <div className="p-4 bg-gray-50 rounded-lg">
                        <span className="block text-2xl font-bold text-gray-800">
                             {StorageService.getAll(StorageService.getKeys().INVENTORY, user.entityId).length}
                        </span>
                        <span className="text-xs text-gray-500">Inventory Items</span>
                    </div>
                </div>
            </div>
          </div>
        );
      case 'master':
        return <MasterData user={user} refreshTrigger={0} />;
      case 'production':
        return <Production user={user} />;
      case 'inventory':
        return <Inventory user={user} />;
      case 'procurement':
        return <Procurement user={user} />;
      case 'people':
        return user.role === Role.ADMIN ? <PeopleManagement user={user} /> : <div>Access Denied</div>;
      case 'activity':
        return user.role === Role.ADMIN ? <ActivityLog user={user} /> : <div>Access Denied</div>;
      case 'connection': // Changed from 'data'
        return user.role === Role.ADMIN ? <DataManagement user={user} /> : <div>Access Denied</div>;
      default:
        return <div>Module Under Construction</div>;
    }
  };

  return (
    <Layout 
      user={user} 
      onLogout={handleLogout} 
      currentLang={lang} 
      setLang={setLang}
      activeTab={activeTab}
      setActiveTab={setActiveTab}
    >
      {renderContent()}
    </Layout>
  );
}