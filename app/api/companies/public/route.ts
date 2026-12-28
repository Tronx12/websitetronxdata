import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import Company from "@/models/Company";

/**
 * Public endpoint returning active companies (name, code, logo)
 * for registration and login branding.
 */
export async function GET() {
  try {
    await connectDB();
    const companies = await Company.find({ isActive: { $ne: false } })
      .select("_id name code slug logo")
      .sort({ name: 1 })
      .lean();

    return NextResponse.json({
      success: true,
      data: companies,
    });
  } catch (error: any) {
    console.error("GET /api/companies/public ERROR:", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load companies" },
      { status: 500 }
    );
  }
}
