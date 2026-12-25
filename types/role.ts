

export type UserRole =
  | "survey-tester"
  | "team-lead"
  | "senior-teamlead"
  | "data-quality-analyst"
  | "hr"
  | "admin"
  | "super-admin";

export const ROLE_REDIRECT: Record<UserRole, string> = {
  "super-admin": "/super-admin/companies",
  admin: "/admin/survey-data",
  hr: "/hr/survey-data",
  "team-lead": "/team-lead/survey-data",
  "senior-teamlead": "/senior-teamlead/survey-data",
  "data-quality-analyst": "/data-quality-analyst/survey-data",
  "survey-tester": "/survey-tester/survey-data",
};

export function isRouteAllowedForRole(pathname: string, role: UserRole): boolean {
  if (role === "super-admin") {
    return true;
  }
  if (pathname === "/super-admin" || pathname.startsWith("/super-admin/")) {
    return false;
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return role === "admin";
  }
  if (pathname === "/hr" || pathname.startsWith("/hr/")) {
    return role === "hr" || role === "admin";
  }
  if (pathname === "/team-lead" || pathname.startsWith("/team-lead/")) {
    return role === "team-lead" || role === "admin";
  }
  if (pathname === "/senior-teamlead" || pathname.startsWith("/senior-teamlead/")) {
    return role === "senior-teamlead" || role === "admin";
  }
  if (pathname === "/data-quality-analyst" || pathname.startsWith("/data-quality-analyst/")) {
    return role === "data-quality-analyst" || role === "admin";
  }
  if (pathname === "/survey-tester" || pathname.startsWith("/survey-tester/")) {
    return role === "survey-tester" || role === "admin";
  }
  return true;
}

export interface SidebarItem {
  label: string;
  path: string;
  icon?: string; // lucide-react icon name
  roles: UserRole[];
}



