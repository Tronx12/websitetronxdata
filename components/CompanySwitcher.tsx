"use client";

import { useEffect, useState } from "react";
import { Building2, Loader2 } from "lucide-react";

interface CompanyOption {
  _id: string;
  name: string;
  code: string;
  parentCompanyId?: { _id: string; name: string; code: string } | null;
  isActive: boolean;
}

export function CompanySwitcher() {
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [activeCompanyId, setActiveCompanyId] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const [compRes, activeRes] = await Promise.all([
          fetch("/api/companies", { cache: "no-store" }),
          fetch("/api/companies/active", { cache: "no-store" }),
        ]);

        const compJson = await compRes.json();
        const activeJson = await activeRes.json();

        if (!mounted) return;
        if (compRes.ok && Array.isArray(compJson?.data)) {
          setCompanies(compJson.data);
        }
        if (activeRes.ok && activeJson?.activeCompanyId) {
          setActiveCompanyId(String(activeJson.activeCompanyId));
        }
      } catch (err) {
        console.error("Failed to load company switcher:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const handleChange = async (nextCompanyId: string) => {
    if (nextCompanyId === activeCompanyId) return;
    setSwitching(true);
    try {
      const res = await fetch("/api/companies/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: nextCompanyId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err?.message || "Failed to switch company");
        setSwitching(false);
        return;
      }
      setActiveCompanyId(nextCompanyId);
      // Full reload so every page/table/dashboard re-fetches for the selected company
      window.location.reload();
    } catch {
      alert("Failed to switch company");
      setSwitching(false);
    }
  };

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5">
      <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
        <Building2 className="h-4 w-4 text-indigo-600" />
        <span>Super Admin Scope:</span>
      </div>

      <div className="flex items-center gap-2">
        {switching && <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />}
        <select
          value={activeCompanyId}
          disabled={loading || switching}
          onChange={(e) => handleChange(e.target.value)}
          className="rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
        >
          <option value="all">All Companies (Global View)</option>
          {companies.map((c) => (
            <option key={c._id} value={c._id}>
              {c.parentCompanyId ? `↳ ${c.name}` : c.name} ({c.code})
              {c.isActive === false ? " [Inactive]" : ""}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
