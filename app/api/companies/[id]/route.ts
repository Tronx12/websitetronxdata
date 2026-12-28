import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/config/db";
import Company from "@/models/Company";
import { getCurrentUser } from "@/lib/getuser";
import { canAccessCompany, isSuperAdmin } from "@/lib/tenant";
import { createAuditLog } from "@/lib/auditLog";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid company ID" },
        { status: 400 }
      );
    }

    if (!canAccessCompany(user, id)) {
      return NextResponse.json(
        { success: false, message: "Forbidden" },
        { status: 403 }
      );
    }

    await connectDB();
    const company = await Company.findById(id)
      .populate("parentCompanyId", "name code slug")
      .lean();

    if (!company) {
      return NextResponse.json(
        { success: false, message: "Company not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: company });
  } catch (error: any) {
    console.error("GET /api/companies/[id] ERROR:", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load company" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!isSuperAdmin(user)) {
      return NextResponse.json(
        { success: false, message: "Only Super Admin can update companies" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid company ID" },
        { status: 400 }
      );
    }

    await connectDB();
    const body = await req.json();
    const updates: Record<string, any> = {
      updatedBy: new mongoose.Types.ObjectId(user.userId),
    };

    if (typeof body.name === "string" && body.name.trim()) {
      updates.name = body.name.trim();
    }
    if (typeof body.email === "string") {
      updates.email = body.email.trim().toLowerCase() || null;
    }
    if (typeof body.phone === "string") {
      updates.phone = body.phone.trim() || null;
    }
    if (typeof body.address === "string") {
      updates.address = body.address.trim() || null;
    }
    if (body.logo !== undefined) {
      updates.logo =
        typeof body.logo === "string" && body.logo.trim()
          ? body.logo.trim()
          : null;
    }
    if (typeof body.isActive === "boolean") {
      updates.isActive = body.isActive;
    }
    if (body.parentCompanyId !== undefined) {
      if (!body.parentCompanyId) {
        updates.parentCompanyId = null;
      } else if (
        mongoose.Types.ObjectId.isValid(body.parentCompanyId) &&
        String(body.parentCompanyId) !== id
      ) {
        updates.parentCompanyId = new mongoose.Types.ObjectId(
          body.parentCompanyId
        );
      } else {
        return NextResponse.json(
          { success: false, message: "Invalid parentCompanyId" },
          { status: 400 }
        );
      }
    }

    const company = await Company.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true }
    )
      .populate("parentCompanyId", "name code slug")
      .lean();

    if (!company) {
      return NextResponse.json(
        { success: false, message: "Company not found" },
        { status: 404 }
      );
    }

    await createAuditLog({
      userId: user.userId,
      action: "UPDATE",
      module: "Companies",
      description: `Updated company: ${company.name} (${company.code})`,
      entityType: "Company",
      entityId: id,
      metadata: updates,
    });

    return NextResponse.json({
      success: true,
      message: "Company updated successfully",
      data: company,
    });
  } catch (error: any) {
    console.error("PUT /api/companies/[id] ERROR:", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to update company" },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!isSuperAdmin(user)) {
      return NextResponse.json(
        { success: false, message: "Only Super Admin can deactivate companies" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid company ID" },
        { status: 400 }
      );
    }

    await connectDB();
    const company = await Company.findByIdAndUpdate(
      id,
      {
        $set: {
          isActive: false,
          updatedBy: new mongoose.Types.ObjectId(user.userId),
        },
      },
      { new: true }
    ).lean();

    if (!company) {
      return NextResponse.json(
        { success: false, message: "Company not found" },
        { status: 404 }
      );
    }

    await createAuditLog({
      userId: user.userId,
      action: "DELETE",
      module: "Companies",
      description: `Deactivated company: ${company.name} (${company.code})`,
      entityType: "Company",
      entityId: id,
    });

    return NextResponse.json({
      success: true,
      message: `Company "${company.name}" deactivated`,
      data: company,
    });
  } catch (error: any) {
    console.error("DELETE /api/companies/[id] ERROR:", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to deactivate company" },
      { status: 500 }
    );
  }
}
