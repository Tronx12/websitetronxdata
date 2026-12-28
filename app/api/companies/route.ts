import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB } from "@/config/db";
import Company from "@/models/Company";
import Auth from "@/models/Auth";
import Team from "@/models/Team";
import { getCurrentUser } from "@/lib/getuser";
import { isSuperAdmin } from "@/lib/tenant";
import { createAuditLog } from "@/lib/auditLog";

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    await connectDB();

    const query: Record<string, any> = {};
    if (!isSuperAdmin(user)) {
      if (!user.companyId || !mongoose.Types.ObjectId.isValid(user.companyId)) {
        return NextResponse.json({ success: true, data: [] });
      }
      query._id = new mongoose.Types.ObjectId(user.companyId);
    }

    const companies = await Company.find(query)
      .populate("parentCompanyId", "name code slug")
      .sort({ createdAt: -1 })
      .lean();

    const companyIds = companies.map((c: any) => c._id);

    const [userCounts, adminCounts, teamCounts] = await Promise.all([
      Auth.aggregate([
        {
          $match: {
            companyId: { $in: companyIds },
            isDeleted: { $ne: true },
          },
        },
        { $group: { _id: "$companyId", count: { $sum: 1 } } },
      ]),
      Auth.aggregate([
        {
          $match: {
            companyId: { $in: companyIds },
            role: "admin",
            isDeleted: { $ne: true },
          },
        },
        { $group: { _id: "$companyId", count: { $sum: 1 } } },
      ]),
      Team.aggregate([
        {
          $match: {
            companyId: { $in: companyIds },
            isActive: { $ne: false },
          },
        },
        { $group: { _id: "$companyId", count: { $sum: 1 } } },
      ]),
    ]);

    const userMap = new Map(userCounts.map((x: any) => [String(x._id), x.count]));
    const adminMap = new Map(adminCounts.map((x: any) => [String(x._id), x.count]));
    const teamMap = new Map(teamCounts.map((x: any) => [String(x._id), x.count]));

    const data = companies.map((c: any) => {
      const idStr = String(c._id);
      return {
        ...c,
        userCount: userMap.get(idStr) || 0,
        adminCount: adminMap.get(idStr) || 0,
        teamCount: teamMap.get(idStr) || 0,
      };
    });

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("GET /api/companies ERROR:", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load companies" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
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
        { success: false, message: "Only Super Admin can create companies" },
        { status: 403 }
      );
    }

    await connectDB();

    const body = await req.json();
    const {
      name,
      code,
      parentCompanyId,
      email,
      phone,
      address,
      logo,
      adminName,
      adminEmail,
      adminPassword,
    } = body;

    if (!name?.trim() || !code?.trim()) {
      return NextResponse.json(
        { success: false, message: "Company name and code are required" },
        { status: 400 }
      );
    }

    const normalizedCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (!normalizedCode) {
      return NextResponse.json(
        { success: false, message: "Invalid company code" },
        { status: 400 }
      );
    }

    const slug = toSlug(name);
    const existing = await Company.findOne({
      $or: [{ code: normalizedCode }, { slug }],
    }).lean();

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: "A company with this code or name already exists",
        },
        { status: 409 }
      );
    }

    let validParentId: mongoose.Types.ObjectId | null = null;
    if (parentCompanyId) {
      if (!mongoose.Types.ObjectId.isValid(parentCompanyId)) {
        return NextResponse.json(
          { success: false, message: "Invalid parentCompanyId" },
          { status: 400 }
        );
      }
      const parent = await Company.findById(parentCompanyId).select("_id").lean();
      if (!parent) {
        return NextResponse.json(
          { success: false, message: "Parent company not found" },
          { status: 404 }
        );
      }
      validParentId = parent._id as mongoose.Types.ObjectId;
    }

    // Validate optional initial admin fields before creating company
    const shouldCreateAdmin = Boolean(adminEmail?.trim() && adminPassword?.trim());
    if (adminEmail?.trim() && !adminPassword?.trim()) {
      return NextResponse.json(
        { success: false, message: "Admin password is required when admin email is provided" },
        { status: 400 }
      );
    }
    if (shouldCreateAdmin) {
      if (adminPassword.trim().length < 6) {
        return NextResponse.json(
          { success: false, message: "Admin password must be at least 6 characters" },
          { status: 400 }
        );
      }
      const existingAdmin = await Auth.findOne({
        email: adminEmail.trim().toLowerCase(),
      })
        .select("_id")
        .lean();
      if (existingAdmin) {
        return NextResponse.json(
          { success: false, message: "A user with this admin email already exists" },
          { status: 409 }
        );
      }
    }

    const creatorOid = new mongoose.Types.ObjectId(user.userId);
    const company = await Company.create({
      name: name.trim(),
      code: normalizedCode,
      slug,
      parentCompanyId: validParentId,
      email: email?.trim()?.toLowerCase() || null,
      phone: phone?.trim() || null,
      address: address?.trim() || null,
      logo: typeof logo === "string" && logo.trim() ? logo.trim() : null,
      isActive: true,
      createdBy: creatorOid,
      updatedBy: creatorOid,
    });

    let createdAdmin: any = null;
    if (shouldCreateAdmin) {
      const hashedPassword = await bcrypt.hash(adminPassword.trim(), 10);
      createdAdmin = await Auth.create({
        name: adminName?.trim() || `${company.name} Admin`,
        email: adminEmail.trim().toLowerCase(),
        password: hashedPassword,
        role: "admin",
        companyId: company._id,
        workingShift: "day",
        isEmailVerified: true,
        isActive: true,
        isDeleted: false,
        updatedBy: creatorOid,
      });
    }

    await createAuditLog({
      userId: user.userId,
      action: "CREATE",
      module: "Companies",
      description: `Created ${validParentId ? "child " : ""}company: ${company.name} (${company.code})${
        createdAdmin ? ` with admin ${createdAdmin.email}` : ""
      }`,
      entityType: "Company",
      entityId: String(company._id),
      metadata: {
        code: company.code,
        parentCompanyId: validParentId ? String(validParentId) : null,
        adminEmail: createdAdmin?.email || null,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: createdAdmin
          ? `Company "${company.name}" and admin "${createdAdmin.email}" created successfully`
          : `Company "${company.name}" created successfully`,
        data: company,
        admin: createdAdmin
          ? {
              _id: createdAdmin._id,
              name: createdAdmin.name,
              email: createdAdmin.email,
              role: createdAdmin.role,
            }
          : null,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/companies ERROR:", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create company" },
      { status: 500 }
    );
  }
}
