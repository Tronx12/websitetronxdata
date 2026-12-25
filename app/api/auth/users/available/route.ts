import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Auth from "@/models/Auth";
import Team from "@/models/Team";
import { getCurrentUser } from "@/lib/getuser";
import { applyCompanyScope } from "@/lib/tenant";

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const role = searchParams.get("role"); // "team-lead" | "survey-tester"
    const excludeTeamId = searchParams.get("excludeTeamId");
    const requestedCompanyId = searchParams.get("companyId");

    if (!role || !["team-lead", "survey-tester"].includes(role)) {
      return NextResponse.json(
        { success: false, message: "Invalid role" },
        { status: 400 }
      );
    }

    // Users already assigned as lead or member
    const assignedQuery: any = {};
    if (role === "team-lead") {
      assignedQuery.teamLead = { $exists: true };
    } else {
      assignedQuery.members = { $exists: true };
    }

    const assignedTeams = await Team.find(
      applyCompanyScope({ isActive: true } as Record<string, any>, currentUser, requestedCompanyId)
    ).select(
      role === "team-lead" ? "teamLead" : "members"
    );

    const assignedIds = new Set<string>();
    assignedTeams.forEach((t) => {
      if (role === "team-lead" && t.teamLead) {
        assignedIds.add(t.teamLead.toString());
      } else if (role === "survey-tester") {
        t.members.forEach((m: any) => assignedIds.add(m.toString()));
      }
    });

    // If editing a team, allow current lead/members to stay selected
    if (excludeTeamId) {
      const currentTeam = await Team.findById(excludeTeamId);
      if (currentTeam) {
        if (role === "team-lead") {
          assignedIds.delete(currentTeam.teamLead.toString());
        } else {
          currentTeam.members.forEach((m: any) =>
            assignedIds.delete(m.toString())
          );
        }
      }
    }

    const users = await Auth.find(
      applyCompanyScope(
        {
          role,
          _id: { $nin: Array.from(assignedIds) },
          isDeleted: { $ne: true },
          isEmailVerified: true, // optional
        } as Record<string, any>,
        currentUser,
        requestedCompanyId
      )
    )
      .select("name email phoneNumber workingShift role")
      .sort({ name: 1 });

    return NextResponse.json({ success: true, data: users });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}