export const SIDEBAR_ITEMS: SidebarItem[] = [
  // =========================================================
  // SUPER ADMIN
  // =========================================================

  {
    label: "Manage Companies",
    path: "/super-admin/companies",
    icon: "Building2",
    roles: ["super-admin"],
  },
  {
    label: "All Users",
    path: "/super-admin/users",
    icon: "UsersRound",
    roles: ["super-admin"],
  },
  {
    label: "Deleted Users",
    path: "/admin/deleted-users",
    icon: "UserX",
    roles: ["super-admin"],
  },
  {
    label: "Manage Teams",
    path: "/admin/teams",
    icon: "Network",
    roles: ["super-admin"],
  },
  {
    label: "Survey Data",
    path: "/admin/survey-data",
    icon: "Database",
    roles: ["super-admin"],
  },
  {
    label: "Survey Targets",
    path: "/admin/survey-target",
    icon: "Target",
    roles: ["super-admin"],
  },
  {
    label: "Survey Performance",
    path: "/admin/survey-performance",
    icon: "BarChart3",
    roles: ["super-admin"],
  },
  {
    label: "Attendance Dashboard",
    path: "/admin/attendance/dashboard",
    icon: "CalendarCog",
    roles: ["super-admin"],
  },
  {
    label: "Manage Attendance",
    path: "/admin/attendance",
    icon: "CalendarCheck",
    roles: ["super-admin"],
  },
  {
    label: "Office Off Manage",
    path: "/admin/office-off",
    icon: "CalendarOff",
    roles: ["super-admin"],
  },
  {
    label: "IP Whitelist",
    path: "/admin/ip-whitelist",
    icon: "ShieldCheck",
    roles: ["super-admin"],
  },
  {
    label: "Audit Logs",
    path: "/admin/audit-logs",
    icon: "ScrollText",
    roles: ["super-admin"],
  },
  {
    label: "My Profile",
    path: "/admin/profile",
    icon: "UserCircle",
    roles: ["super-admin"],
  },

  // =========================================================
  // SURVEY TESTER
  // =========================================================

  {
    label: "Attendance",
    path: "/survey-tester/attendence",
    icon: "CalendarCheck",
    roles: ["survey-tester"],
  },
  {
    label: "Request Missing Attendance",
    path: "/survey-tester/missing-attendence",
    icon: "CalendarPlus",
    roles: ["survey-tester"],
  },
  {
    label: "Manage Leave",
    path: "/survey-tester/leave-management/",
    icon: "FileText",
    roles: ["survey-tester"],
  },
  {
    label: "Surveys Data",
    path: "/survey-tester/survey-data",
    icon: "Database",
    roles: ["survey-tester"],
  },
  {
    label: "Survey Data Performance",
    path: "/survey-tester/survey-performance",
    icon: "BarChart3",
    roles: ["survey-tester"],
  },
  {
    label: "OE Submit Panel",
    path: "/survey-tester/oe",
    icon: "Send",
    roles: ["survey-tester"],
  },
  {
    label: "OE Result Panel",
    path: "/survey-tester/oe/results",
    icon: "Trophy",
    roles: ["survey-tester"],
  },
  {
    label: "OE Performance",
    path: "/survey-tester/oe/oe-performance",
    icon: "ChartNoAxesCombined",
    roles: ["survey-tester"],
  },

  // =========================================================
  // TEAM LEAD
  // =========================================================

  {
    label: "Attendance",
    path: "/team-lead/attendence",
    icon: "CalendarCheck",
    roles: ["team-lead"],
  },
  {
    label: "Request Missing Attendance",
    path: "/team-lead/missing-attendence",
    icon: "CalendarPlus",
    roles: ["team-lead"],
  },
  {
    label: "Manage Leave",
    path: "/team-lead/leave-management/",
    icon: "FileText",
    roles: ["team-lead"],
  },
  {
    label: "Manage Leave Approval",
    path: "/team-lead/leave-management/approvals",
    icon: "FileCheck",
    roles: ["team-lead"],
  },
  {
    label: "Manage Team Attendance",
    path: "/team-lead/manage-attendance",
    icon: "CalendarCog",
    roles: ["team-lead"],
  },
  {
    label: "Team Surveys Data",
    path: "/team-lead/survey-data",
    icon: "Users",
    roles: ["team-lead"],
  },
  {
    label: "Team-Member Survey-Performance",
    path: "/team-lead/survey-performance",
    icon: "BarChart3",
    roles: ["team-lead"],
  },
    {
    label: "OE Submit Panel",
    path: "/team-lead/oe",
    icon: "Send",
    roles: ["team-lead"],
  },
  {
    label: "OE Result Panel",
    path: "/team-lead/oe/results",
    icon: "Trophy",
    roles: ["team-lead"],
  },
  {
    label: "OE DQA Panel",
    path: "/team-lead/oe/dqa",
    icon: "BadgeCheck",
    roles: ["team-lead"],
  },
  {
    label: "OE Performance",
    path: "/team-lead/oe/oe-performance",
    icon: "ChartNoAxesCombined",
    roles: ["team-lead"],
  },
  {
    label: "OE Submissions Date Wise",
    path: "/team-lead/oe/OESubmissionsByDate",
    icon: "CalendarDays",
    roles: ["team-lead"],
  },

  // =========================================================
  // SENIOR TEAM LEAD
  // =========================================================

  {
    label: "Attendance",
    path: "/senior-teamlead/attendence",
    icon: "CalendarCheck",
    roles: ["senior-teamlead"],
  },
  {
    label: "Manage Team Attendance",
    path: "/senior-teamlead/attendance",
    icon: "CalendarCog",
    roles: ["senior-teamlead"],
  },
  {
    label: "Request Missing Attendance",
    path: "/senior-teamlead/missing-attendence",
    icon: "CalendarPlus",
    roles: ["senior-teamlead"],
  },
  {
    label: "Manage Leave",
    path: "/senior-teamlead/leave-management/",
    icon: "FileText",
    roles: ["senior-teamlead"],
  },
  {
    label: "Manage Leave Approval",
    path: "/senior-teamlead/leave-management/approvals",
    icon: "FileCheck",
    roles: ["senior-teamlead"],
  },

    {
    label: "Manage Survey Performance",
    path: "/senior-teamlead/survey-performance",
    icon: "Database",
    roles: ["senior-teamlead"],
  },
  {
    label: "Team Surveys Data",
    path: "/senior-teamlead/survey-data",
    icon: "Users",
    roles: ["senior-teamlead"],
  },
  {
    label: "Survey Target",
    path: "/senior-teamlead/survey-target",
    icon: "Target",
    roles: ["senior-teamlead"],
  },
  {
    label: "Manage Teams",
    path: "/senior-teamlead/teams",
    icon: "Network",
    roles: ["senior-teamlead"],
  },
  {
    label: "OE DQA Panel",
    path: "/senior-teamlead/oe/dqa",
    icon: "BadgeCheck",
    roles: ["senior-teamlead"],
  },
  {
    label: "OE Performance",
    path: "/senior-teamlead/oe/oe-performance",
    icon: "ChartNoAxesCombined",
    roles: ["senior-teamlead"],
  },
  {
    label: "IP Whitelist",
    path: "/senior-teamlead/ip-whitelist",
    icon: "ShieldCheck",
    roles: ["senior-teamlead"],
  },
  {
    label: "My Profile",
    path: "/senior-teamlead/profile",
    icon: "UserCircle",
    roles: ["senior-teamlead"],
  },

  // =========================================================
  // DATA QUALITY ANALYST
  // =========================================================

  {
    label: "Attendance",
    path: "/data-quality-analyst/attendence",
    icon: "CalendarCheck",
    roles: ["data-quality-analyst"],
  },
         {
    label: " Attendance Dashboard",
    path: "/data-quality-analyst/attendance/dashboard",
    icon: "CalendarCog",
    roles: ["data-quality-analyst"],
  },
  {
    label: "Manage Team Attendance",
    path: "/data-quality-analyst/attendance",
    icon: "CalendarCog",
    roles: ["data-quality-analyst"],
  },
  {
    label: "Request Missing Attendance",
    path: "/data-quality-analyst/missing-attendence",
    icon: "CalendarPlus",
    roles: ["data-quality-analyst"],
  },
  {
    label: "Manage Leave",
    path: "/data-quality-analyst/leave-management/",
    icon: "FileText",
    roles: ["data-quality-analyst"],
  },
    {
    label: "Manage Survey Performance",
    path: "/data-quality-analyst/survey-performance",
    icon: "Database",
    roles: ["data-quality-analyst"],
  },
  {
    label: "Team Surveys Data",
    path: "/data-quality-analyst/survey-data",
    icon: "Users",
    roles: ["data-quality-analyst"],
  },
  {
    label: "Survey Target",
    path: "/data-quality-analyst/survey-target",
    icon: "Target",
    roles: ["data-quality-analyst"],
  },
  {
    label: "Manage Teams",
    path: "/data-quality-analyst/teams",
    icon: "Network",
    roles: ["data-quality-analyst"],
  },
    {
    label: "OE Submit Panel",
    path: "/data-quality-analyst/oe",
    icon: "Send",
    roles: ["data-quality-analyst"],
  },
  {
    label: "OE Result Panel",
    path: "/data-quality-analyst/oe/results",
    icon: "Trophy",
    roles: ["data-quality-analyst"],
  },
  {
    label: "OE DQA Panel",
    path: "/data-quality-analyst/oe/dqa",
    icon: "BadgeCheck",
    roles: ["data-quality-analyst"],
  },
  {
    label: "OE Performance",
    path: "/data-quality-analyst/oe/oe-performance",
    icon: "ChartNoAxesCombined",
    roles: ["data-quality-analyst"],
  },
  {
    label: "IP Whitelist",
    path: "/data-quality-analyst/ip-whitelist",
    icon: "ShieldCheck",
    roles: ["data-quality-analyst"],
  },
  {
    label: "My Profile",
    path: "/data-quality-analyst/profile",
    icon: "UserCircle",
    roles: ["data-quality-analyst"],
  },

  // =========================================================
  // HR
  // =========================================================
        {
    label: " Attendance Dashboard",
    path: "/hr/attendance/dashboard",
    icon: "CalendarCog",
    roles: ["hr"],
  },

  {
    label: "Attendance",
    path: "/hr/attendence",
    icon: "CalendarCheck",
    roles: ["hr"],
  },
  {
    label: "Request Missing Attendance",
    path: "/hr/missing-attendence",
    icon: "CalendarPlus",
    roles: ["hr"],
  },
  {
    label: "Manage Attendance",
    path: "/hr/attendance",
    icon: "CalendarCog",
    roles: ["hr"],
  },
  {
    label: "Manage Leave",
    path: "/hr/leave-management/",
    icon: "FileText",
    roles: ["hr"],
  },
  {
    label: "Manage Leave Approval",
    path: "/hr/leave-management/approvals",
    icon: "FileCheck",
    roles: ["hr"],
  },
  {
    label: "Manage Users",
    path: "/hr/users",
    icon: "UsersRound",
    roles: ["hr"],
  },
  {
    label: "Deleted Users",
    path: "/hr/deleted-users",
    icon: "UserX",
    roles: ["hr"],
  },
  {
    label: "Manage Teams",
    path: "/hr/teams",
    icon: "Network",
    roles: ["hr"],
  },
  {
    label: "Office Off Manage",
    path: "/hr/office-off",
    icon: "CalendarOff",
    roles: ["hr"],
  },
  {
    label: "Audit Logs",
    path: "/hr/audit-logs",
    icon: "ScrollText",
    roles: ["hr"],
  },
  {
    label: "My Profile",
    path: "/hr/profile",
    icon: "UserCircle",
    roles: ["hr"],
  },

  // =========================================================
  // ADMIN
  // =========================================================

  {
    label: "Manage Users",
    path: "/admin/users",
    icon: "UsersRound",
    roles: ["admin"],
  },
  {
    label: "Deleted Users",
    path: "/admin/deleted-users",
    icon: "UserX",
    roles: ["admin"],
  },
  {
    label: "Manage Teams",
    path: "/admin/teams",
    icon: "Network",
    roles: ["admin"],
  },
  {
    label: "Manage Leave",
    path: "/admin/leave-management/",
    icon: "FileText",
    roles: ["admin"],
  },
  {
    label: "Manage Leave Approval",
    path: "/admin/leave-management/approvals",
    icon: "FileCheck",
    roles: ["admin"],
  },

      {
    label: " Attendance Dashboard",
    path: "/admin/attendance/dashboard",
    icon: "CalendarCog",
    roles: ["admin"],
  },
  {
    label: "Manage Attendance",
    path: "/admin/attendance",
    icon: "CalendarCog",
    roles: ["admin"],
  },

  {
    label: "Manage Missing Attendance",
    path: "/admin/missing-attendence",
    icon: "CalendarPlus",
    roles: ["admin"],
  },
  {
    label: "Add Survey Target",
    path: "/admin/survey-target",
    icon: "Target",
    roles: ["admin"],
  },
   {
    label: "Manage Survey Performance",
    path: "/admin/survey-performance",
    icon: "Database",
    roles: ["admin"],
  },
  {
    label: "Manage Survey Data",
    path: "/admin/survey-data",
    icon: "Database",
    roles: ["admin"],
  },
  {
    label: "OE Submissions By Date",
    path: "/admin/oe/OESubmissionsByDate",
    icon: "CalendarDays",
    roles: ["admin"],
  },
  {
    label: "OE Submit Panel",
    path: "/admin/oe",
    icon: "Send",
    roles: ["admin"],
  },
  {
    label: "OE Result Panel",
    path: "/admin/oe/results",
    icon: "Trophy",
    roles: ["admin"],
  },
  {
    label: "OE DQA Panel",
    path: "/admin/oe/dqa",
    icon: "BadgeCheck",
    roles: ["admin"],
  },
  {
    label: "Office Off Manage",
    path: "/admin/office-off",
    icon: "CalendarOff",
    roles: ["admin"],
  },
  {
    label: "Audit Logs",
    path: "/admin/audit-logs",
    icon: "ScrollText",
    roles: ["admin"],
  },
  {
    label: "IP Whitelist",
    path: "/admin/ip-whitelist",
    icon: "ShieldCheck",
    roles: ["admin"],
  },
  {
    label: "My Profile",
    path: "/admin/profile",
    icon: "UserCircle",
    roles: ["admin"],
  },

  // =========================================================
  // SURVEY TESTER / TEAM LEAD / HR PROFILES
  // =========================================================

  {
    label: "My Profile",
    path: "/survey-tester/profile",
    icon: "UserCircle",
    roles: ["survey-tester"],
  },
  {
    label: "My Profile",
    path: "/team-lead/profile",
    icon: "UserCircle",
    roles: ["team-lead"],
  },
];

