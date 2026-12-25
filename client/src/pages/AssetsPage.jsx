import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import {
  createAssetRequest,
  getAssetAnalyticsRequest,
  listAssetsRequest,
} from '../services/assetService';
import { formatDateTime } from '../utils/formatters';

const ASSET_CATEGORIES = [
  'Laptop',
  'Desktop',
  'Server',
  'Network',
  'Software License',
  'Peripheral',
  'Other',
];
const ASSET_STATUSES = ['In Stock', 'Assigned', 'In Maintenance', 'Retired'];

function AssetsPage() {
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [assets, setAssets] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalRecords: 0 });
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    assetType: '',
    category: '',
    status: '',
    warrantyExpiring: '',
    page: 1,
  });

  const [form, setForm] = useState({
    assetTag: '',
    name: '',
    assetType: 'Hardware',
    category: 'Laptop',
    serialNumber: '',
    licenseKey: '',
    manufacturer: '',
    modelName: '',
    vendor: '',
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput, page: 1 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchAssets = useCallback(async (signal) => {
    setLoading(true);
    try {
      const res = await listAssetsRequest({ ...filters, limit: 10 }, { signal });
      if (signal?.aborted) return;
      setAssets(res.data?.assets || []);
      setPagination(res.data?.pagination || { currentPage: 1, totalPages: 1, totalRecords: 0 });
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
      showError(getErrorMessage(err, 'Failed to load assets.'));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [filters, showError]);

  useEffect(() => {
    const controller = new AbortController();
    fetchAssets(controller.signal);
    return () => controller.abort();
  }, [fetchAssets]);

  useEffect(() => {
    if (user?.role === 'ADMIN' || user?.role === 'ENGINEER') {
      getAssetAnalyticsRequest()
        .then((res) => setAnalytics(res.data))
        .catch(() => {});
    }
  }, [user?.role]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await createAssetRequest({
        ...form,
        serialNumber: form.assetType === 'Hardware' ? form.serialNumber : undefined,
        licenseKey: form.assetType === 'Software' ? form.licenseKey : undefined,
      });
      showSuccess(`Asset ${form.assetTag.toUpperCase()} registered.`);
      setShowCreate(false);
      setForm({
        assetTag: '',
        name: '',
        assetType: 'Hardware',
        category: 'Laptop',
        serialNumber: '',
        licenseKey: '',
        manufacturer: '',
        modelName: '',
        vendor: '',
      });
      const controller = new AbortController();
      await fetchAssets(controller.signal);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to register asset.'));
    } finally {
      setBusy(false);
    }
  };

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {user?.role === 'EMPLOYEE' ? 'My Assigned Assets' : 'IT Asset Inventory (CMDB)'}
          </h1>
          <p className="muted">{pagination.totalRecords} asset(s)</p>
        </div>
        {user?.role === 'ADMIN' && (
          <button type="button" className="btn btn-primary" onClick={() => setShowCreate((p) => !p)}>
            {showCreate ? 'Close Form' : '+ Register Asset'}
          </button>
        )}
      </div>

      {analytics?.summary && (
        <div className="card-grid">
          <div className="card">
            <div className="card-label">Total Assets</div>
            <div className="card-value">{analytics.summary.totalAssets}</div>
          </div>
          <div className="card">
            <div className="card-label">Assigned</div>
            <div className="card-value">{analytics.summary.assigned}</div>
          </div>
          <div className="card">
            <div className="card-label">In Stock</div>
            <div className="card-value">{analytics.summary.inStock}</div>
          </div>
          <div className="card">
            <div className="card-label">In Maintenance</div>
            <div className="card-value">{analytics.summary.inMaintenance}</div>
          </div>
          <div className="card">
            <div className="card-label">Warranty Expiring (30d)</div>
            <div className="card-value">{analytics.summary.warrantyExpiringSoon}</div>
          </div>
        </div>
      )}

      {showCreate && user?.role === 'ADMIN' && (
        <div className="card">
          <h3 className="card-heading">Register New Asset</h3>
          <form onSubmit={handleCreate} className="form-stack">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="assetTag">Asset Tag</label>
                <input
                  id="assetTag"
                  value={form.assetTag}
                  onChange={(e) => setForm((p) => ({ ...p, assetTag: e.target.value }))}
                  placeholder="e.g., AST-LAP-001"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="assetName">Asset Name</label>
                <input
                  id="assetName"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., MacBook Pro 14 M3"
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="assetType">Type</label>
                <select
                  id="assetType"
                  value={form.assetType}
                  onChange={(e) => setForm((p) => ({ ...p, assetType: e.target.value }))}
                >
                  <option value="Hardware">Hardware</option>
                  <option value="Software">Software</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="assetCategory">Category</label>
                <select
                  id="assetCategory"
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                >
                  {ASSET_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              {form.assetType === 'Hardware' ? (
                <div className="form-group">
                  <label htmlFor="serialNumber">Serial Number (Required)</label>
                  <input
                    id="serialNumber"
                    value={form.serialNumber}
                    onChange={(e) => setForm((p) => ({ ...p, serialNumber: e.target.value }))}
                    placeholder="Hardware serial #"
                    required
                  />
                </div>
              ) : (
                <div className="form-group">
                  <label htmlFor="licenseKey">License Key / Software ID (Required)</label>
                  <input
                    id="licenseKey"
                    value={form.licenseKey}
                    onChange={(e) => setForm((p) => ({ ...p, licenseKey: e.target.value }))}
                    placeholder="e.g., M365-ENT-2026-001"
                    required
                  />
                </div>
              )}
              <div className="form-group">
                <label htmlFor="vendor">Vendor</label>
                <input
                  id="vendor"
                  value={form.vendor}
                  onChange={(e) => setForm((p) => ({ ...p, vendor: e.target.value }))}
                  placeholder="Optional vendor"
                />
              </div>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Registering...' : 'Register Asset'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card filter-bar">
        <input
          type="search"
          placeholder="Search tag, name, serial, or license..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select value={filters.assetType} onChange={(e) => updateFilter('assetType', e.target.value)}>
          <option value="">All Types</option>
          <option value="Hardware">Hardware</option>
          <option value="Software">Software</option>
        </select>
        <select value={filters.category} onChange={(e) => updateFilter('category', e.target.value)}>
          <option value="">All Categories</option>
          {ASSET_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
          <option value="">All Statuses</option>
          {ASSET_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={filters.warrantyExpiring}
          onChange={(e) => updateFilter('warrantyExpiring', e.target.value)}
        >
          <option value="">All Warranties</option>
          <option value="true">Expiring in 30d</option>
        </select>
      </div>

      <div className="card table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Asset Tag</th>
              <th>Name</th>
              <th>Type / Category</th>
              <th>Identifier</th>
              <th>Status</th>
              <th>Owner</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="muted">Loading assets...</td>
              </tr>
            ) : assets.length === 0 ? (
              <tr>
                <td colSpan={7} className="muted">No assets found.</td>
              </tr>
            ) : (
              assets.map((a) => (
                <tr key={a._id}>
                  <td>
                    <Link to={`/assets/${a._id}`}>
                      <strong>{a.assetTag}</strong>
                    </Link>
                  </td>
                  <td>
                    <Link to={`/assets/${a._id}`} className="row-link">
                      {a.name}
                    </Link>
                  </td>
                  <td>{a.assetType} · {a.category}</td>
                  <td><code>{a.serialNumber || a.licenseKey || '—'}</code></td>
                  <td><span className="badge badge-status-open">{a.status}</span></td>
                  <td>{a.assignedTo?.name || <span className="muted">In Stock</span>}</td>
                  <td className="muted">{formatDateTime(a.updatedAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination.totalPages > 1 && (
        <div className="pagination">
          <button
            type="button"
            className="btn btn-outline"
            disabled={pagination.currentPage <= 1}
            onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
          >
            Previous
          </button>
          <span className="muted">
            Page {pagination.currentPage} of {pagination.totalPages}
          </span>
          <button
            type="button"
            className="btn btn-outline"
            disabled={pagination.currentPage >= pagination.totalPages}
            onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export default AssetsPage;
