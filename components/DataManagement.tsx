import React, { useState, useEffect } from 'react';
import { Database, Link, UploadCloud, DownloadCloud, AlertCircle, CheckCircle, Save, FileSpreadsheet } from 'lucide-react';
import { User } from '../types';
import { StorageService } from '../services/storageService';

interface Props {
  user: User;
}

export const DataManagement: React.FC<Props> = ({ user }) => {
  const [url, setUrl] = useState('');
  const [sheetId, setSheetId] = useState('');
  const [status, setStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const settings = StorageService.getConnectionSettings();
    setUrl(settings.url);
    setSheetId(settings.sheetId);
  }, []);

  const handleSave = () => {
    StorageService.setConnectionSettings(url, sheetId);
    alert("Connection Settings Saved!");
  };

  const handlePush = async () => {
    setStatus('syncing');
    setMsg('Pushing local data to Google Sheets...');
    try {
      await StorageService.syncToGoogle();
      setStatus('success');
      setMsg('Data successfully sent to Google Sheets.');
    } catch (e: any) {
      setStatus('error');
      setMsg(e.message);
    }
  };

  const handlePull = async () => {
    setStatus('syncing');
    setMsg('Fetching data from Google Sheets...');
    try {
      const success = await StorageService.syncFromGoogle();
      if (success) {
        setStatus('success');
        setMsg('Data successfully updated from Google Sheets. Reloading...');
        setTimeout(() => window.location.reload(), 1500);
      } else {
        throw new Error("Empty response");
      }
    } catch (e: any) {
      setStatus('error');
      setMsg(e.message);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <Database className="text-primary-600" /> Database Connection
        </h2>
        <p className="text-gray-500 mt-1">
          Link your system to a specific Google Sheet by its ID and the App Script URL.
        </p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
            <Link size={20} /> Configuration
        </h3>
        <div className="space-y-4">
            <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">1. Google Apps Script Web App URL</label>
                <input 
                    type="text" 
                    className="w-full border rounded-lg p-2 text-sm font-mono text-gray-600 bg-gray-50"
                    placeholder="https://script.google.com/macros/s/..."
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                />
            </div>
            
             <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">2. Google Spreadsheet ID</label>
                <div className="relative">
                    <FileSpreadsheet className="absolute left-3 top-2.5 text-gray-400" size={16} />
                    <input 
                        type="text" 
                        className="w-full pl-9 border rounded-lg p-2 text-sm font-mono text-gray-600 bg-gray-50"
                        placeholder="e.g. 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE..."
                        value={sheetId}
                        onChange={(e) => setSheetId(e.target.value)}
                    />
                </div>
                <p className="text-xs text-gray-400 mt-1">Found in your Google Sheet URL: docs.google.com/spreadsheets/d/<b>[ID]</b>/edit</p>
            </div>

            <div className="pt-2">
                 <button 
                    onClick={handleSave}
                    className="bg-gray-800 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-900 flex items-center gap-2"
                >
                    <Save size={16} /> Save Settings
                </button>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-6">
              <h4 className="font-bold text-blue-900 mb-2 flex items-center gap-2">
                  <UploadCloud size={20} /> Push to Cloud
              </h4>
              <p className="text-sm text-blue-700 mb-4">
                  Overwrite the target Google Sheet with the current data in this application.
              </p>
              <button 
                onClick={handlePush}
                disabled={!url || !sheetId || status === 'syncing'}
                className="w-full bg-blue-600 text-white py-2 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                  {status === 'syncing' ? 'Uploading...' : 'Upload Local Data'}
              </button>
          </div>

          <div className="bg-green-50 border border-green-100 rounded-xl p-6">
              <h4 className="font-bold text-green-900 mb-2 flex items-center gap-2">
                  <DownloadCloud size={20} /> Pull from Cloud
              </h4>
              <p className="text-sm text-green-700 mb-4">
                  Replace local application data with the data stored in the target Google Sheet.
              </p>
              <button 
                onClick={handlePull}
                disabled={!url || !sheetId || status === 'syncing'}
                className="w-full bg-green-600 text-white py-2 rounded-lg font-semibold hover:bg-green-700 disabled:opacity-50"
              >
                  {status === 'syncing' ? 'Downloading...' : 'Download & Sync'}
              </button>
          </div>
      </div>

      {status === 'success' && (
          <div className="bg-green-100 text-green-800 p-4 rounded-lg flex items-center gap-3">
              <CheckCircle size={20} /> {msg}
          </div>
      )}
      {status === 'error' && (
          <div className="bg-red-100 text-red-800 p-4 rounded-lg flex items-center gap-3">
              <AlertCircle size={20} /> {msg}
          </div>
      )}

    </div>
  );
};