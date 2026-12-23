import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { PageContainer } from '../components/common/PageContainer';
import { Toast } from '../components/common/Toast';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../hooks/useAuth';
import {
  createFamilyRequest,
  fetchFamilies,
  fetchFamilyById,
  updateFamilyRequest,
  updateFamilyStatusRequest,
} from '../services/familyService';
import {
  createFlatRequest,
  fetchFlatById,
  fetchFlats,
  updateFlatRequest,
} from '../services/flatService';
import { formatShortDate } from '../utils/financialYear';
import { formatCurrency } from '../utils/formatters';
import { ROLES } from '../utils/roles';

const FLAT_TYPES = ['1BHK', '2BHK', '3BHK', '4BHK', 'SHOP'];
const OCCUPANCY_STATUSES = ['VACANT', 'OCCUPIED_OWNER', 'OCCUPIED_TENANT'];
const RESIDENT_TYPES = ['OWNER', 'TENANT'];

const OCCUPANCY_BADGE = {
  OCCUPIED_OWNER: 'bg-emerald-50 text-emerald-700',
  OCCUPIED_TENANT: 'bg-sky-50 text-sky-700',
  VACANT: 'bg-slate-100 text-slate-600',
};

const EMPTY_FLAT_FORM = {
  wing: '',
  flatNumber: '',
  floorNumber: '',
  flatType: '2BHK',
  areaSqft: '',
  monthlyMaintenanceBase: '',
  occupancyStatus: 'VACANT',
};

const EMPTY_FAMILY_FORM = {
  flatId: '',
  headName: '',
  phone: '',
  email: '',
  memberCount: '1',
  residentType: 'OWNER',
  moveInDate: new Date().toISOString().slice(0, 10),
};