// export const SIDEBAR_ITEMS: SidebarItem[] = [
//   // =========================================================
//   // SURVEY TESTER
//   // =========================================================

//   {
//     label: "Attendance",
//     path: "/survey-tester/attendence",
//     icon: "CalendarCheck",
//     roles: ["survey-tester"],
//   },

//   {
//     label: "Request Missing Attendance",
//     path: "/survey-tester/missing-attendence",
//     icon: "CalendarPlus",
//     roles: ["survey-tester"],
//   },

//   {
//     label: "Manage leave",
//     path: "/survey-tester/leave-management/",
//     icon: "FileSpreadsheet",
//     roles: ["survey-tester"],
//   },


//   {
//     label: "Surveys Data",
//     path: "/survey-tester/survey-data",
//     icon: "FileSpreadsheet",
//     roles: ["survey-tester"],
//   },

//   {
//     label: "Survey Data Performance",
//     path: "/survey-tester/survey-performance",
//     icon: "ClipboardList",
//     roles: ["survey-tester"],
//   },

//   {
//     label: "OE Submit Panel",
//     path: "/survey-tester/oe",
//     icon: "ClipboardList",
//     roles: ["survey-tester"],
//   },

//   {
//     label: "OE Result Panel",
//     path: "/survey-tester/oe/results",
//     icon: "ClipboardList",
//     roles: ["survey-tester"],
//   },
//   {
//     label: "OE Performance",
//     path: "/survey-tester/oe/oe-performance",
//     icon: "ClipboardList",
//     roles: ["survey-tester"],
//   },



