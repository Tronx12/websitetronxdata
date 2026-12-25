"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  UserX,
  RotateCcw,
  Search,
  Filter,
  Loader2,
  ArrowLeft,
  RefreshCw,
  Database,
  CheckCircle2,
} from "lucide-react";

interface DeletedUserItem {
  _id: string;
  name: string;
  email: string;
  role:
  | "admin"
  | "super-admin"
  | "hr"
  | "team-lead"
  | "survey-tester"
  | "senior-teamlead"
  | "data-quality-analyst";
  phoneNumber?: string;
  workingShift?: "day" | "night";
  employeeId?: string;
  deletedAt?: string;
  deletedBy?: {
    _id?: string;
    name?: string;
    email?: string;
  } | null;
  preservedSurveys?: number;
  preservedAttendance?: number;
}

const roleLabels: Record<DeletedUserItem["role"], string> = {
  admin: "Admin",
  hr: "HR",
  "super-admin": "Super Admin",
  "team-lead": "Team Lead",
  "survey-tester": "Survey Tester",
  "senior-teamlead": "Senior TeamLead",
  "data-quality-analyst": "Data Quality Analyst",
};

const roleColors: Record<DeletedUserItem["role"], string> = {
  admin: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  hr: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  "super-admin": "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  "team-lead":
    "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  "survey-tester":
    "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  "data-quality-analyst":
    "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  "senior-teamlead":
    "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300",
};

export default function DeletedUsersPageClient({
  canRestore = true,
}: {
  canRestore?: boolean;
}) {
  const pathname = usePathname();
  const basePath = pathname?.startsWith("/hr") ? "/hr/users" : "/admin/users";

  const [users, setUsers] = useState<DeletedUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const [restoreTarget, setRestoreTarget] = useState<DeletedUserItem | null>(
    null
  );
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const fetchDeletedUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetch("/api/auth/users/deleted", {
        cache: "no-store",
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to fetch deleted users");
      }

      setUsers(json.data || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load deleted users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDeletedUsers();
  }, [fetchDeletedUsers]);

  const handleRestore = async () => {
    if (!restoreTarget) return;

    try {
      setRestoringId(restoreTarget._id);
      setError(null);
      setSuccessMsg(null);

      const res = await fetch(
        `/api/auth/users/${restoreTarget._id}/restore`,
        {
          method: "POST",
        }
      );
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to restore user");
      }

      setUsers((prev) => prev.filter((u) => u._id !== restoreTarget._id));
      setSuccessMsg(
        `${restoreTarget.name} (${restoreTarget.email}) has been restored with all their data.`
      );
      setRestoreTarget(null);
    } catch (err: any) {
      setError(err?.message || "Failed to restore user");
    } finally {
      setRestoringId(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.employeeId?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q);

    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h4 className="text-3xl font-bold flex items-center gap-2 text-gray-900 dark:text-white">
              <UserX className="w-8 h-8 text-red-600 dark:text-red-400" />
              Deleted Users
            </h4>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300">
              {users.length} deleted
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Deleted accounts keep all their survey, attendance, and leave data
            intact. Restore any user to reactivate their access.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={basePath}
            className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Manage Users
          </Link>
        </div>
      </div>

      {/* Feedback banners */}
      {successMsg && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Search & Filters */}
      <div className="mb-6 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search deleted users by name, email, or emp ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none transition"
          />
        </div>

        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="pl-10 pr-8 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none transition appearance-none"
          >
            <option value="all">All Roles</option>
            {Object.entries(roleLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={fetchDeletedUsers}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-center py-20 text-gray-500 dark:text-gray-400">
          <UserX className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No deleted users found</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Emp ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Role
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Preserved Data
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Deleted On
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Deleted By
                </th>
                {canRestore && (
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Action
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {filteredUsers.map((user) => (
                <tr
                  key={user._id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition"
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/40 flex items-center justify-center text-red-700 dark:text-red-300 font-medium mr-3">
                        {user.name?.charAt(0).toUpperCase() || "U"}
                      </div>
                      <div>
                        <div className="font-medium text-gray-900 dark:text-white">
                          {user.name}
                        </div>
                        {user.phoneNumber && (
                          <div className="text-xs text-gray-400">
                            {user.phoneNumber}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300 text-sm">
                    {user.email}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300 font-mono text-sm">
                    {user.employeeId || "—"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-medium ${roleColors[user.role] || "bg-gray-100 text-gray-700"
                        }`}
                    >
                      {roleLabels[user.role] || user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 font-medium text-blue-700 dark:text-blue-300">
                        <Database className="w-3 h-3" />
                        {user.preservedSurveys ?? 0} surveys
                      </span>
                      <span className="inline-flex items-center rounded-md bg-emerald-50 dark:bg-emerald-900/30 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                        {user.preservedAttendance ?? 0} attendance
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">
                    {user.deletedAt
                      ? new Date(user.deletedAt).toLocaleString("en-IN")
                      : "—"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-600 dark:text-gray-300">
                    {user.deletedBy?.name || user.deletedBy?.email || "Admin"}
                  </td>
                  {canRestore && (
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button
                        type="button"
                        onClick={() => setRestoreTarget(user)}
                        disabled={restoringId === user._id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition disabled:opacity-50"
                      >
                        {restoringId === user._id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                        Restore
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Restore Confirmation Modal */}
      {restoreTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full shadow-xl p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400 mb-4">
              <RotateCcw className="w-6 h-6" />
              <h2 className="text-xl font-semibold">Restore User</h2>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
              Are you sure you want to restore{" "}
              <span className="font-semibold text-gray-900 dark:text-white">
                {restoreTarget.name}
              </span>{" "}
              ({restoreTarget.email})? They will regain account access with all
              their preserved survey, attendance, and team data intact.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRestoreTarget(null)}
                disabled={restoringId !== null}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRestore}
                disabled={restoringId !== null}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition disabled:opacity-60"
              >
                {restoringId ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Restoring...
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    Restore User
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