export function FlatsFamiliesPage() {
  const { role } = useAuth();
  const isAdmin = role === ROLES.ADMIN;

  const [activeTab, setActiveTab] = useState('flats');
  const [notice, setNotice] = useState(null);

  // Flats state
  const [flats, setFlats] = useState([]);
  const [flatPagination, setFlatPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [flatPage, setFlatPage] = useState(1);
  const [flatSearch, setFlatSearch] = useState('');
  const [occupancyFilter, setOccupancyFilter] = useState('');
  const [flatTypeFilter, setFlatTypeFilter] = useState('');
  const [flatsLoading, setFlatsLoading] = useState(true);
  const [flatsError, setFlatsError] = useState('');

  // All flats for family assignment dropdown
  const [allFlats, setAllFlats] = useState([]);

  // Flat modals
  const [flatModalOpen, setFlatModalOpen] = useState(false);
  const [editingFlat, setEditingFlat] = useState(null);
  const [flatForm, setFlatForm] = useState(EMPTY_FLAT_FORM);
  const [flatFormError, setFlatFormError] = useState('');
  const [flatSaving, setFlatSaving] = useState(false);
  const [viewFlat, setViewFlat] = useState(null);

  // Families state
  const [families, setFamilies] = useState([]);
  const [familyPagination, setFamilyPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [familyPage, setFamilyPage] = useState(1);
  const [familySearch, setFamilySearch] = useState('');
  const [residentTypeFilter, setResidentTypeFilter] = useState('');
  const [familyStatusFilter, setFamilyStatusFilter] = useState('');
  const [familiesLoading, setFamiliesLoading] = useState(true);
  const [familiesError, setFamiliesError] = useState('');

  // Family modals
  const [familyModalOpen, setFamilyModalOpen] = useState(false);
  const [editingFamily, setEditingFamily] = useState(null);
  const [familyForm, setFamilyForm] = useState(EMPTY_FAMILY_FORM);
  const [familyFormError, setFamilyFormError] = useState('');
  const [familySaving, setFamilySaving] = useState(false);
  const [viewFamily, setViewFamily] = useState(null);
  const [familyStatusTarget, setFamilyStatusTarget] = useState(null);
  const [familyStatusSaving, setFamilyStatusSaving] = useState(false);

  const loadFlats = useCallback(async () => {
    setFlatsLoading(true);
    setFlatsError('');
    try {
      const params = { page: flatPage, limit: 10 };
      if (occupancyFilter) params.occupancyStatus = occupancyFilter;
      if (flatTypeFilter) params.flatType = flatTypeFilter;
      const res = await fetchFlats(params);
      setFlats(res?.data?.flats || []);
      setFlatPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setFlatsError(err?.message || 'Unable to load flats.');
    } finally {
      setFlatsLoading(false);
    }
  }, [flatPage, occupancyFilter, flatTypeFilter]);

  const loadAllFlatsForSelect = useCallback(async () => {
    try {
      const res = await fetchFlats({ page: 1, limit: 100 });
      setAllFlats(res?.data?.flats || []);
    } catch {
      setAllFlats([]);
    }
  }, []);

  const loadFamilies = useCallback(async () => {
    setFamiliesLoading(true);
    setFamiliesError('');
    try {
      const params = { page: familyPage, limit: 10 };
      if (residentTypeFilter) params.residentType = residentTypeFilter;
      if (familyStatusFilter !== '') params.isActive = familyStatusFilter;
      const res = await fetchFamilies(params);
      setFamilies(res?.data?.families || []);
      setFamilyPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setFamiliesError(err?.message || 'Unable to load families.');
    } finally {
      setFamiliesLoading(false);
    }
  }, [familyPage, residentTypeFilter, familyStatusFilter]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadFlats();
    });
    return () => {
      active = false;
    };
  }, [loadFlats]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadFamilies();
    });
    return () => {
      active = false;
    };
  }, [loadFamilies]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAllFlatsForSelect();
    });
    return () => {
      active = false;
    };
  }, [loadAllFlatsForSelect]);

  const filteredFlats = useMemo(() => {
    const q = flatSearch.trim().toLowerCase();
    if (!q) return flats;
    return flats.filter(
      (f) =>
        `${f.wing}-${f.flatNumber}`.toLowerCase().includes(q) ||
        f.wing?.toLowerCase().includes(q) ||
        f.flatNumber?.toLowerCase().includes(q)
    );
  }, [flats, flatSearch]);

  const filteredFamilies = useMemo(() => {
    const q = familySearch.trim().toLowerCase();
    if (!q) return families;
    return families.filter(
      (fam) =>
        fam.headName?.toLowerCase().includes(q) ||
        fam.phone?.toLowerCase().includes(q) ||
        `${fam.wing}-${fam.flatNumber}`.toLowerCase().includes(q)
    );
  }, [families, familySearch]);

  // Flat handlers
  function openCreateFlat() {
    setEditingFlat(null);
    setFlatForm(EMPTY_FLAT_FORM);
    setFlatFormError('');
    setFlatModalOpen(true);
  }

  function openEditFlat(flat) {
    setEditingFlat(flat);
    setFlatForm({
      wing: flat.wing,
      flatNumber: flat.flatNumber,
      floorNumber: String(flat.floorNumber),
      flatType: flat.flatType,
      areaSqft: String(flat.areaSqft),
      monthlyMaintenanceBase: String(flat.monthlyMaintenanceBase),
      occupancyStatus: flat.occupancyStatus,
    });
    setFlatFormError('');
    setFlatModalOpen(true);
  }

  async function handleFlatSubmit(e) {
    e.preventDefault();
    setFlatFormError('');

    if (!flatForm.wing.trim() || !flatForm.flatNumber.trim()) {
      setFlatFormError('Wing and flat number are required.');
      return;
    }
    if (flatForm.floorNumber === '' || !Number.isInteger(Number(flatForm.floorNumber))) {
      setFlatFormError('Floor number must be a valid integer.');
      return;
    }
    if (!flatForm.areaSqft || Number(flatForm.areaSqft) <= 0) {
      setFlatFormError('Area (sqft) must be greater than 0.');
      return;
    }
    if (flatForm.monthlyMaintenanceBase === '' || Number(flatForm.monthlyMaintenanceBase) < 0) {
      setFlatFormError('Monthly maintenance base must be 0 or greater.');
      return;
    }

    const payload = {
      wing: flatForm.wing.trim().toUpperCase(),
      flatNumber: flatForm.flatNumber.trim().toUpperCase(),
      floorNumber: Number(flatForm.floorNumber),
      flatType: flatForm.flatType,
      areaSqft: Number(flatForm.areaSqft),
      monthlyMaintenanceBase: Number(flatForm.monthlyMaintenanceBase),
      occupancyStatus: flatForm.occupancyStatus,
    };

    setFlatSaving(true);
    try {
      if (editingFlat) {
        await updateFlatRequest(editingFlat.id, payload);
        setNotice({ type: 'success', message: 'Flat updated successfully.' });
      } else {
        await createFlatRequest(payload);
        setNotice({ type: 'success', message: 'Flat created successfully.' });
      }
      setFlatModalOpen(false);
      loadFlats();
      loadAllFlatsForSelect();
    } catch (err) {
      setFlatFormError(err?.message || 'Failed to save flat.');
    } finally {
      setFlatSaving(false);
    }
  }

  async function handleViewFlat(id) {
    try {
      const res = await fetchFlatById(id);
      setViewFlat(res?.data?.flat || null);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load flat details.' });
    }
  }

  // Family handlers
  function openCreateFamily() {
    setEditingFamily(null);
    setFamilyForm(EMPTY_FAMILY_FORM);
    setFamilyFormError('');
    setFamilyModalOpen(true);
  }

  function openEditFamily(family) {
    setEditingFamily(family);
    setFamilyForm({
      flatId: String(family.flatId),
      headName: family.headName || '',
      phone: family.phone || '',
      email: family.email || '',
      memberCount: String(family.memberCount || 1),
      residentType: family.residentType || 'OWNER',
      moveInDate: family.moveInDate ? String(family.moveInDate).slice(0, 10) : '',
    });
    setFamilyFormError('');
    setFamilyModalOpen(true);
  }

  async function handleFamilySubmit(e) {
    e.preventDefault();
    setFamilyFormError('');

    if (!familyForm.flatId) {
      setFamilyFormError('Please select a flat to assign.');
      return;
    }
    if (!familyForm.headName.trim() || !familyForm.phone.trim()) {
      setFamilyFormError('Family head name and phone are required.');
      return;
    }
    if (!familyForm.moveInDate) {
      setFamilyFormError('Move-in date is required.');
      return;
    }
    if (Number(familyForm.memberCount) < 1) {
      setFamilyFormError('Member count must be at least 1.');
      return;
    }

    const payload = {
      flatId: Number(familyForm.flatId),
      headName: familyForm.headName.trim(),
      phone: familyForm.phone.trim(),
      email: familyForm.email.trim() || null,
      memberCount: Number(familyForm.memberCount),
      residentType: familyForm.residentType,
      moveInDate: familyForm.moveInDate,
    };

    setFamilySaving(true);
    try {
      if (editingFamily) {
        await updateFamilyRequest(editingFamily.id, payload);
        setNotice({ type: 'success', message: 'Family details updated successfully.' });
      } else {
        await createFamilyRequest(payload);
        setNotice({ type: 'success', message: 'Family registered and assigned to flat.' });
      }
      setFamilyModalOpen(false);
      loadFamilies();
      loadFlats();
      loadAllFlatsForSelect();
    } catch (err) {
      setFamilyFormError(err?.message || 'Failed to save family.');
    } finally {
      setFamilySaving(false);
    }
  }

  async function handleViewFamily(id) {
    try {
      const res = await fetchFamilyById(id);
      setViewFamily(res?.data?.family || null);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load family details.' });
    }
  }

  async function handleConfirmFamilyStatus() {
    if (!familyStatusTarget) return;
    setFamilyStatusSaving(true);
    const nextStatus = !familyStatusTarget.isActive;
    try {
      await updateFamilyStatusRequest(familyStatusTarget.id, nextStatus);
      setNotice({
        type: 'success',
        message: `Family ${nextStatus ? 'activated' : 'deactivated'} successfully.`,
      });
      setFamilyStatusTarget(null);
      loadFamilies();
      loadFlats();
      loadAllFlatsForSelect();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to update family status.' });
      setFamilyStatusTarget(null);
    } finally {
      setFamilyStatusSaving(false);
    }
  }

  return (
    <PageContainer
      title="Flats & Families"
      description={
        isAdmin
          ? 'Manage apartment units, occupancy status, and resident family assignments.'
          : 'Read-only directory of society flats and registered resident families.'
      }
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadFlats();
              loadFamilies();
              loadAllFlatsForSelect();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {isAdmin && activeTab === 'flats' && (
            <button
              type="button"
              onClick={openCreateFlat}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
            >
              <Plus className="w-4 h-4" />
              <span>Add Flat</span>
            </button>
          )}
          {isAdmin && activeTab === 'families' && (
            <button
              type="button"
              onClick={openCreateFamily}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
            >
              <Plus className="w-4 h-4" />
              <span>Register Family</span>
            </button>
          )}
        </div>
      }
    >
      <Toast notice={notice} onDismiss={() => setNotice(null)} />

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('flats')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'flats'
              ? 'border-navy-900 text-navy-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Flats ({flatPagination.total})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('families')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'families'
              ? 'border-navy-900 text-navy-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Families ({familyPagination.total})</span>
        </button>
      </div>

      {/* FLATS TAB */}
      {activeTab === 'flats' && (
        <Card>
          {flatsError && (
            <ErrorMessage title="Failed to load flats" message={flatsError} onRetry={loadFlats} />
          )}

          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={flatSearch}
                onChange={(e) => setFlatSearch(e.target.value)}
                placeholder="Search by wing or flat number..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
            </div>
            <select
              aria-label="Filter by occupancy status"
              value={occupancyFilter}
              onChange={(e) => {
                setOccupancyFilter(e.target.value);
                setFlatPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Occupancy</option>
              {OCCUPANCY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by flat type"
              value={flatTypeFilter}
              onChange={(e) => {
                setFlatTypeFilter(e.target.value);
                setFlatPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Types</option>
              {FLAT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {flatsLoading ? (
            <LoadingSpinner label="Loading flats..." />
          ) : filteredFlats.length === 0 ? (
            <EmptyState title="No flats found" description="Adjust filters or add a new flat." />
          ) : (
            <>
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="min-w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Flat</th>
                      <th className="py-3 pr-4">Floor</th>
                      <th className="py-3 pr-4">Type</th>
                      <th className="py-3 pr-4 text-right">Area (sqft)</th>
                      <th className="py-3 pr-4 text-right">Base Maint.</th>
                      <th className="py-3 pr-4">Occupancy</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredFlats.map((flat) => (
                      <tr key={flat.id} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                          {flat.wing}-{flat.flatNumber}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">{flat.floorNumber}</td>
                        <td className="py-3 pr-4 text-xs text-slate-700">{flat.flatType}</td>
                        <td className="py-3 pr-4 text-xs text-slate-600 text-right">
                          {flat.areaSqft}
                        </td>
                        <td className="py-3 pr-4 text-xs font-medium text-slate-900 text-right">
                          {formatCurrency(flat.monthlyMaintenanceBase)}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              OCCUPANCY_BADGE[flat.occupancyStatus] || 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {flat.occupancyStatus.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleViewFlat(flat.id)}
                              title="View Details"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => openEditFlat(flat)}
                                title="Edit Flat"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-navy-800"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {flatPagination.page} of {flatPagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={flatPage <= 1}
                    onClick={() => setFlatPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={flatPage >= flatPagination.totalPages}
                    onClick={() => setFlatPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </Card>
      )}

      {/* FAMILIES TAB */}
      {activeTab === 'families' && (
        <Card>
          {familiesError && (
            <ErrorMessage
              title="Failed to load families"
              message={familiesError}
              onRetry={loadFamilies}
            />
          )}

          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={familySearch}
                onChange={(e) => setFamilySearch(e.target.value)}
                placeholder="Search by head name, phone, or flat..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
            </div>
            <select
              aria-label="Filter by resident type"
              value={residentTypeFilter}
              onChange={(e) => {
                setResidentTypeFilter(e.target.value);
                setFamilyPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Resident Types</option>
              {RESIDENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by family status"
              value={familyStatusFilter}
              onChange={(e) => {
                setFamilyStatusFilter(e.target.value);
                setFamilyPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          {familiesLoading ? (
            <LoadingSpinner label="Loading families..." />
          ) : filteredFamilies.length === 0 ? (
            <EmptyState
              title="No families found"
              description="Adjust filters or register a new family."
            />
          ) : (
            <>
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="min-w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Flat</th>
                      <th className="py-3 pr-4">Family Head</th>
                      <th className="py-3 pr-4">Phone</th>
                      <th className="py-3 pr-4">Type</th>
                      <th className="py-3 pr-4 text-center">Members</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredFamilies.map((fam) => (
                      <tr key={fam.id} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                          {fam.wing}-{fam.flatNumber}
                        </td>
                        <td className="py-3 pr-4 font-medium text-slate-800 whitespace-nowrap">
                          {fam.headName}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                          {fam.phone}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-700">{fam.residentType}</td>
                        <td className="py-3 pr-4 text-xs text-slate-600 text-center">
                          {fam.memberCount}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              fam.isActive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {fam.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleViewFamily(fam.id)}
                              title="View Details"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditFamily(fam)}
                                  title="Edit Family"
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-navy-800"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setFamilyStatusTarget(fam)}
                                  title={fam.isActive ? 'Deactivate Family' : 'Activate Family'}
                                  className={`p-1.5 rounded-lg hover:bg-slate-100 ${
                                    fam.isActive ? 'text-rose-600' : 'text-emerald-600'
                                  }`}
                                >
                                  {fam.isActive ? (
                                    <UserX className="w-4 h-4" />
                                  ) : (
                                    <UserCheck className="w-4 h-4" />
                                  )}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Page {familyPagination.page} of {familyPagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={familyPage <= 1}
                    onClick={() => setFamilyPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={familyPage >= familyPagination.totalPages}
                    onClick={() => setFamilyPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </Card>
      )}

      {/* Flat Create/Edit Modal */}
      <Modal
        isOpen={flatModalOpen}
        onClose={() => setFlatModalOpen(false)}
        title={editingFlat ? `Edit Flat ${editingFlat.wing}-${editingFlat.flatNumber}` : 'Add New Flat'}
      >
        <form onSubmit={handleFlatSubmit} className="space-y-4">
          {flatFormError && <ErrorMessage title="Validation Error" message={flatFormError} />}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Wing *</label>
              <input
                type="text"
                value={flatForm.wing}
                onChange={(e) => setFlatForm({ ...flatForm, wing: e.target.value })}
                placeholder="A"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Flat Number *</label>
              <input
                type="text"
                value={flatForm.flatNumber}
                onChange={(e) => setFlatForm({ ...flatForm, flatNumber: e.target.value })}
                placeholder="101"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Floor *</label>
              <input
                type="number"
                value={flatForm.floorNumber}
                onChange={(e) => setFlatForm({ ...flatForm, floorNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Flat Type *</label>
              <select
                value={flatForm.flatType}
                onChange={(e) => setFlatForm({ ...flatForm, flatType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {FLAT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Area (sqft) *</label>
              <input
                type="number"
                value={flatForm.areaSqft}
                onChange={(e) => setFlatForm({ ...flatForm, areaSqft: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Base Maintenance (₹) *
              </label>
              <input
                type="number"
                value={flatForm.monthlyMaintenanceBase}
                onChange={(e) =>
                  setFlatForm({ ...flatForm, monthlyMaintenanceBase: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Occupancy Status</label>
            <select
              value={flatForm.occupancyStatus}
              onChange={(e) => setFlatForm({ ...flatForm, occupancyStatus: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {OCCUPANCY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFlatModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={flatSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              {flatSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingFlat ? 'Save Flat' : 'Create Flat'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Family Create/Edit Modal */}
      <Modal
        isOpen={familyModalOpen}
        onClose={() => setFamilyModalOpen(false)}
        title={editingFamily ? `Edit Family — ${editingFamily.headName}` : 'Register Family'}
      >
        <form onSubmit={handleFamilySubmit} className="space-y-4">
          {familyFormError && <ErrorMessage title="Validation Error" message={familyFormError} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Flat *</label>
            <select
              value={familyForm.flatId}
              onChange={(e) => setFamilyForm({ ...familyForm, flatId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select a flat...</option>
              {allFlats.map((fl) => (
                <option key={fl.id} value={fl.id}>
                  {fl.wing}-{fl.flatNumber} ({fl.flatType} • {fl.occupancyStatus.replace('_', ' ')})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Family Head Name *</label>
            <input
              type="text"
              value={familyForm.headName}
              onChange={(e) => setFamilyForm({ ...familyForm, headName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
              <input
                type="text"
                value={familyForm.phone}
                onChange={(e) => setFamilyForm({ ...familyForm, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={familyForm.email}
                onChange={(e) => setFamilyForm({ ...familyForm, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Members *</label>
              <input
                type="number"
                min="1"
                value={familyForm.memberCount}
                onChange={(e) => setFamilyForm({ ...familyForm, memberCount: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type *</label>
              <select
                value={familyForm.residentType}
                onChange={(e) => setFamilyForm({ ...familyForm, residentType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {RESIDENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Move-in Date *</label>
              <input
                type="date"
                value={familyForm.moveInDate}
                onChange={(e) => setFamilyForm({ ...familyForm, moveInDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFamilyModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={familySaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              {familySaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingFamily ? 'Save Family' : 'Register Family'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Flat Details Modal */}
      <Modal
        isOpen={Boolean(viewFlat)}
        onClose={() => setViewFlat(null)}
        title="Flat Details"
        size="sm"
      >
        {viewFlat && (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Flat</dt>
              <dd className="font-semibold text-slate-900">
                {viewFlat.wing}-{viewFlat.flatNumber}
              </dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Floor</dt>
              <dd>{viewFlat.floorNumber}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Type</dt>
              <dd>{viewFlat.flatType}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Area</dt>
              <dd>{viewFlat.areaSqft} sqft</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Base Maintenance</dt>
              <dd className="font-semibold">{formatCurrency(viewFlat.monthlyMaintenanceBase)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Occupancy</dt>
              <dd>{viewFlat.occupancyStatus.replace('_', ' ')}</dd>
            </div>
          </dl>
        )}
      </Modal>

      {/* Family Details Modal */}
      <Modal
        isOpen={Boolean(viewFamily)}
        onClose={() => setViewFamily(null)}
        title="Family Details"
        size="sm"
      >
        {viewFamily && (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Flat</dt>
              <dd className="font-semibold">
                {viewFamily.wing}-{viewFamily.flatNumber}
              </dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Family Head</dt>
              <dd className="font-medium">{viewFamily.headName}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Phone</dt>
              <dd>{viewFamily.phone}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Email</dt>
              <dd>{viewFamily.email || '—'}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Members</dt>
              <dd>{viewFamily.memberCount}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Resident Type</dt>
              <dd>{viewFamily.residentType}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Move-in Date</dt>
              <dd>{formatShortDate(viewFamily.moveInDate)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Status</dt>
              <dd className="font-semibold">{viewFamily.isActive ? 'Active' : 'Inactive'}</dd>
            </div>
          </dl>
        )}
      </Modal>

      {/* Activate / Deactivate Family Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(familyStatusTarget)}
        onClose={() => setFamilyStatusTarget(null)}
        onConfirm={handleConfirmFamilyStatus}
        loading={familyStatusSaving}
        confirmVariant={familyStatusTarget?.isActive ? 'danger' : 'primary'}
        confirmLabel={familyStatusTarget?.isActive ? 'Deactivate' : 'Activate'}
        title={familyStatusTarget?.isActive ? 'Deactivate Family' : 'Activate Family'}
        message={
          familyStatusTarget?.isActive
            ? `Are you sure you want to deactivate ${familyStatusTarget.headName}'s family record? Their assigned flat (${familyStatusTarget.wing}-${familyStatusTarget.flatNumber}) will be marked VACANT.`
            : `Are you sure you want to reactivate ${familyStatusTarget?.headName}'s family record?`
        }
      />
    </PageContainer>
  );
}
