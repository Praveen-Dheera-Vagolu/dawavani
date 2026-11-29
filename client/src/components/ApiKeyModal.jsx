import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearStoredApiKey,
  createApiKey,
  fetchApiKeys,
  getStoredApiKey,
  revokeApiKey,
  setStoredApiKey,
} from '../utils/api.js';
import { formatISTTime } from '../utils/i18n.js';

export default function ApiKeyModal({ open, onClose, onKeyChanged }) {
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [activeKey, setActiveKey] = useState(() => getStoredApiKey());
  const [copied, setCopied] = useState(false);
  const [customKeyInput, setCustomKeyInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  async function loadKeys() {
    setLoading(true);
    try {
      const list = await fetchApiKeys();
      setKeys(list);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load API keys.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) {
      setActiveKey(getStoredApiKey());
      setErrorMsg('');
      loadKeys();
    }
  }, [open]);

  if (!open) return null;

  async function handleGenerateKey(e) {
    e?.preventDefault();
    setCreating(true);
    setErrorMsg('');
    try {
      const res = await createApiKey(newLabel.trim() || 'DawaVani Custom Key');
      if (res?.apiKey) {
        setStoredApiKey(res.apiKey);
        setActiveKey(res.apiKey);
        setNewLabel('');
        onKeyChanged?.(res.apiKey);
        await loadKeys();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not generate key.');
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id, prefix) {
    setErrorMsg('');
    try {
      await revokeApiKey(id);
      if (activeKey && prefix && activeKey.startsWith(prefix.replace('...', ''))) {
        clearStoredApiKey();
        setActiveKey('');
        onKeyChanged?.('');
      }
      await loadKeys();
    } catch (err) {
      setErrorMsg(err.message || 'Could not revoke key.');
    }
  }

  async function handleCopy() {
    if (!activeKey) return;
    try {
      await navigator.clipboard.writeText(activeKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  function handleSaveCustomKey(e) {
    e.preventDefault();
    const trimmed = customKeyInput.trim();
    if (!trimmed.startsWith('dwv_') || trimmed.length < 20) {
      setErrorMsg('Key must start with dwv_ and be at least 20 characters.');
      return;
    }
    setErrorMsg('');
    setStoredApiKey(trimmed);
    setActiveKey(trimmed);
    setCustomKeyInput('');
    onKeyChanged?.(trimmed);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex justify-center items-end"
      role="dialog"
      aria-modal="true"
      aria-label="DawaVani API Key Manager"
    >
      <div className="w-full max-w-[430px] max-h-[90vh] bg-white rounded-t-3xl shadow-2xl border-x border-t border-sky-200 flex flex-col overflow-hidden">
        <div className="bg-white border-b border-sky-100 px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 text-sky-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 leading-snug">
                DawaVani API Key Manager
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Own Local Auth Key (Zero External Keys Needed)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-slate-700 cursor-pointer"
            aria-label="Close API Key Manager"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Active Key Box */}
          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-800 uppercase tracking-wide">
                Active Browser Key
              </span>
              <span className="text-xs font-semibold bg-white border border-sky-200 text-sky-700 px-2.5 py-0.5 rounded-full">
                {activeKey ? 'Connected' : 'Not Set'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-xl bg-white border border-sky-200 px-3 py-2.5 text-xs font-bold text-slate-900 truncate">
                {activeKey || 'No active key stored'}
              </code>
              <button
                type="button"
                disabled={!activeKey}
                onClick={handleCopy}
                className="min-h-10 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {activeKey && (
              <p className="text-xs font-medium text-slate-600">
                Sent automatically via <code className="font-bold">X-API-Key</code> on scan, verify-strip, voice, and dose endpoints.
              </p>
            )}
          </div>

          {/* Generate New Key */}
          <form onSubmit={handleGenerateKey} className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide">
              Generate New Key
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Key label (e.g. Clinic Tablet)"
                className="flex-1 min-h-12 rounded-xl border border-sky-200 bg-white px-3.5 text-sm font-medium text-slate-900 focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={creating}
                className="min-h-12 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {creating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>Create</span>
              </button>
            </div>
          </form>

          {/* Use Existing Key */}
          <form onSubmit={handleSaveCustomKey} className="space-y-2">
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide">
              Or Paste Existing DawaVani Key
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customKeyInput}
                onChange={(e) => setCustomKeyInput(e.target.value)}
                placeholder="dwv_..."
                className="flex-1 min-h-12 rounded-xl border border-sky-200 bg-white px-3.5 text-sm font-medium text-slate-900 focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                className="min-h-12 px-4 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-sm font-bold cursor-pointer"
              >
                Use
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900">
              {errorMsg}
            </div>
          )}

          {/* Active Keys in SQLite */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-600 uppercase tracking-wide">
              Active Server Keys ({keys.length})
            </div>

            {loading ? (
              <div className="py-4 text-center text-xs font-semibold text-slate-500">
                Loading keys...
              </div>
            ) : keys.length === 0 ? (
              <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3.5 text-xs font-semibold text-slate-600">
                No active keys in database yet.
              </div>
            ) : (
              <div className="space-y-2">
                {keys.map((k) => (
                  <div
                    key={k.id}
                    className="rounded-2xl border border-sky-100 bg-white p-3.5 flex items-center justify-between gap-2 shadow-sm"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {k.label}
                      </div>
                      <div className="text-xs font-medium text-slate-500">
                        {k.key_prefix} • {formatISTTime(k.created_at)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevoke(k.id, k.key_prefix)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 cursor-pointer shrink-0"
                      aria-label={`Revoke ${k.label}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
