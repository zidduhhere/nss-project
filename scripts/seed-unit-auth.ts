/**
 * seed-unit-auth.ts
 * -----------------
 * Creates a Supabase Auth account for every unit in the nss_units table.
 *
 * Email format:   unit{unit_number}@nss.com
 * Password:       unit{unit_number}
 *
 * Uses the SERVICE ROLE key so it can call admin.createUser() without
 * going through the email-confirm flow.
 *
 * Run:
 *   npx tsx scripts/seed-unit-auth.ts
 */

import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

// ──────────────────────────────────────────────────────────────────────────────
// Load .env.local manually (no dotenv dependency needed)
// ──────────────────────────────────────────────────────────────────────────────
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../.env.local");

function loadEnv(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  const env: Record<string, string> = {};
  fs.readFileSync(filePath, "utf-8")
    .split("\n")
    .forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) return;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      env[key] = val;
    });
  return env;
}

const env = loadEnv(envPath);

const SUPABASE_URL = env["VITE_SUPABASE_URL"];
const SERVICE_ROLE_KEY = env["SUPABASE_SERVICE_ROLE_KEY"];

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(
    "❌  Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
  process.exit(1);
}

// ──────────────────────────────────────────────────────────────────────────────
// Admin Supabase client (service-role bypasses RLS & email confirmation)
// ──────────────────────────────────────────────────────────────────────────────
const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────
interface NssUnit {
  id: string;
  unit_number: string;
  college_id: string;
  created_at: string;
  po_name: string | null;
  po_phone: string | null;
  po_email: string | null;
  po_address: string | null;
  po_designation: string | null;
}

interface Result {
  unit_number: string;
  email: string;
  status: "created" | "already_exists" | "error";
  message?: string;
  user_id?: string;
}

// ──────────────────────────────────────────────────────────────────────────────
// Main
// ──────────────────────────────────────────────────────────────────────────────
async function main() {
  console.log("🔍  Fetching all units from nss_units...\n");

  // 1. Fetch all units from nss_units (all columns)
  const { data: units, error: fetchError } = await supabase
    .from("nss_units")
    .select("*")
    .order("unit_number", { ascending: true });

  if (fetchError) {
    console.error("❌  Failed to fetch units:", fetchError.message);
    process.exit(1);
  }

  if (!units || units.length === 0) {
    console.warn("⚠️   No units found in nss_units table.");
    process.exit(0);
  }

  console.log(`✅  Found ${units.length} units. Creating auth accounts...\n`);

  const results: Result[] = [];
  let created = 0;
  let alreadyExists = 0;
  let errors = 0;

  // 2. Create an auth user for each unit
  for (const unit of units as NssUnit[]) {
    const unitNum = unit.unit_number;
    const email = `unit${unitNum}@nss.com`;
    const password = `unit${unitNum}`;

    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // skip email confirmation step
      user_metadata: {
        unit_number: unitNum,
        college_id: unit.college_id,
        role: "unit",
        nss_unit_id: unit.id,
      },
    });

    if (error) {
      // Gracefully handle already-registered accounts
      if (
        error.message.toLowerCase().includes("already") ||
        error.message.toLowerCase().includes("duplicate") ||
        error.message.toLowerCase().includes("registered")
      ) {
        results.push({ unit_number: unitNum, email, status: "already_exists" });
        alreadyExists++;
        console.log(`  ⏭️   Unit ${unitNum} — already exists (${email})`);
      } else {
        results.push({
          unit_number: unitNum,
          email,
          status: "error",
          message: error.message,
        });
        errors++;
        console.error(`  ❌  Unit ${unitNum} — ERROR: ${error.message}`);
      }
    } else {
      results.push({
        unit_number: unitNum,
        email,
        status: "created",
        user_id: data.user?.id,
      });
      created++;
      console.log(`  ✅  Unit ${unitNum} — created (id: ${data.user?.id})`);
    }

    // Small delay to stay within Supabase rate limits
    await new Promise((r) => setTimeout(r, 150));
  }

  // 3. Print summary
  console.log("\n─────────────────────────────────────");
  console.log("📊  Summary");
  console.log("─────────────────────────────────────");
  console.log(`  ✅  Created:        ${created}`);
  console.log(`  ⏭️   Already exists: ${alreadyExists}`);
  console.log(`  ❌  Errors:         ${errors}`);
  console.log("─────────────────────────────────────\n");

  if (errors > 0) {
    console.log("⚠️   Failed units:");
    results
      .filter((r) => r.status === "error")
      .forEach((r) =>
        console.log(`    Unit ${r.unit_number} (${r.email}): ${r.message}`)
      );
  }
}

main().catch((err) => {
  console.error("Unhandled error:", err);
  process.exit(1);
});
