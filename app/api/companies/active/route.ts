import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/config/db";
import Company from "@/models/Company";
import { getCurrentUser } from "@/lib/getuser";
import { isSuperAdmin } from "@/lib/tenant";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!isSuperAdmin(user)) {
      return NextResponse.json({
        success: true,
        activeCompanyId: user.companyId || null,
        locked: true,
      });
    }

    return NextResponse.json({
      success: true,
      activeCompanyId: user.activeCompanyId || "all",
      locked: false,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to read active company" },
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
        { success: false, message: "Only Super Admin can switch companies" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const rawCompanyId = String(body?.companyId || "all").trim();

    if (rawCompanyId !== "all" && rawCompanyId !== "") {
      if (!mongoose.Types.ObjectId.isValid(rawCompanyId)) {
        return NextResponse.json(
          { success: false, message: "Invalid company ID" },
          { status: 400 }
        );
      }

      await connectDB();
      const exists = await Company.findById(rawCompanyId)
        .select("_id name code")
        .lean();
      if (!exists) {
        return NextResponse.json(
          { success: false, message: "Company not found" },
          { status: 404 }
        );
      }
    }

    const nextValue = !rawCompanyId || rawCompanyId === "all" ? "all" : rawCompanyId;

    const res = NextResponse.json({
      success: true,
      activeCompanyId: nextValue,
    });

    if (nextValue === "all") {
      res.cookies.delete("active_company_id");
    } else {
      res.cookies.set("active_company_id", nextValue, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 30,
        path: "/",
      });
    }

    return res;
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to switch company" },
      { status: 500 }
    );
  }
}
