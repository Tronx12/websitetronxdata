"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Plus,
  Users,
  Network,
  ShieldCheck,
  Search,
  RefreshCw,
  Edit3,
  Power,
  GitBranch,
  X,
} from "lucide-react";

interface CompanyItem {
  _id: string;
  name: string;
  code: string;
  slug: string;
  parentCompanyId?: { _id: string; name: string; code: string } | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  logo?: string | null;
  isActive: boolean;
  userCount: number;
  adminCount: number;
  teamCount: number;
  createdAt: string;
}

const emptyForm = {
  name: "",
  code: "",
  parentCompanyId: "",
  email: "",
  phone: "",
  address: "",
  logo: "",
  adminName: "",
  adminEmail: "",
  adminPassword: "",
};

export default function SuperAdminCompaniesPage() {
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchCompanies = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/companies", { cache: "no-store" });
      const payload = await res.json();
      if (!res.ok || !payload.success) {
        throw new Error(payload.message || "Failed to load companies");
      }
      setCompanies(Array.isArray(payload.data) ? payload.data : []);
    } catch (err: any) {
      setError(err?.message || "Failed to load companies");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        (c.parentCompanyId?.name || "").toLowerCase().includes(q)
    );
  }, [companies, search]);

  const stats = useMemo(() => {
    const total = companies.length;
    const active = companies.filter((c) => c.isActive).length;
    const child = companies.filter((c) => Boolean(c.parentCompanyId)).length;
    const users = companies.reduce((sum, c) => sum + (c.userCount || 0), 0);
    return { total, active, child, users };
  }, [companies]);

  const openCreateModal = (parentId = "") => {
    setEditing(null);
    setFormError(null);
    setForm({ ...emptyForm, parentCompanyId: parentId });
    setModalOpen(true);
  };

  const openEditModal = (company: CompanyItem) => {
    setEditing(company);
    setFormError(null);
    setForm({
      name: company.name,
      code: company.code,
      parentCompanyId: company.parentCompanyId?._id || "",
      email: company.email || "",
      phone: company.phone || "",
      address: company.address || "",
      logo: company.logo || "",
      adminName: "",
      adminEmail: "",
      adminPassword: "",
    });
    setModalOpen(true);
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Please select a valid image file (PNG, JPG, SVG, WebP).");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFormError("Logo image must be 2 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setForm((prev) => ({ ...prev, logo: reader.result as string }));
        setFormError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const url = editing ? `/api/companies/${editing._id}` : "/api/companies";
      const method = editing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await res.json();

      if (!res.ok || !payload.success) {
        throw new Error(payload.message || "Operation failed");
      }

      alert(payload.message || "Saved successfully");
      setModalOpen(false);
      setEditing(null);
      setForm(emptyForm);
      await fetchCompanies();
    } catch (err: any) {
      setFormError(err?.message || "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (company: CompanyItem) => {
    const nextState = !company.isActive;
    const confirmed = window.confirm(
      `${nextState ? "Activate" : "Deactivate"} "${company.name}"?${!nextState
        ? " Users of this company will be blocked from logging in until reactivated."
        : ""
      }`
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/companies/${company._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextState }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.success) {
        throw new Error(payload.message || "Failed to update status");
      }
      await fetchCompanies();
    } catch (err: any) {
      alert(err?.message || "Failed to update company status");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 text-slate-800">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h3 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              <Building2 className="w-8 h-8 text-indigo-600" />
              Company Management
            </h3>
            <p className="text-slate-500 mt-1 text-sm">
              Create parent and child companies. Each company has its own isolated Admin, HR, Senior Team Leads, Team Leads, Data Quality Analysts, and Survey Testers.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={fetchCompanies}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium hover:bg-slate-50 shadow-sm"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => openCreateModal("")}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              New Company
            </button>
          </div>
        </div>

        {/* KPI CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Companies
            </div>
            <div className="text-3xl font-bold text-slate-900 mt-2">{stats.total}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">
              Active Companies
            </div>
            <div className="text-3xl font-bold text-emerald-700 mt-2">{stats.active}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
              Child Companies
            </div>
            <div className="text-3xl font-bold text-indigo-700 mt-2">{stats.child}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Users
            </div>
            <div className="text-3xl font-bold text-slate-900 mt-2">{stats.users}</div>
          </div>
        </div>

        {/* SEARCH */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by company name, code, email, or parent..."
              className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <Link
            href="/super-admin/users"
            className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
          >
            <Users className="w-4 h-4" />
            Manage All Users →
          </Link>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
            {error}
          </div>
        )}

        {/* TABLE */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Company</th>
                  <th className="px-5 py-3.5 font-semibold">Code</th>
                  <th className="px-5 py-3.5 font-semibold">Parent</th>
                  <th className="px-5 py-3.5 font-semibold text-center">Admins</th>
                  <th className="px-5 py-3.5 font-semibold text-center">Users</th>
                  <th className="px-5 py-3.5 font-semibold text-center">Teams</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                      Loading companies...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                      No companies found. Click &quot;New Company&quot; to create one.
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => (
                    <tr key={c._id} className="hover:bg-slate-50/70 transition">
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900 flex items-center gap-2">
                          {c.logo ? (
                            <img
                              src={c.logo}
                              alt={c.name}
                              className="w-7 h-7 rounded-md object-contain border border-slate-200 bg-white p-0.5 flex-shrink-0"
                            />
                          ) : c.parentCompanyId ? (
                            <GitBranch className="w-4 h-4 text-indigo-500" />
                          ) : (
                            <Building2 className="w-4 h-4 text-slate-500" />
                          )}
                          {c.name}
                        </div>
                        {c.email && (
                          <div className="text-xs text-slate-500 mt-0.5">{c.email}</div>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                          {c.code}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {c.parentCompanyId ? (
                          <span className="inline-flex items-center gap-1.5 text-xs bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full font-medium">
                            {c.parentCompanyId.name} ({c.parentCompanyId.code})
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Root Company</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                          {c.adminCount}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          {c.userCount}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
                          <Network className="w-3.5 h-3.5 text-slate-400" />
                          {c.teamCount}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${c.isActive
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-red-100 text-red-700"
                            }`}
                        >
                          {c.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openCreateModal(c._id)}
                            title="Add Child Company"
                            className="px-2.5 py-1.5 text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg"
                          >
                            + Child
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            title="Edit Company"
                            className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleActive(c)}
                            title={c.isActive ? "Deactivate" : "Activate"}
                            className={`p-1.5 rounded-lg ${c.isActive
                                ? "text-red-600 hover:bg-red-50"
                                : "text-emerald-600 hover:bg-emerald-50"
                              }`}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* CREATE / EDIT MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing
                  ? "Edit Company"
                  : form.parentCompanyId
                    ? "Create Child Company"
                    : "Create Company"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Acme Research Pvt Ltd"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Company Code *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editing)}
                    value={form.code}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value.toUpperCase() })
                    }
                    placeholder="e.g. ACME"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono uppercase outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Company Logo (optional, PNG/JPG/SVG/WebP, max 2MB)
                </label>
                <div className="flex items-center gap-3">
                  {form.logo ? (
                    <img
                      src={form.logo}
                      alt="Logo preview"
                      className="h-12 w-24 rounded-lg border border-slate-200 bg-white object-contain p-1"
                    />
                  ) : (
                    <div className="h-12 w-24 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[11px] text-slate-400">
                      Default
                    </div>
                  )}
                  <div className="flex-1 space-y-1.5">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoFileChange}
                      className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                    />
                    {form.logo && (
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, logo: "" }))}
                        className="text-xs font-medium text-red-600 hover:underline"
                      >
                        Remove logo (use default Tronx logo)
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Parent Company (optional for child company)
                </label>
                <select
                  value={form.parentCompanyId}
                  onChange={(e) =>
                    setForm({ ...form, parentCompanyId: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">None (Root Company)</option>
                  {companies
                    .filter((c) => !editing || c._id !== editing._id)
                    .map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="info@company.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 ..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Optional office address"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {!editing && (
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      Initial Company Admin (optional)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Create an Admin account dedicated to this company right away.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={form.adminName}
                      onChange={(e) =>
                        setForm({ ...form, adminName: e.target.value })
                      }
                      placeholder="Admin Full Name"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <input
                      type="email"
                      value={form.adminEmail}
                      onChange={(e) =>
                        setForm({ ...form, adminEmail: e.target.value })
                      }
                      placeholder="admin@company.com"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <input
                    type="password"
                    value={form.adminPassword}
                    onChange={(e) =>
                      setForm({ ...form, adminPassword: e.target.value })
                    }
                    placeholder="Admin Password (min 6 chars)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={submitting}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold disabled:opacity-50"
                >
                  {submitting
                    ? "Saving..."
                    : editing
                      ? "Save Changes"
                      : "Create Company"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
