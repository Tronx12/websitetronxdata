import mongoose from "mongoose";
import Attendance from "@/models/Attendance";
import Auth from "@/models/Auth";
import WeeklyOffPolicy, { WeekDay } from "@/models/WeeklyOffPolicy";

const WEEKDAY_NAMES: WeekDay[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

function toUtcMidnight(input: Date | string): Date {
  if (typeof input === "string") {
    const match = input.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return new Date(
        Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
      );
    }
  }
  const d = new Date(input);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function toIsoDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getIstTodayDateString(): string {
  const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const y = nowIst.getUTCFullYear();
  const m = String(nowIst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(nowIst.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function titleCaseDay(day: string): string {
  if (!day) return day;
  return day.charAt(0).toUpperCase() + day.slice(1).toLowerCase();
}

function matchesPolicyOnDate(policy: any, date: Date): boolean {
  const weekday = WEEKDAY_NAMES[date.getUTCDay()];
  const weekOfMonth = Math.ceil(date.getUTCDate() / 7);

  if (policy.rotational && Array.isArray(policy.rotationWeeks) && policy.rotationWeeks.length > 0) {
    return policy.rotationWeeks.some((rule: any) => {
      if (Number(rule?.weekOfMonth) !== weekOfMonth) return false;
      const days: string[] = Array.isArray(rule?.days) ? rule.days : [];
      return days.some((d) => String(d).toUpperCase() === weekday);
    });
  }

  const days: string[] = Array.isArray(policy.days) ? policy.days : [];
  return days.some((d) => String(d).toUpperCase() === weekday);
}

function isPolicyEffective(policy: any, dayUtc: Date): boolean {
  if (policy.isActive === false) return false;
  if (policy.effectiveFrom) {
    const effFrom = toUtcMidnight(policy.effectiveFrom);
    if (dayUtc < effFrom) return false;
  }
  if (policy.effectiveTo) {
    const effTo = toUtcMidnight(policy.effectiveTo);
    if (dayUtc > effTo) return false;
  }
  return true;
}

export interface SyncWeeklyOffOptions {
  startDate: Date | string;
  endDate: Date | string;
  userIds?: (string | mongoose.Types.ObjectId)[];
  cleanupRemovedDays?: boolean;
}

/**
 * Automatically creates/updates Attendance records with status "weekly-off"
 * for active employees on their effective Weekly Off days (employee > team > company,
 * falling back to Sunday when no active policy exists).
 */
export async function syncWeeklyOffAttendance(
  options: SyncWeeklyOffOptions
): Promise<{ created: number; updated: number; removed: number }> {
  const startUtc = toUtcMidnight(options.startDate);
  const endUtc = toUtcMidnight(options.endDate);
  if (startUtc > endUtc) {
    return { created: 0, updated: 0, removed: 0 };
  }

  const endExclusive = new Date(endUtc);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

  const userQuery: any = {
    isActive: { $ne: false },
    isDeleted: { $ne: true },
  };
  if (options.userIds && options.userIds.length > 0) {
    const validIds = options.userIds
      .map((id) => String(id))
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));
    if (validIds.length === 0) {
      return { created: 0, updated: 0, removed: 0 };
    }
    userQuery._id = { $in: validIds };
  }

  const [users, policies] = await Promise.all([
    Auth.find(userQuery).select("_id teamId").lean(),
    WeeklyOffPolicy.find({ isActive: true })
      .sort({ effectiveFrom: -1, updatedAt: -1 })
      .lean(),
  ]);

  if (users.length === 0) {
    return { created: 0, updated: 0, removed: 0 };
  }

  const employeePolicies = new Map<string, any[]>();
  const teamPolicies = new Map<string, any[]>();
  const companyPolicies: any[] = [];

  for (const p of policies as any[]) {
    if (p.scope === "employee" && p.employeeId) {
      const k = String(p.employeeId);
      if (!employeePolicies.has(k)) employeePolicies.set(k, []);
      employeePolicies.get(k)!.push(p);
    } else if (p.scope === "team" && p.teamId) {
      const k = String(p.teamId);
      if (!teamPolicies.has(k)) teamPolicies.set(k, []);
      teamPolicies.get(k)!.push(p);
    } else if (p.scope === "company") {
      companyPolicies.push(p);
    }
  }

  // Build list of dates in range
  const days: Date[] = [];
  for (let cur = new Date(startUtc); cur <= endUtc; cur.setUTCDate(cur.getUTCDate() + 1)) {
    days.push(new Date(cur));
  }

  const userObjectIds = users.map((u: any) => u._id);
  const existingDocs = await Attendance.find({
    userId: { $in: userObjectIds },
    date: { $gte: startUtc, $lt: endExclusive },
  })
    .select("_id userId date status loggingTime isManual weeklyOff holiday")
    .lean();

  const existingMap = new Map<string, any>();
  for (const doc of existingDocs as any[]) {
    const key = `${String(doc.userId)}|${toIsoDateUTC(toUtcMidnight(doc.date))}`;
    existingMap.set(key, doc);
  }

  const bulkOps: any[] = [];
  let created = 0;
  let updated = 0;
  let removed = 0;

  for (const user of users as any[]) {
    const uidStr = String(user._id);
    const teamStr = user.teamId ? String(user.teamId) : null;
    const empList = employeePolicies.get(uidStr) || [];
    const teamList = teamStr ? teamPolicies.get(teamStr) || [] : [];

    for (const dayUtc of days) {
      const iso = toIsoDateUTC(dayUtc);
      const weekday = WEEKDAY_NAMES[dayUtc.getUTCDay()];
      const key = `${uidStr}|${iso}`;

      const activePolicy =
        empList.find((p) => isPolicyEffective(p, dayUtc)) ||
        teamList.find((p) => isPolicyEffective(p, dayUtc)) ||
        companyPolicies.find((p) => isPolicyEffective(p, dayUtc)) ||
        null;

      const isOff = activePolicy
        ? matchesPolicyOnDate(activePolicy, dayUtc)
        : weekday === "SUNDAY";

      const existing = existingMap.get(key);

      if (isOff) {
        const remarkText = `Weekly Off (${titleCaseDay(weekday)})`;
        if (!existing) {
          bulkOps.push({
            insertOne: {
              document: {
                userId: user._id,
                date: dayUtc,
                shiftDate: dayUtc,
                status: "weekly-off",
                weeklyOff: true,
                holiday: false,
                isLate: false,
                lateByMinutes: 0,
                isManual: false,
                remarks: remarkText,
              },
            },
          });
          created++;
        } else if (
          !existing.loggingTime &&
          !existing.isManual &&
          !existing.holiday &&
          existing.status === "absent"
        ) {
          bulkOps.push({
            updateOne: {
              filter: { _id: existing._id },
              update: {
                $set: {
                  status: "weekly-off",
                  weeklyOff: true,
                  remarks: remarkText,
                },
              },
            },
          });
          updated++;
        }
      } else if (
        options.cleanupRemovedDays &&
        existing &&
        !existing.loggingTime &&
        !existing.isManual &&
        !existing.holiday &&
        existing.weeklyOff === true &&
        existing.status === "weekly-off"
      ) {
        bulkOps.push({
          deleteOne: {
            filter: { _id: existing._id },
          },
        });
        removed++;
      }
    }
  }

  if (bulkOps.length > 0) {
    try {
      await Attendance.bulkWrite(bulkOps, { ordered: false });
    } catch (err: any) {
      // Duplicate key errors are safe to ignore under concurrent reads
      if (err?.code !== 11000 && err?.writeErrors?.some((w: any) => w.code !== 11000)) {
        console.error("SYNC WEEKLY OFF BULK ERROR:", err?.message || err);
      }
    }
  }

  return { created, updated, removed };
}
