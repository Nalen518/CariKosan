// Creates an admin account (FR-AUTH-03: admins are never self-registered; they are created by the
// team with the service role). Used for the first admin on production.
//
//   node --env-file=.env.prod.local scripts/create-admin.mjs --ref=<project ref> --email=<email> [--name="Admin CariKosan"]
//
// Safety:
// - refuses to run unless --ref matches NEXT_PUBLIC_SUPABASE_URL (so the target project is explicit);
// - refuses if the email already has an account (nothing is changed);
// - the password is random and written to .env.admin-<ref>.local (gitignored, readable only by you),
//   never printed. Share it privately and change it after the first sign-in.
import crypto from "node:crypto";
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

const arg = (name) =>
  process.argv
    .find((a) => a.startsWith(`--${name}=`))
    ?.slice(name.length + 3)
    .trim();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ref = url ? new URL(url).hostname.split(".")[0] : "";
const email = arg("email")?.toLowerCase();
const name = arg("name") || "Admin CariKosan";

if (!arg("ref") || arg("ref") !== ref) {
  console.error(`Refusing: pass --ref=${ref || "<ref>"} to confirm the target project.`);
  process.exit(1);
}
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Refusing: pass a valid --email=.");
  process.exit(1);
}

const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

for (let page = 1; ; page++) {
  const { users } = must(await db.auth.admin.listUsers({ page, perPage: 1000 }), "list users");
  if (users.some((u) => u.email?.toLowerCase() === email)) {
    console.error("Refusing: this email already has an account. Nothing changed.");
    process.exit(1);
  }
  if (users.length < 1000) break;
}

const password = crypto.randomBytes(18).toString("base64url");
const created = must(
  await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    // The signup trigger never grants admin from metadata; the role is set below.
    user_metadata: { role: "tenant", display_name: name },
  }),
  "create user",
);
const id = created.user.id;
must(
  await db.from("profiles").update({ role: "admin", role_chosen: true }).eq("id", id),
  "make admin",
);
must(
  await db.from("audit_log").insert({
    actor_id: null,
    action: "user.admin_created",
    target_type: "user",
    target_id: id,
    reason: "Akun admin dibuat oleh tim (FR-AUTH-03)",
  }),
  "audit",
);

const file = `.env.admin-${ref}.local`;
fs.writeFileSync(
  file,
  `# Admin account for ${ref}, created ${new Date().toISOString()}. Share privately; change after first sign-in.\nADMIN_EMAIL=${email}\nADMIN_PASSWORD=${password}\n`,
  { mode: 0o600 },
);
console.log(`Admin created on ${ref} (user ${id.slice(0, 8)}…). Login saved to ${file}.`);
