/**
 * seed-new-units-auth.ts
 * Creates Supabase Auth for NEW units only.
 * Run:  npx tsx scripts/seed-new-units-auth.ts
 */
import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath   = path.resolve(__dirname, "../.env.local");
function loadEnv(p: string): Record<string, string> {
  if (!fs.existsSync(p)) return {};
  const env: Record<string, string> = {};
  fs.readFileSync(p, "utf-8").split("\n").forEach(line => {
    const t = line.trim();
    if (!t || t.startsWith("#")) return;
    const eq = t.indexOf("=");
    if (eq === -1) return;
    env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
  });
  return env;
}
const env = loadEnv(envPath);
const SUPABASE_URL     = env["VITE_SUPABASE_URL"];
const SERVICE_ROLE_KEY = env["SUPABASE_SERVICE_ROLE_KEY"];
if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("❌  Missing env vars"); process.exit(1);
}
const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const NEW_UNIT_NUMBERS: string[] = ['260', '305', '307', '313', '325', '332', '339', '343', '347', '706', '177', '240', '314', '329', '341', '342', '345', '346', '581', '613', '622', '709', '710', '711'];

async function main() {
  const { data: units, error } = await supabase
    .from("nss_units")
    .select("id, unit_number, college_id")
    .in("unit_number", NEW_UNIT_NUMBERS);

  if (error) { console.error("❌ Fetch:", error.message); process.exit(1); }
  if (!units?.length) { console.warn("⚠️  No units found. Did INSERT run?"); process.exit(0); }

  console.log(`✅  Creating auth for ${units.length} new units...\n`);
  let created = 0, skipped = 0, errors = 0;

  for (const unit of units) {
    const email = `unit${unit.unit_number}@nss.com`;
    const { data, error: e } = await supabase.auth.admin.createUser({
      email,
      password: `unit${unit.unit_number}`,
      email_confirm: true,
      user_metadata: { unit_number: unit.unit_number, college_id: unit.college_id, role: "unit", nss_unit_id: unit.id },
    });
    if (e) {
      if (e.message.toLowerCase().includes("already") || e.message.toLowerCase().includes("registered")) {
        console.log(`  ⏭️  Unit ${unit.unit_number} — already exists`); skipped++;
      } else {
        console.error(`  ❌  Unit ${unit.unit_number} — ${e.message}`); errors++;
      }
    } else {
      console.log(`  ✅  Unit ${unit.unit_number} — created (${data.user?.id})`); created++;
    }
    await new Promise(r => setTimeout(r, 150));
  }

  console.log("\n─────────────────────────────────────");
  console.log(`  ✅  Created:        ${created}`);
  console.log(`  ⏭️  Already exists: ${skipped}`);
  console.log(`  ❌  Errors:         ${errors}`);
  console.log("─────────────────────────────────────\n");
}
main().catch(e => { console.error(e); process.exit(1); });
