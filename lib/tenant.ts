import mongoose from "mongoose";
import type { UserRole } from "@/types/role";

export interface TenantUser {
  userId: string;
  role: UserRole;
  companyId?: string | null;
  activeCompanyId?: string | null;
}

export function isSuperAdmin(user?: Pick<TenantUser, "role"> | null): boolean {
  return user?.role === "super-admin";
}

/**
 * Resolves the effective companyId ObjectId for a DB query.
 * - Super Admin: uses requestedCompanyId if valid, else user.activeCompanyId
 *   (from the active_company_id cookie set by the Company Switcher), else null (all companies).
 * - All other roles: strictly locked to their own user.companyId.
 */
export function getEffectiveCompanyObjectId(
  user: TenantUser,
  requestedCompanyId?: string | null
): mongoose.Types.ObjectId | null {
  if (isSuperAdmin(user)) {
    if (
      requestedCompanyId &&
      requestedCompanyId !== "all" &&
      mongoose.Types.ObjectId.isValid(requestedCompanyId)
    ) {
      return new mongoose.Types.ObjectId(requestedCompanyId);
    }
    if (requestedCompanyId === "all") {
      return null;
    }
    if (
      user.activeCompanyId &&
      mongoose.Types.ObjectId.isValid(user.activeCompanyId)
    ) {
      return new mongoose.Types.ObjectId(user.activeCompanyId);
    }
    return null;
  }

  if (user.companyId && mongoose.Types.ObjectId.isValid(user.companyId)) {
    return new mongoose.Types.ObjectId(user.companyId);
  }

  return null;
}

/**
 * Adds a companyId constraint to a MongoDB filter object.
 * Super Admin sees all companies unless requestedCompanyId or activeCompanyId is set.
 * Non-super-admin users without a companyId are isolated to a sentinel
 * non-matching ObjectId so they can never accidentally read other tenants.
 */
export function applyCompanyScope<T extends Record<string, any>>(
  filter: T,
  user: TenantUser,
  requestedCompanyId?: string | null
): T {
  const effectiveId = getEffectiveCompanyObjectId(user, requestedCompanyId);
  if (effectiveId) {
    (filter as Record<string, any>).companyId = effectiveId;
  } else if (!isSuperAdmin(user)) {
    (filter as Record<string, any>).companyId = new mongoose.Types.ObjectId(
      "000000000000000000000000"
    );
  }
  return filter;
}

/**
 * Checks whether a user is allowed to access a record belonging to targetCompanyId.
 */
export function canAccessCompany(
  user: TenantUser,
  targetCompanyId?: string | mongoose.Types.ObjectId | null
): boolean {
  if (isSuperAdmin(user)) return true;
  if (!user.companyId || !targetCompanyId) return false;
  return String(user.companyId) === String(targetCompanyId);
}

/**
 * Resolves the companyId to store on a newly created document.
 * - Super Admin: explicitCompanyId if valid, else activeCompanyId (switcher), else null.
 * - All other roles: strictly their own user.companyId.
 */
export function resolveWriteCompanyId(
  user: TenantUser,
  explicitCompanyId?: string | null
): mongoose.Types.ObjectId | null {
  if (isSuperAdmin(user)) {
    if (explicitCompanyId && mongoose.Types.ObjectId.isValid(explicitCompanyId)) {
      return new mongoose.Types.ObjectId(explicitCompanyId);
    }
    if (
      user.activeCompanyId &&
      mongoose.Types.ObjectId.isValid(user.activeCompanyId)
    ) {
      return new mongoose.Types.ObjectId(user.activeCompanyId);
    }
    return null;
  }
  if (user.companyId && mongoose.Types.ObjectId.isValid(user.companyId)) {
    return new mongoose.Types.ObjectId(user.companyId);
  }
  return null;
}
