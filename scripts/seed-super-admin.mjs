import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

// Load .env.local first, then fallback to .env
const envLocalPath = path.resolve(process.cwd(), ".env.local");
const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
} else if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
} else {
  dotenv.config();
}

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
if (!MONGO_URI) {
  console.error("ERROR: MONGODB_URI (or MONGO_URI) is not set in environment.");
  process.exit(1);
}

const SUPER_ADMIN_NAME = process.env.SUPER_ADMIN_NAME || "Super Admin";
const SUPER_ADMIN_EMAIL = (
  process.env.SUPER_ADMIN_EMAIL || "superadmin@tronxcrm.com"
).toLowerCase().trim();
const SUPER_ADMIN_PASSWORD =
  process.env.SUPER_ADMIN_PASSWORD || "SuperAdmin@123";

const DEFAULT_COMPANY_NAME = process.env.DEFAULT_COMPANY_NAME || "Tronx CRM";
const DEFAULT_COMPANY_CODE = (
  process.env.DEFAULT_COMPANY_CODE || "TRONX"
).toUpperCase().trim();
const DEFAULT_COMPANY_SLUG = DEFAULT_COMPANY_CODE.toLowerCase();

const TENANT_COLLECTIONS = [
  "teams",
  "surveydatas",
  "surveytargets",
  "attendances",
  "officeoffs",
  "weeklyoffpolicies",
  "officesettings",
  "shifts",
  "leaves",
  "ipwhitelists",
  "auditlogs",
  "missingattendances",
  "notifications",
  "workreports",
];

async function run() {
  console.log("Connecting to MongoDB...");
  await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db;

  // 1. Ensure default root company exists
  const companiesCol = db.collection("companies");
  let defaultCompany = await companiesCol.findOne({ code: DEFAULT_COMPANY_CODE });

  if (!defaultCompany) {
    const now = new Date();
    const res = await companiesCol.insertOne({
      name: DEFAULT_COMPANY_NAME,
      code: DEFAULT_COMPANY_CODE,
      slug: DEFAULT_COMPANY_SLUG,
      parentCompanyId: null,
      email: SUPER_ADMIN_EMAIL,
      phone: null,
      address: null,
      logo: null,
      isActive: true,
      createdBy: null,
      updatedBy: null,
      createdAt: now,
      updatedAt: now,
    });
    defaultCompany = await companiesCol.findOne({ _id: res.insertedId });
    console.log(
      `Created default company: ${DEFAULT_COMPANY_NAME} (${DEFAULT_COMPANY_CODE}) -> ${defaultCompany._id}`
    );
  } else {
    console.log(
      `Default company already exists: ${defaultCompany.name} (${defaultCompany.code}) -> ${defaultCompany._id}`
    );
  }

  // 2. Ensure Super Admin user exists (or promote/update password if needed)
  const authsCol = db.collection("auths");
  const hashedPassword = await bcrypt.hash(SUPER_ADMIN_PASSWORD, 10);
  const existingSuperAdmin = await authsCol.findOne({ email: SUPER_ADMIN_EMAIL });

  if (!existingSuperAdmin) {
    const now = new Date();
    const insertRes = await authsCol.insertOne({
      name: SUPER_ADMIN_NAME,
      employeeId: "SA-0001",
      email: SUPER_ADMIN_EMAIL,
      password: hashedPassword,
      role: "super-admin",
      companyId: null,
      workingShift: "day",
      isEmailVerified: true,
      isActive: true,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    });
    console.log(`Created Super Admin user: ${SUPER_ADMIN_EMAIL} -> ${insertRes.insertedId}`);
  } else {
    await authsCol.updateOne(
      { _id: existingSuperAdmin._id },
      {
        $set: {
          name: existingSuperAdmin.name || SUPER_ADMIN_NAME,
          role: "super-admin",
          companyId: null,
          isEmailVerified: true,
          isActive: true,
          isDeleted: false,
          password: hashedPassword,
          updatedAt: new Date(),
        },
      }
    );
    console.log(`Updated existing Super Admin user: ${SUPER_ADMIN_EMAIL}`);
  }

  // 3. Backfill existing users (non-super-admin) without companyId
  const userBackfill = await authsCol.updateMany(
    {
      role: { $ne: "super-admin" },
      $or: [{ companyId: { $exists: false } }, { companyId: null }],
    },
    { $set: { companyId: defaultCompany._id } }
  );
  console.log(`Backfilled ${userBackfill.modifiedCount} user(s) with default companyId.`);

  // 4. Backfill existing tenant collections without companyId
  const existingNames = new Set(
    (await db.listCollections().toArray()).map((c) => c.name)
  );
  for (const colName of TENANT_COLLECTIONS) {
    if (!existingNames.has(colName)) continue;
    const res = await db.collection(colName).updateMany(
      { $or: [{ companyId: { $exists: false } }, { companyId: null }] },
      { $set: { companyId: defaultCompany._id } }
    );
    if (res.modifiedCount > 0) {
      console.log(`Backfilled ${res.modifiedCount} doc(s) in "${colName}".`);
    }
  }

  console.log("\n=== SUPER ADMIN SEED COMPLETE ===");
  console.log(`Email:    ${SUPER_ADMIN_EMAIL}`);
  console.log(`Password: ${SUPER_ADMIN_PASSWORD}`);
  console.log("Login URL: /login -> redirects to /super-admin/companies\n");

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("SEED ERROR:", err);
  process.exit(1);
});
