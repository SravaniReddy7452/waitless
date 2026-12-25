/**
 * WaitLess – Safe Development Seed Script
 * ----------------------------------------------------------------------------
 * Populates sample organizations, departments, services, counters, and role
 * accounts so you can test every endpoint quickly after MongoDB is running.
 * Refuses to run when NODE_ENV === "production".
 */
const { env } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const User = require("./models/User");
const Organization = require("./models/Organization");
const Department = require("./models/Department");
const Service = require("./models/Service");
const Counter = require("./models/Counter");

async function upsertUser(data) {
  let user = await User.findOne({ email: data.email });
  if (!user) {
    user = await User.create(data);
    console.log(`[SEED] Created ${data.role}: ${data.email}`);
  } else {
    console.log(`[SEED] Exists  ${data.role}: ${data.email}`);
  }
  return user;
}

async function seed() {
  if (env.isProduction) {
    throw new Error("Seed script is disabled in production mode.");
  }

  await connectDB();

  const admin = await upsertUser({
    fullName: "WaitLess Admin",
    email: "admin@waitless.example",
    phone: "+15550000001",
    password: "ChangeMe123!",
    role: "admin",
  });

  const owner = await upsertUser({
    fullName: "Clinic Owner",
    email: "owner@waitless.example",
    phone: "+15550000002",
    password: "ChangeMe123!",
    role: "owner",
  });

  const staff = await upsertUser({
    fullName: "Front Desk Staff",
    email: "staff@waitless.example",
    phone: "+15550000003",
    password: "ChangeMe123!",
    role: "staff",
  });

  await upsertUser({
    fullName: "Sample Customer",
    email: "customer@waitless.example",
    phone: "+15550000004",
    password: "ChangeMe123!",
    role: "customer",
  });

  let clinic = await Organization.findOne({ slug: "citycare-medical-clinic" });
  if (!clinic) {
    clinic = await Organization.create({
      name: "CityCare Medical Clinic",
      slug: "citycare-medical-clinic",
      category: "clinic",
      description: "Outpatient consultations, follow-ups, and diagnostics.",
      owner: owner._id,
      address: {
        street: "123 Wellness Avenue",
        city: "Sample City",
        state: "CA",
        postalCode: "90001",
      },
      contactEmail: "clinic@waitless.example",
      contactPhone: "+15550102000",
      approvalStatus: "approved",
    });
    console.log("[SEED] Created organization: CityCare Medical Clinic");
  }

  owner.organization = clinic._id;
  staff.organization = clinic._id;
  await Promise.all([owner.save(), staff.save()]);

  let genMed = await Department.findOne({ organization: clinic._id, name: "General Medicine" });
  if (!genMed) {
    genMed = await Department.create({
      organization: clinic._id,
      name: "General Medicine",
      codePrefix: "A",
      description: "Outpatient checkups, consultations, and follow-ups.",
    });
  }

  let lab = await Department.findOne({ organization: clinic._id, name: "Diagnostics & Lab" });
  if (!lab) {
    lab = await Department.create({
      organization: clinic._id,
      name: "Diagnostics & Lab",
      codePrefix: "L",
      description: "Blood tests and ECG screening.",
    });
  }

  const servicesToSeed = [
    {
      organization: clinic._id,
      department: genMed._id,
      name: "General Consultation",
      description: "Standard physician consultation.",
      estimatedDurationMinutes: 15,
      maxPerSlot: 2,
    },
    {
      organization: clinic._id,
      department: genMed._id,
      name: "Follow-Up Visit",
      description: "Quick review of previous visit.",
      estimatedDurationMinutes: 10,
      maxPerSlot: 3,
    },
    {
      organization: clinic._id,
      department: lab._id,
      name: "Blood Test Screening",
      description: "Routine lab sample collection.",
      estimatedDurationMinutes: 10,
      maxPerSlot: 4,
    },
  ];

  for (const s of servicesToSeed) {
    await Service.findOneAndUpdate(
      { department: s.department, name: s.name },
      { $setOnInsert: s },
      { upsert: true }
    );
  }

  await Counter.findOneAndUpdate(
    { organization: clinic._id, name: "Desk 1" },
    { $setOnInsert: { organization: clinic._id, department: genMed._id, name: "Desk 1", assignedStaff: staff._id } },
    { upsert: true }
  );

  await Counter.findOneAndUpdate(
    { organization: clinic._id, name: "Lab Counter" },
    { $setOnInsert: { organization: clinic._id, department: lab._id, name: "Lab Counter" } },
    { upsert: true }
  );

  let bank = await Organization.findOne({ slug: "metrotrust-bank-branch" });
  if (!bank) {
    bank = await Organization.create({
      name: "MetroTrust Bank Branch",
      slug: "metrotrust-bank-branch",
      category: "bank",
      description: "Account services, KYC updates, and advisory desks.",
      owner: admin._id,
      address: { street: "45 Finance Plaza", city: "Sample City", state: "CA", postalCode: "90002" },
      contactEmail: "bank@waitless.example",
      contactPhone: "+15550103000",
      approvalStatus: "approved",
    });
  }

  let accountsDept = await Department.findOne({ organization: bank._id, name: "Account Services" });
  if (!accountsDept) {
    accountsDept = await Department.create({
      organization: bank._id,
      name: "Account Services",
      codePrefix: "B",
      description: "Account setup and KYC updates.",
    });
  }

  await Service.findOneAndUpdate(
    { department: accountsDept._id, name: "KYC Update" },
    {
      $setOnInsert: {
        organization: bank._id,
        department: accountsDept._id,
        name: "KYC Update",
        description: "Verify or update identity documents.",
        estimatedDurationMinutes: 15,
        maxPerSlot: 2,
      },
    },
    { upsert: true }
  );

  console.log("\n[SEED] Complete! Sample development logins (password: ChangeMe123!):");
  console.log("  - admin@waitless.example");
  console.log("  - owner@waitless.example");
  console.log("  - staff@waitless.example");
  console.log("  - customer@waitless.example");
}

seed()
  .catch((error) => {
    console.error("[SEED] Error:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