//   // =========================================================
//   // TEAM LEAD
//   // =========================================================
//   {
//     label: "Attendance",
//     path: "/team-lead/attendence",
//     icon: "CalendarCheck",
//     roles: ["team-lead"],
//   },

//   {
//     label: "Request Missing Attendance",
//     path: "/team-lead/missing-attendence",
//     icon: "CalendarPlus",
//     roles: ["team-lead"],
//   },

//   {
//     label: "Manage leave",
//     path: "/team-lead/leave-management/",
//     icon: "FileSpreadsheet",
//     roles: ["team-lead"],
//   },
//    {
//     label: "Manage leave Approval",
//     path: "/team-lead/leave-management/approvals",
//     icon: "FileSpreadsheet",
//     roles: ["team-lead"],
//   },



//   {
//     label: "Manage Team Attendance",
//     path: "/team-lead/manage-attendance",
//     icon: "CalendarPlus",
//     roles: ["team-lead"],
//   },

//   {
//     label: "Team Surveys Data",
//     path: "/team-lead/survey-data",
//     icon: "Users",
//     roles: ["team-lead"],
//   },


//   {
//     label: "Team-Member Survey-Performance",
//     path: "/team-lead/survey-performance",
//     icon: "CalendarPlus",
//     roles: ["team-lead"],
//   },




