"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Upload,
  Download,
  Search,
  Loader2,
  FileText,
  FileSpreadsheet,
  Pencil,
  Trash2,
  ArrowLeft,
  Users,
  User,
  X,
  Save,
  Building2,
  ChevronRight,
  Calendar,
  List,
} from "lucide-react";
import MonthlySubmissionModal from "@/components/MonthlySubmissionModal";
import WorkReportModal from "@/components/WorkReportModal";
import { SUGGESTED_FIELDS, SurveyCategory } from "@/lib/survey-fields";

// ---------- Types ----------
interface SurveyItem {
  _id: string;
  category: SurveyCategory;
  accountType?: string;
  projectNo?: string;
  panelCode?: string;
  description?: string;
  pid?: string;
  supplierId?: string;
  country?: string;
  ip?: string;
  status?: string;
  data: Record<string, string>;
  createdAt: string;
  updatedAt: string;
  createdBy?: string | { _id: string; name: string; email: string };
}

interface TeamMember {
  _id: string;
  name: string;
  email: string;
  role: string;
  workingShift?: string;
}

interface Team {
  _id: string;
  name: string;
  description?: string;
  isActive: boolean;
  teamLead?: TeamMember | null;
  members: TeamMember[];
  createdBy?: { name: string; email: string };
}

interface PersonSummary {
  _id: string;
  name: string;
  email: string;
  role: string;
  totalRecords: number;
  lastSubmitted?: string;
}

interface DateGroup {
  date: string; // YYYY-MM-DD
  dayLabel: string; // "Today", "Yesterday", "Mon, 15 Jan 2026"
  totalSubmit: number;
  items: SurveyItem[];
}

type ViewMode = "TEAMS" | "TEAM_MEMBERS" | "PERSON_DATA";
type ViewLayout = "DATE_GROUPED" | "FLAT";

const CATEGORY_BADGE_CLASS: Record<SurveyCategory, string> = {
  B2B: "bg-blue-100 text-blue-800",
  B2H: "bg-purple-100 text-purple-800",
  B2C: "bg-emerald-100 text-emerald-800",
};

interface SurveyPageAdminProps {
  currentUserId: string;
  currentUserName?: string;
}

function getSurveyCount(item: SurveyItem): number {
  const raw =
    item?.data?.Counts ??
    item?.data?.counts ??
    (item as SurveyItem & { counts?: unknown })?.counts ??
    1;

  const count = Number(raw);

  return Number.isFinite(count) && count > 0
    ? Math.floor(count)
    : 1;
}

