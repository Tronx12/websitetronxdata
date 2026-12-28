// app/api/auth/users/route.ts

import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/config/db";
import Auth from "@/models/Auth";
import "@/models/Company";
import { getCurrentUser } from "@/lib/getuser";
import { applyCompanyScope } from "@/lib/tenant";

const allowedRoles = [
  "super-admin",
  "admin",
  "hr",
  "team-lead",
  "senior-teamlead",
  "data-quality-analyst",
];

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();

    // Authentication check
    if (!user?.userId) {
      return NextResponse.json(
        {
          success: false,
          message: "UNAUTHORIZED",
        },
        { status: 401 }
      );
    }

    // Authorization check
    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        {
          success: false,
          message: "FORBIDDEN",
        },
        { status: 403 }
      );
    }

    await connectDB();

    const { searchParams } = new URL(req.url);
    const requestedCompanyId = searchParams.get("companyId");
    const query = applyCompanyScope(
      { isDeleted: { $ne: true } } as Record<string, any>,
      user,
      requestedCompanyId
    );

    const users = await Auth.find(query)
      .select("-password")
      .populate("companyId", "name code slug")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error: any) {
    console.error("GET /api/auth/users ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error?.message || "Failed to fetch users",
      },
      { status: 500 }
    );
  }
}