//   {
//     label: "OE DQA Panel",
//     path: "/team-lead/oe/dqa",
//     icon: "BadgeCheck",
//     roles: ["team-lead"],
//   },

//   {
//     label: "OE Performance",
//     path: "/team-lead/oe/oe-performance",
//     icon: "ClipboardList",
//     roles: ["team-lead"],
//   },
//   {
//     label: "OE SubmissionsDateWise",
//     path: "/team-lead/oe/OESubmissionsByDate",
//     icon: "ClipboardList",
//     roles: ["team-lead"],
//   },

//   // =========================================================
//   // SENIOR TEAM LEAD
//   // =========================================================

//   {
//     label: "Attendance",
//     path: "/senior-teamlead/attendence",
//     icon: "CalendarCheck",
//     roles: ["senior-teamlead"],
//   },

//   {
//     label: "Manage Team Attendance",
//     path: "/senior-teamlead/attendance",
//     icon: "CalendarCog",
//     roles: ["senior-teamlead"],
//   },

//    {
//     label: "Request Missing Attendance",
//     path: "/senior-teamlead/missing-attendence",
//     icon: "CalendarPlus",
//     roles: ["senior-teamlead"],
//   },

//   {
//     label: "Manage leave",
//     path: "/senior-teamlead/leave-management/",
//     icon: "FileSpreadsheet",
//     roles: ["senior-teamlead"],
//   },
//    {
//     label: "Manage leave Approval",
//     path: "/senior-teamlead/leave-management/approvals",
//     icon: "FileSpreadsheet",
//     roles: ["senior-teamlead"],
//   },