export default function SurveyPageAdmin({
  currentUserId,
  currentUserName = "Admin",
}: SurveyPageAdminProps) {
  // Navigation state
  const [viewMode, setViewMode] = useState<ViewMode>("TEAMS");
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [selectedPerson, setSelectedPerson] = useState<PersonSummary | null>(null);

  // Teams
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamSearch, setTeamSearch] = useState("");

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Survey records
  const [items, setItems] = useState<SurveyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<SurveyCategory | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  // Displayed count is SUM(Counts), returned by the API as totalCounts.
  // totalPages still uses the number of saved rows for pagination.
  const [total, setTotal] = useState(0);
  const [categoryCounts, setCategoryCounts] = useState({
    ALL: 0,
    B2B: 0,
    B2H: 0,
    B2C: 0,
  });

  // Layout + grouping
  const [viewLayout, setViewLayout] = useState<ViewLayout>("DATE_GROUPED");
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());

  // Person summaries inside a team
  const [teamPeople, setTeamPeople] = useState<PersonSummary[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);

  // Edit / Delete
  const [editingItem, setEditingItem] = useState<SurveyItem | null>(null);
  const [editForm, setEditForm] = useState<Partial<SurveyItem>>({});
  const [editSaving, setEditSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Bulk selection & deletion
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Messages & Export
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [reportLoading, setReportLoading] = useState<"weekly" | "monthly" | null>(null);
  const [showMonthlySubmissionModal, setShowMonthlySubmissionModal] = useState(false);
  const [workReportMode, setWorkReportMode] = useState<"weekly" | "monthly" | null>(null);

  // Global Survey Data Search (on TEAMS landing view)
  const [globalSearchInput, setGlobalSearchInput] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [globalCategory, setGlobalCategory] = useState<SurveyCategory | "ALL">("ALL");
  const [globalDateFrom, setGlobalDateFrom] = useState("");
  const [globalDateTo, setGlobalDateTo] = useState("");
  const [globalItems, setGlobalItems] = useState<SurveyItem[]>([]);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [globalPage, setGlobalPage] = useState(1);
  const [globalTotalPages, setGlobalTotalPages] = useState(1);
  const [globalTotal, setGlobalTotal] = useState(0);
  const [globalRowTotal, setGlobalRowTotal] = useState(0);
  const [globalExporting, setGlobalExporting] = useState(false);

  // Paste (optional for admin)
  const [paste, setPaste] = useState("");
  const [saving, setSaving] = useState(false);
  const [showPaste, setShowPaste] = useState(false);

  // ---------- Fetch Teams ----------
  const fetchTeams = useCallback(async () => {
    try {
      setTeamsLoading(true);
      const res = await fetch("/api/teams?isActive=true");
      const json = await res.json();
      if (json.success) {
        setTeams(json.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setTeamsLoading(false);
    }
  }, []);

  // ---------- Fetch people summaries for a team ----------
  const fetchTeamPeople = useCallback(async (team: Team) => {
    try {
      setPeopleLoading(true);
      const memberIds = [
        ...(team.teamLead?._id ? [team.teamLead._id] : []),
        ...team.members.map((m) => m._id),
      ];

      if (memberIds.length === 0) {
        setTeamPeople([]);
        return;
      }

      const summaries: PersonSummary[] = [];

      for (const id of memberIds) {
        const res = await fetch(`/api/survey?createdBy=${id}&limit=1&page=1`);
        const json = await res.json();

        const person =
          team.teamLead?._id === id
            ? team.teamLead
            : team.members.find((m) => m._id === id);

        if (person) {
          summaries.push({
            _id: person._id,
            name: person.name,
            email: person.email,
            role: person.role,
            totalRecords: json.pagination?.totalCounts ?? json.pagination?.total ?? 0,
            lastSubmitted: json.data?.[0]?.createdAt,
          });
        }
      }

      summaries.sort((a, b) => {
        if (a.role === "team-lead") return -1;
        if (b.role === "team-lead") return 1;
        return b.totalRecords - a.totalRecords;
      });

      setTeamPeople(summaries);
    } catch (err) {
      console.error(err);
    } finally {
      setPeopleLoading(false);
    }
  }, []);

  // ---------- Fetch survey records (paginated, flat mode) ----------
  const fetchData = useCallback(async () => {
    if (!selectedPerson) return;

    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
        sortBy,
        sortOrder,
        createdBy: selectedPerson._id,
      });
      if (activeTab !== "ALL") params.set("category", activeTab);
      if (search.trim()) params.set("search", search.trim());

      if (dateFrom) {
        params.set("dateFrom", dateFrom);
      }

      if (dateTo) {
        params.set("dateTo", dateTo);
      }

      const res = await fetch(`/api/survey?${params}`);
      const json = await res.json();

      if (json.success) {
        setItems(json.data);
        setTotalPages(json.pagination.totalPages);
        setTotal(
          Number(json.pagination.totalCounts ?? json.pagination.total) || 0
        );
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [selectedPerson, page, sortBy, sortOrder, activeTab, search, dateFrom, dateTo,]);

  // ---------- Fetch survey records (large limit, date-grouped mode) ----------
  const fetchGroupedData = useCallback(async () => {
    if (!selectedPerson) return;

    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: "1",
        limit: "0",
        sortBy: "createdAt",
        sortOrder: "desc",
        createdBy: selectedPerson._id,
      });
      if (activeTab !== "ALL") params.set("category", activeTab);
      if (search.trim()) params.set("search", search.trim());

      if (dateFrom) {
        params.set("dateFrom", dateFrom);
      }

      if (dateTo) {
        params.set("dateTo", dateTo);
      }

      const res = await fetch(`/api/survey?${params}`);
      const json = await res.json();

      if (json.success) {
        setItems(json.data);
        setTotal(
          Number(json.pagination.totalCounts ?? json.pagination.total) || 0
        );
        setTotalPages(json.pagination.totalPages);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [selectedPerson, activeTab, search, dateFrom, dateTo,]);

  useEffect(() => {
    if (viewMode === "TEAMS") {
      fetchTeams();
    }
  }, [viewMode, fetchTeams]);

  useEffect(() => {
    if (viewMode === "TEAM_MEMBERS" && selectedTeam) {
      fetchTeamPeople(selectedTeam);
    }
  }, [viewMode, selectedTeam, fetchTeamPeople]);

  // ---------- Category counts (from API Counts field) ----------
  // Never calculate these from items.length. One saved survey row can
  // represent multiple submissions/respondents through its Counts field.
  const fetchCategoryCounts = useCallback(async () => {
    if (!selectedPerson) return;

    try {
      const categories = ["ALL", "B2B", "B2H", "B2C"] as const;

      const results = await Promise.all(
        categories.map(async (category) => {
          const params = new URLSearchParams({
            page: "1",
            limit: "1",
            sortBy: "createdAt",
            sortOrder: "desc",
            createdBy: selectedPerson._id,
          });

          if (category !== "ALL") {
            params.set("category", category);
          }

          if (search.trim()) {
            params.set("search", search.trim());
          }

          if (dateFrom) {
            params.set("dateFrom", dateFrom);
          }

          if (dateTo) {
            params.set("dateTo", dateTo);
          }

          const res = await fetch(`/api/survey?${params.toString()}`, {
            method: "GET",
            cache: "no-store",
          });

          if (!res.ok) {
            throw new Error(`Failed to fetch ${category} count`);
          }

          const json = await res.json();

          return {
            category,
            count: json.success
              ? Number(
                json.pagination?.totalCounts ?? json.pagination?.total
              ) || 0
              : 0,
          };
        })
      );

      setCategoryCounts({
        ALL: results.find((r) => r.category === "ALL")?.count || 0,
        B2B: results.find((r) => r.category === "B2B")?.count || 0,
        B2H: results.find((r) => r.category === "B2H")?.count || 0,
        B2C: results.find((r) => r.category === "B2C")?.count || 0,
      });
    } catch (error) {
      console.error("Failed to fetch category Counts:", error);
    }
  }, [selectedPerson, search, dateFrom, dateTo]);


  useEffect(() => {
    if (viewMode === "PERSON_DATA" && selectedPerson) {
      if (viewLayout === "DATE_GROUPED") {
        fetchGroupedData();
      } else {
        fetchData();
      }

      fetchCategoryCounts();
    }
  }, [
    viewMode,
    selectedPerson,
    viewLayout,
    fetchData,
    fetchGroupedData,
    fetchCategoryCounts,
  ]);

  // ---------- Global Survey Search (TEAMS view) ----------
  const hasGlobalFilters = Boolean(
    globalSearch.trim() ||
      globalCategory !== "ALL" ||
      globalDateFrom ||
      globalDateTo
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setGlobalSearch((prev) => {
        if (prev !== globalSearchInput) {
          setGlobalPage(1);
        }
        return globalSearchInput;
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [globalSearchInput]);

  const fetchGlobalSurveyData = useCallback(async () => {
    if (!hasGlobalFilters) {
      setGlobalItems([]);
      setGlobalTotal(0);
      setGlobalRowTotal(0);
      setGlobalTotalPages(1);
      return;
    }

    try {
      setGlobalLoading(true);
      const params = new URLSearchParams({
        page: String(globalPage),
        limit: "20",
        sortBy: "createdAt",
        sortOrder: "desc",
        includeCreator: "true",
      });
      if (globalCategory !== "ALL") params.set("category", globalCategory);
      if (globalSearch.trim()) params.set("search", globalSearch.trim());
      if (globalDateFrom) params.set("dateFrom", globalDateFrom);
      if (globalDateTo) params.set("dateTo", globalDateTo);

      const res = await fetch(`/api/survey?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success) {
        setGlobalItems(json.data || []);
        setGlobalTotalPages(json.pagination?.totalPages || 1);
        setGlobalRowTotal(Number(json.pagination?.total) || 0);
        setGlobalTotal(
          Number(json.pagination?.totalCounts ?? json.pagination?.total) || 0
        );
      }
    } catch (err) {
      console.error("Global survey search error:", err);
    } finally {
      setGlobalLoading(false);
    }
  }, [
    hasGlobalFilters,
    globalPage,
    globalCategory,
    globalSearch,
    globalDateFrom,
    globalDateTo,
  ]);

  useEffect(() => {
    if (viewMode === "TEAMS") {
      fetchGlobalSurveyData();
    }
  }, [viewMode, fetchGlobalSurveyData]);

  const handleGlobalExport = async () => {
    try {
      setGlobalExporting(true);
      const params = new URLSearchParams();
      params.set("teamId", "all");

      if (globalCategory !== "ALL") {
        params.set("category", globalCategory);
      }
      const effectiveSearch = (globalSearchInput || globalSearch).trim();
      if (effectiveSearch) {
        params.set("search", effectiveSearch);
      }
      if (globalDateFrom) {
        params.set("startDate", globalDateFrom);
      }
      if (globalDateTo) {
        params.set("endDate", globalDateTo);
      }
      params.set("tzOffset", String(new Date().getTimezoneOffset()));

      const res = await fetch(`/api/survey/export?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      });

      if (!res.ok) {
        const errorText = await res.text();
        let errMessage = "Export failed";
        try {
          const errorJson = JSON.parse(errorText);
          if (errorJson?.message) errMessage = errorJson.message;
        } catch {
          // ignore
        }
        throw new Error(errMessage);
      }

      const blob = await res.blob();
      if (!blob.size) {
        throw new Error("The exported Excel file is empty.");
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const searchPart = effectiveSearch
        ? `-search-${effectiveSearch.replace(/[^a-zA-Z0-9-_]/g, "-").slice(0, 40)}`
        : "-all";
      a.download = `survey-data-${globalCategory.toLowerCase()}${searchPart}-${Date.now()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Global survey export failed:", error);
      alert(error instanceof Error ? error.message : "Failed to download Excel");
    } finally {
      setGlobalExporting(false);
    }
  };

  // ---------- Filtered teams ----------
  const filteredTeams = useMemo(() => {
    if (!teamSearch.trim()) return teams;
    const q = teamSearch.toLowerCase();
    return teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.teamLead?.name?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q)
    );
  }, [teams, teamSearch]);

  // ---------- Date groups ----------
  const dateGroups = useMemo<DateGroup[]>(() => {
    const map = new Map<string, SurveyItem[]>();

    items.forEach((item) => {
      const d = new Date(item.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    });

    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(today.getDate()).padStart(2, "0")}`;

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = `${yesterday.getFullYear()}-${String(
      yesterday.getMonth() + 1
    ).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;

    return Array.from(map.entries())
      .map(([date, dayItems]) => {
        const d = new Date(date + "T00:00:00");
        let dayLabel: string;
        if (date === todayKey) dayLabel = "Today";
        else if (date === yesterdayKey) dayLabel = "Yesterday";
        else
          dayLabel = d.toLocaleDateString("en-US", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric",
          });

        return {
          date,
          dayLabel,

          // IMPORTANT:
          // Count actual submissions from the Counts field,
          // not the number of MongoDB rows.
          totalSubmit: dayItems.reduce(
            (sum, item) => sum + getSurveyCount(item),
            0
          ),

          items: dayItems.sort(
            (a, b) =>
              new Date(b.createdAt).getTime() -
              new Date(a.createdAt).getTime()
          ),
        };

        // return {
        //   date,
        //   dayLabel,
        //   totalSubmit: dayItems.length,
        //   items: dayItems.sort(
        //     (a, b) =>
        //       new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        //   ),
        // };
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [items]);

  // Auto-expand today's group when groups change and nothing is expanded
  useEffect(() => {
    if (dateGroups.length > 0 && expandedDates.size === 0) {
      const todayGroup = dateGroups.find((g) => g.dayLabel === "Today");
      if (todayGroup) setExpandedDates(new Set([todayGroup.date]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateGroups]);

  const toggleDate = (date: string) => {
    setExpandedDates((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  };

  // ---------- Handlers ----------
  const openTeam = (team: Team) => {
    setSelectedTeam(team);
    setSelectedPerson(null);
    setViewMode("TEAM_MEMBERS");
    setPage(1);
    setActiveTab("ALL");
    setSearch("");
    setExpandedDates(new Set());
    setSelectedIds(new Set());
  };

  const openPerson = (person: PersonSummary) => {
    setSelectedPerson(person);
    setViewMode("PERSON_DATA");
    setPage(1);
    setActiveTab("ALL");
    setSearch("");
    setDateFrom("");
    setDateTo("");
    setExpandedDates(new Set());
    setSelectedIds(new Set());
  };

  const goBackToTeams = () => {
    setSelectedTeam(null);
    setSelectedPerson(null);
    setViewMode("TEAMS");
    setSelectedIds(new Set());
  };

  const goBackToMembers = () => {
    setSelectedPerson(null);
    setViewMode("TEAM_MEMBERS");
    setSelectedIds(new Set());
  };

  // ---------- Export ----------
  // const handleExport = async () => {
  //   try {
  //     if (!selectedTeam) {
  //       alert("Please select a team first.");
  //       return;
  //     }

  //     setExporting(true);

  //     const params = new URLSearchParams();

  //     if (activeTab !== "ALL") {
  //       params.set("category", activeTab);
  //     }

  //     params.set("teamId", selectedTeam._id);

  //     const res = await fetch(`/api/survey/export?${params.toString()}`, {
  //       method: "GET",
  //       cache: "no-store",
  //     });

  //     if (!res.ok) {
  //       const errorText = await res.text();
  //       console.error("Admin/HR export error:", errorText);
  //       throw new Error("Export failed");
  //     }

  //     const blob = await res.blob();
  //     const url = window.URL.createObjectURL(blob);
  //     const a = document.createElement("a");
  //     a.href = url;
  //     a.download = `survey-${selectedTeam.name.replace(
  //       /[^a-zA-Z0-9-_]/g,
  //       "-"
  //     )}-${activeTab.toLowerCase()}-${Date.now()}.xlsx`;

  //     document.body.appendChild(a);
  //     a.click();
  //     a.remove();
  //     window.URL.revokeObjectURL(url);
  //   } catch (error) {
  //     console.error(error);
  //     alert("Failed to download Excel");
  //   } finally {
  //     setExporting(false);
  //   }
  // };

  const handleExport = async () => {
  try {
    if (!selectedTeam) {
      alert("Please select a team first.");
      return;
    }

    setExporting(true);

    const params = new URLSearchParams();

    // ---------------------------------------------------
    // Category
    // ---------------------------------------------------
    if (activeTab !== "ALL") {
      params.set("category", activeTab);
    }

    // ---------------------------------------------------
    // Selected team
    // ---------------------------------------------------
    params.set("teamId", selectedTeam._id);

    // ---------------------------------------------------
    // IMPORTANT:
    // If we are inside a specific user's page,
    // export ONLY that user's records.
    // ---------------------------------------------------
    if (selectedPerson?._id) {
      params.set("createdBy", selectedPerson._id);
    }

    // ---------------------------------------------------
    // Search
    // ---------------------------------------------------
    if (search.trim()) {
      params.set("search", search.trim());
    }

    // ---------------------------------------------------
    // Date range
    // ---------------------------------------------------
    if (dateFrom) {
      params.set("startDate", dateFrom);
    }

    if (dateTo) {
      params.set("endDate", dateTo);
    }

    // ---------------------------------------------------
    // Timezone
    // ---------------------------------------------------
    params.set(
      "tzOffset",
      String(new Date().getTimezoneOffset())
    );

    console.log("====================================");
    console.log("EXPORT PARAMS");
    console.log("Team:", selectedTeam._id);
    console.log(
      "Person:",
      selectedPerson?._id || "ALL TEAM"
    );
    console.log("Search:", search);
    console.log("Category:", activeTab);
    console.log("From:", dateFrom);
    console.log("To:", dateTo);
    console.log(
      "URL:",
      `/api/survey/export?${params.toString()}`
    );
    console.log("====================================");

    const res = await fetch(
      `/api/survey/export?${params.toString()}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );

    if (!res.ok) {
      const errorText = await res.text();

      console.error(
        "Admin/HR export error:",
        errorText
      );

      let message = "Export failed";

      try {
        const errorJson = JSON.parse(errorText);

        if (errorJson?.message) {
          message = errorJson.message;
        }
      } catch {
        // Response was not JSON
      }

      throw new Error(message);
    }

    const blob = await res.blob();

    const url =
      window.URL.createObjectURL(blob);

    const a =
      document.createElement("a");

    a.href = url;

    // ---------------------------------------------------
    // Better filename
    // ---------------------------------------------------

    const teamName =
      selectedTeam.name
        .replace(/[^a-zA-Z0-9-_]/g, "-");

    const personName =
      selectedPerson?.name
        ? `-${selectedPerson.name.replace(
            /[^a-zA-Z0-9-_]/g,
            "-"
          )}`
        : "";

    const searchName =
      search.trim()
        ? `-search-${search
            .trim()
            .replace(/[^a-zA-Z0-9-_]/g, "-")
            .slice(0, 50)}`
        : "";

    a.download =
      `survey-${teamName}${personName}-${activeTab.toLowerCase()}${searchName}-${Date.now()}.xlsx`;

    document.body.appendChild(a);

    a.click();

    a.remove();

    window.URL.revokeObjectURL(url);

  } catch (error) {
    console.error(
      "Excel export failed:",
      error
    );

    alert(
      error instanceof Error
        ? error.message
        : "Failed to download Excel"
    );

  } finally {
    setExporting(false);
  }
};

const handleWorkReport = async (
  range: "weekly" | "monthly"
) => {
  try {
    setReportLoading(range);

    const res = await fetch(
      `/api/survey/work-report?range=${range}`,
      {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      }
    );

    if (!res.ok) {
      const errorText = await res.text();

      console.error(
        `[WORK REPORT] ${range} failed:`,
        res.status,
        errorText
      );

      let message = `Failed to generate ${range} work report`;

      try {
        const errorJson = JSON.parse(errorText);

        if (errorJson?.message) {
          message = errorJson.message;
        }

        if (errorJson?.error) {
          console.error(
            "[WORK REPORT] Backend error:",
            errorJson.error
          );
        }
      } catch {
        if (errorText) {
          message = errorText;
        }
      }

      throw new Error(message);
    }

    const blob = await res.blob();

    if (!blob.size) {
      throw new Error("The work report is empty.");
    }

    const url = window.URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `work-report-${range}-${Date.now()}.xlsx`;

    document.body.appendChild(a);
    a.click();
    a.remove();

    window.URL.revokeObjectURL(url);

  } catch (error) {
    console.error(
      "[WORK REPORT DOWNLOAD ERROR]",
      error
    );

    alert(
      error instanceof Error
        ? error.message
        : "Failed to generate work report"
    );
  } finally {
    setReportLoading(null);
  }
};

  // const handleWorkReport = async (range: "weekly" | "monthly") => {
  //   try {
  //     setReportLoading(range);
  //     const res = await fetch(`/api/survey/work-report?range=${range}`);
  //     if (!res.ok) throw new Error("Report failed");

  //     const blob = await res.blob();
  //     const url = window.URL.createObjectURL(blob);
  //     const a = document.createElement("a");
  //     a.href = url;
  //     a.download = `work-report-${range}-${Date.now()}.xlsx`;
  //     a.click();
  //     window.URL.revokeObjectURL(url);
  //   } catch {
  //     alert("Failed to generate work report");
  //   } finally {
  //     setReportLoading(null);
  //   }
  // };

  // ---------- Edit ----------
  const openEdit = (item: SurveyItem) => {
    setEditingItem(item);
    setEditForm({
      category: item.category,
      accountType: item.accountType || "",
      projectNo: item.projectNo || "",
      panelCode: item.panelCode || "",
      description: item.description || "",
      pid: item.pid || "",
      supplierId: item.supplierId || "",
      country: item.country || "",
      ip: item.ip || "",
      status: item.status || "",
      data: { ...item.data },
    });
  };

  const handleEditSave = async () => {
    if (!editingItem) return;
    try {
      setEditSaving(true);
      const res = await fetch(`/api/survey/${editingItem._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const json = await res.json();
      if (json.success) {
        setEditingItem(null);
        if (viewMode === "TEAMS") {
          fetchGlobalSurveyData();
        } else if (viewLayout === "DATE_GROUPED") {
          fetchGroupedData();
        } else {
          fetchData();
        }
        setMessage({ type: "success", text: "Record updated successfully" });
      } else {
        setMessage({ type: "error", text: json.message || "Update failed" });
      }
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Update failed" });
    } finally {
      setEditSaving(false);
    }
  };

  // ---------- Delete ----------
  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this record?")) return;
    try {
      setDeletingId(id);
      const res = await fetch(`/api/survey/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        if (viewMode === "TEAMS") {
          fetchGlobalSurveyData();
        } else {
          if (viewLayout === "DATE_GROUPED") {
            fetchGroupedData();
          } else {
            fetchData();
          }
          fetchCategoryCounts();
        }
        setMessage({ type: "success", text: "Record deleted successfully" });
      } else {
        setMessage({ type: "error", text: json.message || "Delete failed" });
      }
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Delete failed" });
    } finally {
      setDeletingId(null);
    }
  };

  // ---------- Bulk Selection & Delete ----------
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    const activeItems = viewMode === "TEAMS" ? globalItems : items;
    const visibleIds = activeItems.map((i) => i._id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const toggleSelectGroup = (groupItems: SurveyItem[]) => {
    const groupIds = groupItems.map((i) => i._id);
    const allSelected =
      groupIds.length > 0 && groupIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        groupIds.forEach((id) => next.delete(id));
      } else {
        groupIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    if (
      !confirm(
        `Are you sure you want to permanently delete ${count} selected survey record${
          count > 1 ? "s" : ""
        }? This cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setBulkDeleting(true);
      const res = await fetch("/api/survey/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      const json = await res.json();
      if (json.success) {
        setSelectedIds(new Set());
        if (viewMode === "TEAMS") {
          fetchGlobalSurveyData();
        } else {
          if (viewLayout === "DATE_GROUPED") {
            fetchGroupedData();
          } else {
            fetchData();
          }
          fetchCategoryCounts();
        }
        setMessage({
          type: "success",
          text:
            json.message ||
            `Successfully deleted ${count} survey record${
              count > 1 ? "s" : ""
            }`,
        });
      } else {
        setMessage({
          type: "error",
          text: json.message || "Bulk delete failed",
        });
      }
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err?.message || "Bulk delete failed",
      });
    } finally {
      setBulkDeleting(false);
    }
  };

  const updateDataField = (key: string, value: string) => {
    setEditForm((prev) => ({
      ...prev,
      data: { ...(prev.data || {}), [key]: value },
    }));
  };

  const addDataField = () => {
    const key = prompt("Enter field name:");
    if (!key?.trim()) return;
    updateDataField(key.trim(), "");
  };

  const removeDataField = (key: string) => {
    setEditForm((prev) => {
      const next = { ...(prev.data || {}) };
      delete next[key];
      return { ...prev, data: next };
    });
  };

  // ---------- Record Card ----------
  const renderRecordCard = (item: SurveyItem, indented = false) => {
    const isSelected = selectedIds.has(item._id);
    const hasHeader =
      item.accountType || item.projectNo || item.description;
    const hasMeta =
      item.pid || item.supplierId || item.country || item.ip || item.status;
    const creatorObj =
      item.createdBy && typeof item.createdBy === "object"
        ? item.createdBy
        : null;

    return (
      <div
        key={item._id}
        className={`px-4 py-4 transition-colors ${
          isSelected
            ? "bg-blue-50/80 border-l-4 border-l-blue-600 pl-3"
            : indented
            ? "pl-16 bg-gray-50/50 hover:bg-gray-50"
            : "hover:bg-gray-50"
        }`}
      >
        <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => toggleSelect(item._id)}
              className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer shrink-0"
              aria-label={`Select survey record ${item._id}`}
            />
            <span
              className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                CATEGORY_BADGE_CLASS[item.category]
              }`}
            >
              {item.category}
            </span>
            {creatorObj && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/70"
                title={creatorObj.email || creatorObj.name}
              >
                <User className="w-3 h-3" />
                {creatorObj.name || creatorObj.email}
              </span>
            )}
            {hasHeader && (
              <span className="text-sm font-medium text-gray-800">
                {[item.accountType, item.projectNo]
                  .filter(Boolean)
                  .join(" ")}
                {item.description ? ` - ${item.description}` : ""}
                {item.panelCode ? ` || ${item.panelCode}` : ""}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">
              {viewMode === "TEAMS"
                ? new Date(item.createdAt).toLocaleString("en-US", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : new Date(item.createdAt).toLocaleTimeString("en-US", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
            </span>
            <button
              onClick={() => openEdit(item)}
              className="p-1.5 rounded hover:bg-blue-50 text-blue-600"
              title="Edit"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleDelete(item._id)}
              disabled={deletingId === item._id}
              className="p-1.5 rounded hover:bg-red-50 text-red-600 disabled:opacity-50"
              title="Delete"
            >
              {deletingId === item._id ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {Object.keys(item.data).length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {Object.entries(item.data).map(([k, v]) => (
              <span
                key={k}
                className="text-xs bg-gray-100 px-1.5 py-0.5 rounded"
              >
                <span className="text-gray-500">{k}:</span> {v}
              </span>
            ))}
          </div>
        )}

        {hasMeta && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 border-t border-gray-100 pt-2">
            {item.pid && (
              <span>
                <span className="text-gray-400">PID:</span> {item.pid}
              </span>
            )}
            {item.supplierId && (
              <span>
                <span className="text-gray-400">Supplier:</span>{" "}
                {item.supplierId}
              </span>
            )}
            {item.country && (
              <span>
                <span className="text-gray-400">Location:</span>{" "}
                {item.country}
              </span>
            )}
            {item.ip && (
              <span>
                <span className="text-gray-400">IP:</span> {item.ip}
              </span>
            )}
            {item.status && (
              <span>
                <span className="text-gray-400">Status:</span> {item.status}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  // ---------- Render ----------
  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h4 className="text-2xl font-bold text-gray-900">
            Survey Data Management
          </h4>
          <p className="text-gray-500 mt-1">
            Admin view • Manage survey data by Team
          </p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setWorkReportMode("weekly")}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Weekly Report
          </button>
          <button
            onClick={() => setWorkReportMode("monthly")}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Monthly Report
          </button>
          <button
            onClick={() => setShowMonthlySubmissionModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium shadow-xs transition"
            title="Download Monthly Submission Report (S.no., TNX Project ID, Study Type, parents id, child id, respondents id, status, count, note)"
          >
            <Download className="w-4 h-4" />
            Monthly Submissions
          </button>
          {viewMode === "PERSON_DATA" && (
            <>
              {selectedIds.size > 0 && (
                <button
                  onClick={handleBulkDelete}
                  disabled={bulkDeleting}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white rounded-lg disabled:opacity-50 text-sm font-semibold shadow-sm transition"
                >
                  {bulkDeleting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  Delete Selected ({selectedIds.size})
                </button>
              )}
              <button
                onClick={handleExport}
                disabled={exporting || total === 0}
                className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg disabled:opacity-50 text-sm"
              >
                {exporting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Download Excel
              </button>
            </>
          )}
        </div>
      </div>

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <button
          onClick={goBackToTeams}
          className="hover:text-blue-600 font-medium"
        >
          Teams
        </button>
        {selectedTeam && (
          <>
            <ChevronRight className="w-4 h-4" />
            <button
              onClick={goBackToMembers}
              className="hover:text-blue-600 font-medium"
            >
              {selectedTeam.name}
            </button>
          </>
        )}
        {selectedPerson && (
          <>
            <ChevronRight className="w-4 h-4" />
            <span className="text-gray-900 font-medium">
              {selectedPerson.name}
            </span>
          </>
        )}
      </div>

      {message && (
        <div
          className={`p-3 rounded-lg text-sm ${message.type === "success"
              ? "bg-green-50 text-green-800"
              : "bg-red-50 text-red-800"
            }`}
        >
          {message.text}
        </div>
      )}

      {/* ===================== VIEW: TEAMS LIST ===================== */}
      {viewMode === "TEAMS" && (
        <div className="space-y-6">
          {/* Global Search Survey Data + Download */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b bg-gray-50/70 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h5 className="text-sm font-semibold text-gray-900">
                    Search Survey Data
                  </h5>
                  <p className="text-xs text-gray-500">
                    Search across all teams by PID, Project ID, Respondent ID, Country, or User and download Excel
                  </p>
                </div>
                {hasGlobalFilters && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 self-start sm:self-auto">
                    {globalTotal} submission{globalTotal !== 1 ? "s" : ""} ({globalRowTotal} row{globalRowTotal !== 1 ? "s" : ""})
                  </span>
                )}
              </div>

              <div className="flex flex-col lg:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search survey data (PID, TNX Project ID, Respondent ID, Country, User...)"
                    value={globalSearchInput}
                    onChange={(e) => setGlobalSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        setGlobalPage(1);
                        setGlobalSearch(globalSearchInput);
                      }
                    }}
                    className="w-full pl-9 pr-8 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500"
                  />
                  {globalSearchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setGlobalSearchInput("");
                        setGlobalSearch("");
                        setGlobalPage(1);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      title="Clear search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <select
                  value={globalCategory}
                  onChange={(e) => {
                    setGlobalCategory(e.target.value as SurveyCategory | "ALL");
                    setGlobalPage(1);
                  }}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500"
                  aria-label="Filter category"
                >
                  <option value="ALL">All Categories</option>
                  <option value="B2B">B2B</option>
                  <option value="B2H">B2H</option>
                  <option value="B2C">B2C</option>
                </select>

                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={globalDateFrom}
                    max={globalDateTo || undefined}
                    onChange={(e) => {
                      setGlobalDateFrom(e.target.value);
                      setGlobalPage(1);
                    }}
                    title="From date"
                    className="border border-gray-300 rounded-lg px-2.5 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-xs text-gray-400">to</span>
                  <input
                    type="date"
                    value={globalDateTo}
                    min={globalDateFrom || undefined}
                    onChange={(e) => {
                      setGlobalDateTo(e.target.value);
                      setGlobalPage(1);
                    }}
                    title="To date"
                    className="border border-gray-300 rounded-lg px-2.5 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setGlobalPage(1);
                      setGlobalSearch(globalSearchInput);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition"
                  >
                    <Search className="w-4 h-4" />
                    Search
                  </button>

                  {hasGlobalFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setGlobalSearchInput("");
                        setGlobalSearch("");
                        setGlobalCategory("ALL");
                        setGlobalDateFrom("");
                        setGlobalDateTo("");
                        setGlobalPage(1);
                        setSelectedIds(new Set());
                      }}
                      className="px-3 py-2 border border-gray-300 rounded-lg bg-white hover:bg-gray-100 text-sm text-gray-600"
                    >
                      Clear
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleGlobalExport}
                    disabled={
                      globalExporting ||
                      (hasGlobalFilters && !globalLoading && globalItems.length === 0)
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg disabled:opacity-50 text-sm font-medium transition whitespace-nowrap"
                    title="Download Excel for searched/filtered survey data across all teams"
                  >
                    {globalExporting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    Download Excel
                  </button>
                </div>
              </div>
            </div>

            {hasGlobalFilters && (
              <div>
                {globalItems.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 bg-slate-50 border-b border-gray-200">
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-gray-700">
                        <input
                          type="checkbox"
                          checked={
                            globalItems.length > 0 &&
                            globalItems.every((i) => selectedIds.has(i._id))
                          }
                          ref={(el) => {
                            if (el) {
                              const some = globalItems.some((i) =>
                                selectedIds.has(i._id)
                              );
                              const all = globalItems.every((i) =>
                                selectedIds.has(i._id)
                              );
                              el.indeterminate = some && !all;
                            }
                          }}
                          onChange={toggleSelectAllVisible}
                          className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
                        />
                        <span>
                          {globalItems.every((i) => selectedIds.has(i._id))
                            ? "Deselect all visible"
                            : `Select all visible (${globalItems.length})`}
                        </span>
                      </label>
                      {selectedIds.size > 0 && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                          {selectedIds.size} selected
                        </span>
                      )}
                    </div>

                    {selectedIds.size > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={clearSelection}
                          className="px-2.5 py-1 text-xs text-gray-600 hover:text-gray-900 border border-gray-300 rounded hover:bg-white transition"
                        >
                          Clear selection
                        </button>
                        <button
                          type="button"
                          onClick={handleBulkDelete}
                          disabled={bulkDeleting}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-semibold shadow-sm transition disabled:opacity-50"
                        >
                          {bulkDeleting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                          Delete Selected ({selectedIds.size})
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {globalLoading ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
                  </div>
                ) : globalItems.length === 0 ? (
                  <div className="text-center py-10 text-sm text-gray-500">
                    No matching survey data found
                  </div>
                ) : (
                  <>
                    <div className="divide-y divide-gray-100">
                      {globalItems.map((item) => renderRecordCard(item))}
                    </div>

                    {globalTotalPages > 1 && (
                      <div className="flex items-center justify-between px-4 py-3 border-t bg-gray-50/50">
                        <p className="text-sm text-gray-500">
                          Page {globalPage} of {globalTotalPages} ({globalRowTotal} records, {globalTotal} total count)
                        </p>
                        <div className="flex gap-2">
                          <button
                            disabled={globalPage === 1}
                            onClick={() => {
                              setGlobalPage((p) => p - 1);
                              setSelectedIds(new Set());
                            }}
                            className="px-3 py-1 border rounded bg-white disabled:opacity-40 text-sm"
                          >
                            Previous
                          </button>
                          <button
                            disabled={globalPage === globalTotalPages}
                            onClick={() => {
                              setGlobalPage((p) => p + 1);
                              setSelectedIds(new Set());
                            }}
                            className="px-3 py-1 border rounded bg-white disabled:opacity-40 text-sm"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Teams List */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search teams..."
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <button
                onClick={fetchTeams}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm"
              >
                Refresh
              </button>
            </div>

            {teamsLoading ? (
              <div className="flex justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              </div>
            ) : filteredTeams.length === 0 ? (
              <div className="text-center py-20 text-gray-500">
                No teams found
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {filteredTeams.map((team) => (
                  <button
                    key={team._id}
                    onClick={() => openTeam(team)}
                    className="w-full text-left px-5 py-4 hover:bg-blue-50 transition flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-900 truncate">
                          {team.name}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Lead: {team.teamLead?.name || "—"} •{" "}
                          {team.members.length} member
                          {team.members.length !== 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-gray-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== VIEW: TEAM MEMBERS ===================== */}
      {viewMode === "TEAM_MEMBERS" && selectedTeam && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 bg-gray-50 border-b flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">
                {selectedTeam.name}
              </h2>
              <p className="text-sm text-gray-500">
                {selectedTeam.description || "No description"}
              </p>
            </div>
            <button
              onClick={goBackToTeams}
              className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-800"
            >
              <ArrowLeft className="w-4 h-4" />
              All Teams
            </button>
          </div>

          {peopleLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : teamPeople.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              No members in this team
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {teamPeople.map((person) => (
                <button
                  key={person._id}
                  onClick={() => openPerson(person)}
                  className="w-full text-left px-5 py-4 hover:bg-blue-50 transition flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 ${person.role === "team-lead"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-indigo-100 text-indigo-700"
                        }`}
                    >
                      {(person.name || "U").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 truncate">
                        {person.name}
                        {person.role === "team-lead" && (
                          <span className="ml-2 text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">
                            Team Lead
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {person.email}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-bold text-blue-600">
                      {person.totalRecords}
                    </p>
                    <p className="text-xs text-gray-400">records</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================== VIEW: PERSON DATA ===================== */}
      {viewMode === "PERSON_DATA" && selectedPerson && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 bg-gray-50 border-b flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={goBackToMembers}
                className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-800"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <div>
                <p className="font-semibold text-gray-900">
                  {selectedPerson.name}
                </p>
                <p className="text-xs text-gray-500">
                  {selectedPerson.email} • {selectedPerson.totalRecords} records
                  {selectedTeam && ` • ${selectedTeam.name}`}
                </p>
              </div>
            </div>
          </div>

          {/* Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
            <div className="bg-white rounded-lg p-3 border border-blue-100">
              <p className="text-xs text-gray-500">Total Records</p>
              <p className="text-xl font-bold text-blue-700">{total}</p>
            </div>
            <div className="bg-white rounded-lg p-3 border border-emerald-100">
              <p className="text-xs text-gray-500">Active Days</p>
              <p className="text-xl font-bold text-emerald-700">
                {dateGroups.length}
              </p>
            </div>
            <div className="bg-white rounded-lg p-3 border border-purple-100">
              <p className="text-xs text-gray-500">Today</p>
              <p className="text-xl font-bold text-purple-700">
                {dateGroups.find((g) => g.dayLabel === "Today")?.totalSubmit || 0}
              </p>
            </div>
            <div className="bg-white rounded-lg p-3 border border-amber-100">
              <p className="text-xs text-gray-500">Avg / Day</p>
              <p className="text-xl font-bold text-amber-700">
                {dateGroups.length
                  ? Math.round(total / dateGroups.length)
                  : 0}
              </p>
            </div>
          </div>

          {/* Category Tabs with counts */}
          <div className="flex border-b border-gray-200 overflow-x-auto">
            {(["ALL", "B2B", "B2H", "B2C"] as const).map((tab) => {
              const isActive = activeTab === tab;
              const count = categoryCounts[tab] ?? 0;

              return (
                <button
                  key={tab}
                  onClick={() => {
                    setActiveTab(tab);
                    setPage(1);
                  }}
                  className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${isActive
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                >
                  <span>{tab}</span>
                  <span
                    className={`inline-flex items-center justify-center min-w-[24px] h-5 px-1.5 rounded-full text-[11px] font-semibold ${isActive
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-600"
                      }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search + Sort + Layout toggle */}
          {/* Search + Date Range + Sort + Layout */}
          <div className="p-4 space-y-3 border-b border-gray-100">

            <div className="flex flex-col sm:flex-row gap-3">

              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />

                <input
                  type="text"
                  placeholder="Search PID, project, country..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* From Date */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-gray-500 whitespace-nowrap">
                  From
                </label>

                <input
                  type="date"
                  value={dateFrom}
                  max={dateTo || undefined}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* To Date */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-gray-500 whitespace-nowrap">
                  To
                </label>

                <input
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Clear Date */}
              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom("");
                    setDateTo("");
                    setPage(1);
                  }}
                  className="px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 text-gray-600 whitespace-nowrap"
                >
                  Clear Date
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">

              {/* Flat sorting */}
              {viewLayout === "FLAT" && (
                <div className="flex gap-2">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="createdAt">Created Date</option>
                    <option value="updatedAt">Updated Date</option>
                    <option value="category">Category</option>
                  </select>

                  <select
                    value={sortOrder}
                    onChange={(e) =>
                      setSortOrder(e.target.value as "asc" | "desc")
                    }
                    className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="desc">Newest first</option>
                    <option value="asc">Oldest first</option>
                  </select>
                </div>
              )}

              {/* Layout toggle */}
              <div className="inline-flex rounded-lg border border-gray-300 overflow-hidden self-start">
                <button
                  onClick={() => setViewLayout("DATE_GROUPED")}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition ${viewLayout === "DATE_GROUPED"
                      ? "bg-blue-600 text-white"
                      : "bg-white text-gray-600 hover:bg-gray-50"
                    }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  By Date
                </button>

                <button
                  onClick={() => setViewLayout("FLAT")}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition ${viewLayout === "FLAT"
                      ? "bg-blue-600 text-white"
                      : "bg-white text-gray-600 hover:bg-gray-50"
                    }`}
                >
                  <List className="w-3.5 h-3.5" />
                  Flat List
                </button>
              </div>

            </div>

          {/* </div> */}
          {/* <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search PID, project, country..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div> */}

          {/* {viewLayout === "FLAT" && (
            <div className="flex gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="createdAt">Created Date</option>
                <option value="updatedAt">Updated Date</option>
                <option value="category">Category</option>
              </select>
              <select
                value={sortOrder}
                onChange={(e) =>
                  setSortOrder(e.target.value as "asc" | "desc")
                }
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="desc">Newest first</option>
                <option value="asc">Oldest first</option>
              </select>
            </div>
          )} */}

          {/* Layout toggle */}
          {/* <div className="inline-flex rounded-lg border border-gray-300 overflow-hidden self-start">
            <button
              onClick={() => setViewLayout("DATE_GROUPED")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition ${viewLayout === "DATE_GROUPED"
                  ? "bg-blue-600 text-white"
                  : "bg-white text-gray-600 hover:bg-gray-50"
                }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              By Date
            </button>
            <button
              onClick={() => setViewLayout("FLAT")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition ${viewLayout === "FLAT"
                  ? "bg-blue-600 text-white"
                  : "bg-white text-gray-600 hover:bg-gray-50"
                }`}
            >
              <List className="w-3.5 h-3.5" />
              Flat List
            </button>
          </div> */}
        </div>

          {/* Selection and Bulk Action Bar */}
          {items.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-slate-50 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={
                      items.length > 0 &&
                      items.every((i) => selectedIds.has(i._id))
                    }
                    ref={(el) => {
                      if (el) {
                        const some = items.some((i) => selectedIds.has(i._id));
                        const all = items.every((i) => selectedIds.has(i._id));
                        el.indeterminate = some && !all;
                      }
                    }}
                    onChange={toggleSelectAllVisible}
                    className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
                  />
                  <span>
                    {items.length > 0 && items.every((i) => selectedIds.has(i._id))
                      ? "Deselect all visible"
                      : `Select all visible (${items.length})`}
                  </span>
                </label>

                {selectedIds.size > 0 && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                    {selectedIds.size} selected
                  </span>
                )}
              </div>

              {selectedIds.size > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="px-2.5 py-1 text-xs text-gray-600 hover:text-gray-900 border border-gray-300 rounded hover:bg-white transition"
                  >
                    Clear selection
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkDelete}
                    disabled={bulkDeleting}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-semibold shadow-sm transition disabled:opacity-50"
                  >
                    {bulkDeleting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    Delete Selected ({selectedIds.size})
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Records */}
      <div>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            No records found
          </div>
        ) : viewLayout === "DATE_GROUPED" ? (
          <div className="divide-y divide-gray-100">
            {dateGroups.map((group) => {
              const isOpen = expandedDates.has(group.date);
              const groupIds = group.items.map((i) => i._id);
              const isGroupAllSelected =
                groupIds.length > 0 &&
                groupIds.every((id) => selectedIds.has(id));
              const isGroupSomeSelected =
                groupIds.some((id) => selectedIds.has(id)) &&
                !isGroupAllSelected;

              return (
                <div key={group.date}>
                  <div
                    onClick={() => toggleDate(group.date)}
                    className="w-full text-left px-5 py-4 hover:bg-blue-50 transition flex items-center justify-between gap-4 cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center justify-center p-0.5"
                        title={
                          isGroupAllSelected
                            ? `Deselect all ${group.items.length} records in ${group.dayLabel}`
                            : `Select all ${group.items.length} records in ${group.dayLabel}`
                        }
                      >
                        <input
                          type="checkbox"
                          checked={isGroupAllSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = isGroupSomeSelected;
                          }}
                          onChange={() => toggleSelectGroup(group.items)}
                          className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer shrink-0"
                          aria-label={`Select all records for ${group.dayLabel}`}
                        />
                      </div>
                      <div
                        className={`w-11 h-11 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${group.dayLabel === "Today"
                            ? "bg-emerald-100 text-emerald-700"
                            : group.dayLabel === "Yesterday"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-indigo-100 text-indigo-700"
                          }`}
                      >
                        {group.totalSubmit}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">
                          {group.dayLabel}
                          <span className="ml-2 text-xs font-normal text-gray-500">
                            • {selectedPerson.name}
                          </span>
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {group.totalSubmit} submission
                          {group.totalSubmit !== 1 ? "s" : ""}
                          {selectedTeam && (
                            <span className="ml-1">
                              • {selectedTeam.name}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold">
                        {group.totalSubmit}
                      </span>
                      <ChevronRight
                        className={`w-5 h-5 text-gray-400 transition-transform ${isOpen ? "rotate-90" : ""
                          }`}
                      />
                    </div>
                  </div>

                  {isOpen && (
                    <div className="bg-gray-50 border-t border-gray-100 divide-y divide-gray-100">
                      {group.items.map((item) =>
                        renderRecordCard(item, true)
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {items.map((item) => renderRecordCard(item))}
          </div>
        )}
      </div>

      {/* Pagination (only in FLAT mode) */}
      {viewLayout === "FLAT" && totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t">
          <p className="text-sm text-gray-500">
            Page {page} of {totalPages} ({total} records)
          </p>
          <div className="flex gap-2">
            <button
              disabled={page === 1}
              onClick={() => {
                setPage((p) => p - 1);
                setSelectedIds(new Set());
              }}
              className="px-3 py-1 border rounded disabled:opacity-40 text-sm"
            >
              Previous
            </button>
            <button
              disabled={page === totalPages}
              onClick={() => {
                setPage((p) => p + 1);
                setSelectedIds(new Set());
              }}
              className="px-3 py-1 border rounded disabled:opacity-40 text-sm"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

{/* ===================== EDIT MODAL ===================== */ }
{
  editingItem && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h3 className="text-lg font-semibold">Edit Survey Record</h3>
          <button
            onClick={() => setEditingItem(null)}
            className="p-1 rounded hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Category
            </label>
            <select
              value={editForm.category || "B2C"}
              onChange={(e) =>
                setEditForm((p) => ({
                  ...p,
                  category: e.target.value as SurveyCategory,
                }))
              }
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="B2B">B2B</option>
              <option value="B2H">B2H</option>
              <option value="B2C">B2C</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { key: "accountType", label: "Account Type" },
              { key: "projectNo", label: "Project No" },
              { key: "panelCode", label: "Panel Code" },
              { key: "description", label: "Description" },
              { key: "pid", label: "PID" },
              { key: "supplierId", label: "Supplier ID" },
              { key: "country", label: "Country / Location" },
              { key: "ip", label: "IP" },
              { key: "status", label: "Status" },
            ].map(({ key, label }) => (
              <div key={key}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {label}
                </label>
                <input
                  type="text"
                  value={(editForm as any)[key] || ""}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, [key]: e.target.value }))
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">
                Survey Data Fields
              </label>
              <button
                type="button"
                onClick={addDataField}
                className="text-xs text-blue-600 hover:underline"
              >
                + Add field
              </button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {Object.entries(editForm.data || {}).map(([k, v]) => (
                <div key={k} className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={k}
                    disabled
                    className="w-1/3 border border-gray-200 rounded px-2 py-1.5 text-sm bg-gray-50"
                  />
                  <input
                    type="text"
                    value={v}
                    onChange={(e) =>
                      updateDataField(k, e.target.value)
                    }
                    className="flex-1 border border-gray-300 rounded px-2 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => removeDataField(k)}
                    className="p-1 text-red-500 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 px-6 py-4 border-t bg-gray-50">
          <button
            onClick={() => setEditingItem(null)}
            className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-100"
          >
            Cancel
          </button>
          <button
            onClick={handleEditSave}
            disabled={editSaving}
            className="inline-flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm disabled:opacity-50"
          >
            {editSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Save Changes
          </button>
        </div>
      </div>
    </div>
  )
}

      <MonthlySubmissionModal
        isOpen={showMonthlySubmissionModal}
        onClose={() => setShowMonthlySubmissionModal(false)}
        teamId={selectedTeam?._id}
        userId={selectedPerson?._id}
        userName={selectedPerson?.name}
        availableUsers={
          viewMode === "PERSON_DATA"
            ? undefined
            : viewMode === "TEAM_MEMBERS"
            ? teamPeople.map((p) => ({
                _id: p._id,
                name: p.name,
                email: p.email,
                role: p.role,
              }))
            : undefined
        }
      />

      <WorkReportModal
        isOpen={workReportMode !== null}
        onClose={() => setWorkReportMode(null)}
        initialMode={workReportMode || "weekly"}
        teamId={selectedTeam?._id}
      />
    </div >
  );
}