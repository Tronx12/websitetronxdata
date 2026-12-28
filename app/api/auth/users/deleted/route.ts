import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/config/db";
import Auth from "@/models/Auth";
import "@/models/Company";
import SurveyData from "@/models/SurveyData";
import Attendance from "@/models/Attendance";
import { getCurrentUser } from "@/lib/getuser";
import { applyCompanyScope } from "@/lib/tenant";

const allowedRoles = ["super-admin", "admin", "hr"];

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user?.userId) {
      return NextResponse.json(
        { success: false, message: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { success: false, message: "FORBIDDEN" },
        { status: 403 }
      );
    }

    await connectDB();

    const deletedQuery = applyCompanyScope(
      { isDeleted: true } as Record<string, any>,
      user
    );

    const deletedUsers = await Auth.find(deletedQuery)
      .select("-password -emailVerificationOtp -resetPasswordOTP")
      .populate("deletedBy", "name email")
      .populate("companyId", "name code")
      .sort({ deletedAt: -1, updatedAt: -1 })
      .lean();

    const deletedIds = deletedUsers
      .map((u: any) => u._id)
      .filter((id: any) => mongoose.Types.ObjectId.isValid(String(id)));

    const surveyCountMap = new Map<string, number>();
    const attendanceCountMap = new Map<string, number>();

    if (deletedIds.length > 0) {
      const [surveyAgg, attendanceAgg] = await Promise.all([
        SurveyData.aggregate([
          { $match: { createdBy: { $in: deletedIds } } },
          { $group: { _id: "$createdBy", count: { $sum: 1 } } },
        ]),
        Attendance.aggregate([
          { $match: { userId: { $in: deletedIds } } },
          { $group: { _id: "$userId", count: { $sum: 1 } } },
        ]),
      ]);

      for (const row of surveyAgg) {
        if (row?._id) {
          surveyCountMap.set(String(row._id), Number(row.count || 0));
        }
      }
      for (const row of attendanceAgg) {
        if (row?._id) {
          attendanceCountMap.set(String(row._id), Number(row.count || 0));
        }
      }
    }

    const data = deletedUsers.map((u: any) => {
      const uid = String(u._id);
      return {
        ...u,
        preservedSurveys: surveyCountMap.get(uid) || 0,
        preservedAttendance: attendanceCountMap.get(uid) || 0,
      };
    });

    return NextResponse.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error: any) {
    console.error("GET /api/auth/users/deleted ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error?.message || "Failed to fetch deleted users",
      },
      { status: 500 }
    );
  }
}