//   {
//     label: "Team Surveys Data",
//     path: "/senior-teamlead/survey-data",
//     icon: "Users",
//     roles: ["senior-teamlead"],
//   },

//   {
//     label: "Survey Target",
//     path: "/senior-teamlead/survey-target",
//     icon: "CalendarPlus",
//     roles: ["senior-teamlead"],
//   },

//   {
//     label: "Manage Teams",
//     path: "/senior-teamlead/teams",
//     icon: "Network",
//     roles: ["senior-teamlead"],
//   },

//   {
//     label: "OE DQA Panel",
//     path: "/senior-teamlead/oe/dqa",
//     icon: "BadgeCheck",
//     roles: ["senior-teamlead"],
//   },

//   {
//     label: "OE Performance",
//     path: "/senior-teamlead/oe/oe-performance",
//     icon: "ClipboardList",
//     roles: ["senior-teamlead"],
//   },

//   {
//     label: "IP Whitelist",
//     path: "/senior-teamlead/ip-whitelist",
//     icon: "Network",
//     roles: ["senior-teamlead"],
//   },

//   {
//     label: "My Profile",
//     path: "/senior-teamlead/profile",
//     icon: "UserCircle",
//     roles: ["senior-teamlead"],
//   },

//   // =========================================================
//   // DATA QUALITY ANALYST
//   // =========================================================

//   {
//     label: "Attendance",
//     path: "/data-quality-analyst/attendence",
//     icon: "CalendarCheck",
//     roles: ["data-quality-analyst"],
//   },

//   {
//     label: "Manage Team Attendance",
//     path: "/data-quality-analyst/attendance",
//     icon: "CalendarCog",
//     roles: ["data-quality-analyst"],
//   },

//    {
//     label: "Request Missing Attendance",
//     path: "/data-quality-analyst/missing-attendence",
//     icon: "CalendarPlus",
//     roles: ["data-quality-analyst"],
//   },
//   {
//     label: "Manage leave",
//     path: "/data-quality-analyst/leave-management/",
//     icon: "FileSpreadsheet",
//     roles: ["data-quality-analyst"],
//   },

//   {
//     label: "Team Surveys Data",
//     path: "/data-quality-analyst/survey-data",
//     icon: "Users",
//     roles: ["data-quality-analyst"],
//   },

//   {
//     label: "Survey Target",
//     path: "/data-quality-analyst/survey-target",
//     icon: "CalendarPlus",
//     roles: ["data-quality-analyst"],
//   },

//   {
//     label: "Manage Teams",
//     path: "/data-quality-analyst/teams",
//     icon: "Network",
//     roles: ["data-quality-analyst"],
//   },

//   {
//     label: "OE DQA Panel",
//     path: "/data-quality-analyst/oe/dqa",
//     icon: "BadgeCheck",
//     roles: ["data-quality-analyst"],
//   },

//   {
//     label: "OE Performance",
//     path: "/data-quality-analyst/oe/oe-performance",
//     icon: "ClipboardList",
//     roles: ["data-quality-analyst"],
//   },

//   {
//     label: "IP Whitelist",
//     path: "/data-quality-analyst/ip-whitelist",
//     icon: "Network",
//     roles: ["data-quality-analyst"],
//   },

//   {
//     label: "My Profile",
//     path: "/data-quality-analyst/profile",
//     icon: "UserCircle",
//     roles: ["data-quality-analyst"],
//   },

//   // =========================================================
//   // HR
//   // =========================================================

//   {
//     label: "Attendance",
//     path: "/hr/attendence",
//     icon: "CalendarCheck",
//     roles: ["hr"],
//   },

//   {
//     label: "Request Missing Attendance",
//     path: "/hr/missing-attendence",
//     icon: "CalendarPlus",
//     roles: ["hr"],
//   },

//   {
//     label: "Manage Attendance",
//     path: "/hr/attendance",
//     icon: "CalendarCog",
//     roles: ["hr"],
//   },

