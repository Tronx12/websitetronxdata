import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";

import { connectDB } from "@/config/db";
import Auth from "@/models/Auth";
import Company from "@/models/Company";
import { createAuditLog } from "@/lib/auditLog";
import { getCurrentUser } from "@/lib/getuser";
import { resolveWriteCompanyId, isSuperAdmin } from "@/lib/tenant";
// import { sendVerificationEmail } from "@/lib/mail";

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();
    const {
      name,
      email,
      employeeId,
      phoneNumber,
      password,
      role,
      workingShift,
      isActive,
      companyId: bodyCompanyId,
    } = body;

    const actingUser = await getCurrentUser().catch(() => null);
    let resolvedCompanyId = actingUser
      ? resolveWriteCompanyId(actingUser, bodyCompanyId)
      : null;

    if (!resolvedCompanyId && bodyCompanyId && (!actingUser || isSuperAdmin(actingUser))) {
      const companyDoc = await Company.findById(bodyCompanyId).select("_id").lean();
      if (companyDoc) resolvedCompanyId = companyDoc._id as any;
    }

    // Prevent non-super-admin from creating super-admin users
    const safeRole =
      role === "super-admin" && !isSuperAdmin(actingUser)
        ? "survey-tester"
        : role || "survey-tester";

    // ============================================
    // VALIDATE INPUT
    // ============================================

    if (!name?.trim() || !email?.trim() || !password) {
      return NextResponse.json(
        {
          success: false,
          message: "Name, email and password are required",
        },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        {
          success: false,
          message: "Password must be at least 8 characters",
        },
        { status: 400 }
      );
    }

    // ============================================
    // VALIDATE WORKING SHIFT
    // ============================================

    if (
      workingShift &&
      !["day", "night"].includes(workingShift)
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Working shift must be either 'day' or 'night'",
        },
        { status: 400 }
      );
    }

    // ============================================
    // NORMALIZE EMAIL
    // ============================================

    const normalizedEmail = email.toLowerCase().trim();

    // ============================================
    // CHECK EXISTING EMAIL
    // ============================================

    const existingUser = await Auth.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          message: existingUser.isDeleted
            ? "This email belongs to a deleted user. Restore the user from the Deleted Users page instead."
            : "Email already registered",
        },
        { status: 409 }
      );
    }

    // ============================================
    // CHECK EXISTING EMPLOYEE ID
    // ============================================

    if (employeeId?.trim()) {
      const existingEmployee = await Auth.findOne({
        employeeId: employeeId.trim(),
      });

      if (existingEmployee) {
        return NextResponse.json(
          {
            success: false,
            message: "Employee ID already registered",
          },
          { status: 409 }
        );
      }
    }

    // ============================================
    // CHECK EXISTING PHONE
    // ============================================

    if (phoneNumber?.trim()) {
      const existingPhone = await Auth.findOne({
        phoneNumber: phoneNumber.trim(),
      });

      if (existingPhone) {
        return NextResponse.json(
          {
            success: false,
            message: "Phone number already registered",
          },
          { status: 409 }
        );
      }
    }

    // ============================================
    // HASH PASSWORD
    // ============================================

    const hashedPassword = await bcrypt.hash(
      password,
      12
    );

    // ============================================
    // CREATE EMAIL VERIFICATION OTP
    // ============================================

    const otp = crypto
      .randomInt(100000, 999999)
      .toString();

    const otpExpires = new Date(
      Date.now() + 15 * 60 * 1000
    );

    // ============================================
    // CREATE USER
    // ============================================

    const user = await Auth.create({
      name: name.trim(),
      email: normalizedEmail,
      employeeId: employeeId?.trim() || undefined,
      phoneNumber: phoneNumber?.trim() || undefined,
      password: hashedPassword,
      role: safeRole,
      companyId: safeRole === "super-admin" ? null : resolvedCompanyId,
      workingShift: workingShift || "day",
      isActive: isActive !== undefined ? isActive : false,
      isEmailVerified: false,
      emailVerificationOtp: otp,
      emailVerificationOtpExpires: otpExpires,
    });

    // ============================================
    // AUDIT LOG - USER CREATED
    // ============================================

    await createAuditLog({
      userId: user._id.toString(),
      action: "CREATE",
      module: "Authentication",
      description: `New user ${user.email} registered`,
      entityType: "Auth",
      entityId: user._id.toString(),
      metadata: {
        name: user.name,
        email: user.email,
        employeeId: user.employeeId,
        role: user.role,
        workingShift: user.workingShift,
        isActive: user.isActive,
        isEmailVerified: user.isEmailVerified,
      },
      ipAddress:
        req.headers
          .get("x-forwarded-for")
          ?.split(",")[0]
          ?.trim() ||
        req.headers.get("x-real-ip") ||
        null,
      userAgent:
        req.headers.get("user-agent") || null,
    });

    // ============================================
    // SEND VERIFICATION EMAIL
    // ============================================

    // TODO: send the OTP
    // await sendVerificationEmail(user.email, otp);

    console.log(
      `[DEV] Email verification OTP for ${user.email}: ${otp}`
    );

    // ============================================
    // RESPONSE
    // ============================================

    return NextResponse.json(
      {
        success: true,
        message:
          "Registration successful. Please verify your email.",
        data: {
          id: user._id,
          name: user.name,
          email: user.email,
          employeeId: user.employeeId,
          role: user.role,
          workingShift: user.workingShift,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Registration failed",
      },
      { status: 500 }
    );
  }
}