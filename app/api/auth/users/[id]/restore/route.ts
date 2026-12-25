import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/config/db";
import Auth from "@/models/Auth";
import { getCurrentUser } from "@/lib/getuser";
import { createAuditLog } from "@/lib/auditLog";
import { canAccessCompany } from "@/lib/tenant";

type Params = {
  params: Promise<{ id: string }>;
};

export async function POST(_req: Request, { params }: Params) {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser?.userId) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (currentUser.role !== "admin" && currentUser.role !== "super-admin") {
      return NextResponse.json(
        { success: false, message: "Only admin can restore users" },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid user ID" },
        { status: 400 }
      );
    }

    await connectDB();

    const user = await Auth.findOne({ _id: id, isDeleted: true });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Deleted user not found" },
        { status: 404 }
      );
    }

    if (!canAccessCompany(currentUser, user.companyId)) {
      return NextResponse.json(
        { success: false, message: "Forbidden: user belongs to a different company" },
        { status: 403 }
      );
    }

    const restoredActive =
      typeof user.previousIsActive === "boolean" ? user.previousIsActive : true;

    user.isDeleted = false;
    user.deletedAt = null;
    user.deletedBy = null;
    user.isActive = restoredActive;
    user.previousIsActive = null;
    user.restoredAt = new Date();
    user.restoredBy = new mongoose.Types.ObjectId(String(currentUser.userId));
    user.updatedBy = new mongoose.Types.ObjectId(String(currentUser.userId));

    await user.save();

    await createAuditLog({
      userId: String(currentUser.userId),
      action: "UPDATE",
      module: "User Management",
      description: `Restored deleted user ${user.name} (${user.email})`,
      entityType: "Auth",
      entityId: String(user._id),
      metadata: {
        email: user.email,
        role: user.role,
        isActive: restoredActive,
        restored: true,
      },
    });

    const sanitizedUser = await Auth.findById(user._id)
      .select("-password -emailVerificationOtp -resetPasswordOTP")
      .lean();

    return NextResponse.json({
      success: true,
      message: "User restored successfully",
      data: sanitizedUser,
    });
  } catch (error: any) {
    console.error("POST /api/auth/users/[id]/restore ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error?.message || "Failed to restore user",
      },
      { status: 500 }
    );
  }
}