//   {
//     label: "Manage leave",
//     path: "/hr/leave-management/",
//     icon: "FileSpreadsheet",
//     roles: ["hr"],
//   },
//    {
//     label: "Manage leave Approval",
//     path: "/hr/leave-management/approvals",
//     icon: "FileSpreadsheet",
//     roles: ["hr"],
//   },

//   {
//     label: "Manage Users",
//     path: "/hr/users",
//     icon: "UsersRound",
//     roles: ["hr"],
//   },

//   {
//     label: "Manage Teams",
//     path: "/hr/teams",
//     icon: "Network",
//     roles: ["hr"],
//   },



//   {
//     label: "Office Off Manage",
//     path: "/hr/office-off",
//     icon: "CalendarOff",
//     roles: ["hr"],
//   },

//   {
//     label: "Audit Logs",
//     path: "/hr/audit-logs",
//     icon: "ScrollText",
//     roles: ["hr"],
//   },

//   // =========================================================
//   // ADMIN
//   // =========================================================

//   {
//     label: "Manage Users",
//     path: "/admin/users",
//     icon: "UsersRound",
//     roles: ["admin"],
//   },

//   {
//     label: "Manage Teams",
//     path: "/admin/teams",
//     icon: "Network",
//     roles: ["admin"],
//   },

//   {
//     label: "Manage leave",
//     path: "/admin/leave-management/",
//     icon: "FileSpreadsheet",
//     roles: ["admin"],
//   },
//    {
//     label: "Manage leave Approval",
//     path: "/admin/leave-management/approvals",
//     icon: "FileSpreadsheet",
//     roles: ["admin"],
//   },

//   {
//     label: "Manage Attendance",
//     path: "/admin/attendance",
//     icon: "CalendarCog",
//     roles: ["admin"],
//   },

//   {
//     label: "Manage Missing Attendance",
//     path: "/admin/missing-attendence",
//     icon: "CalendarPlus",
//     roles: ["admin"],
//   },

//   {
//     label: " Add Survey-Target",
//     path: "/admin/survey-target",
//     icon: "CalendarPlus",
//     roles: ["admin"],
//   },

//   {
//     label: "Manage Survey Data",
//     path: "/admin/survey-data",
//     icon: "Database",
//     roles: ["admin"],
//   },


//   {
//     label: "OE SubmissionsByDate",
//     path: "/admin/oe/OESubmissionsByDate",
//     icon: "ClipboardList",
//     roles: ["admin"],
//   },

//   // {
//   //   label: "OE Panel",
//   //   path: "/admin/oe",
//   //   icon: "ClipboardList",
//   //   roles: ["admin"],
//   // },

//   {
//     label: "OE Submit Panel",
//     path: "/admin/oe",
//     icon: "ClipboardList",
//     roles: ["admin"],
//   },

//   {
//     label: "OE Result Panel",
//     path: "/admin/oe/results",
//     icon: "ClipboardList",
//     roles: ["admin"],
//   },

//   {
//     label: "OE DQA Panel",
//     path: "/admin/oe/dqa",
//     icon: "BadgeCheck",
//     roles: ["admin"],
//   },



//   {
//     label: "Office Off Manage",
//     path: "/admin/office-off",
//     icon: "CalendarOff",
//     roles: ["admin"],
//   },

//   {
//     label: "Audit Logs",
//     path: "/admin/audit-logs",
//     icon: "ScrollText",
//     roles: ["admin"],
//   },

//   {
//     label: "IP Whitelist",
//     path: "/admin/ip-whitelist",
//     icon: "Network",
//     roles: ["admin"],
//   },



//   {
//     label: "My Profile",
//     path: "/admin/profile",
//     icon: "UserCircle",
//     roles: ["admin"],
//   },

//   // -------------------------------------------
//   // ==============================================
//   // -------------------------------------------------

//   {
//     label: "My Profile",
//     path: "/survey-tester/profile",
//     icon: "UserCircle",
//     roles: ["survey-tester"],
//   },
//   {
//     label: "My Profile",
//     path: "/team-lead/profile",
//     icon: "UserCircle",
//     roles: ["team-lead"],
//   },
//   {
//     label: "My Profile",
//     path: "/hr/profile",
//     icon: "UserCircle",
//     roles: ["hr"],
//   }
// ];