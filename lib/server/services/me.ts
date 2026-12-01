import "server-only";
import {
  DEFAULT_NOTIFICATION_PREFS,
  notificationPrefsSchema,
  type Me,
  type NotificationPrefs,
  type UpdateMe,
} from "@/lib/contracts/me";
import { ApiError } from "@/lib/server/http";
import { must } from "@/lib/server/db";
import { writeAudit } from "@/lib/server/audit";
import { camelize } from "@/lib/server/case";
import type { Caller, Db, Profile } from "@/lib/server/auth";

/** Stored prefs may be partial or empty (e.g. after erasure); fill gaps with the defaults. */
export function readPrefs(raw: unknown): NotificationPrefs {
  const parsed = notificationPrefsSchema.partial().safeParse(raw);
  return { ...DEFAULT_NOTIFICATION_PREFS, ...(parsed.success ? parsed.data : {}) };
}

export function toMe(profile: Profile, email: string | null): Me {
  return {
    id: profile.id,
    email,
    displayName: profile.display_name,
    phone: profile.phone,
    role: profile.role,
    roleChosen: profile.role_chosen,
    status: profile.status,
    notificationPrefs: readPrefs(profile.notification_prefs),
    createdAt: profile.created_at,
  };
}

/** ME-01 */
export function getMe(caller: Caller): Me {
  return toMe(caller.profile, caller.email);
}

/** ME-02. Only display name, phone and notification prefs are writable (column grants). */
export async function updateMe(caller: Caller, input: UpdateMe): Promise<Me> {
  const patch: {
    display_name?: string;
    phone?: string | null;
    notification_prefs?: NotificationPrefs;
  } = {};
  if (input.displayName !== undefined) patch.display_name = input.displayName;
  if (input.phone !== undefined) patch.phone = input.phone;
  if (input.notificationPrefs !== undefined) {
    patch.notification_prefs = {
      ...readPrefs(caller.profile.notification_prefs),
      ...input.notificationPrefs,
    };
  }
  const profile = must(
    await caller.db.from("profiles").update(patch).eq("id", caller.userId).select("*").single(),
  );
  return toMe(profile, caller.email);
}

/** ME-03. One-time pick; the SQL function rejects a second call with INVALID_STATE. */
export async function chooseRole(caller: Caller, role: "tenant" | "owner"): Promise<Me> {
  const profile = must(await caller.db.rpc("choose_role", { p_role: role }));
  return toMe(profile as Profile, caller.email);
}

/**
 * ME-04. Everything we hold about the caller, read through their own RLS-bound client so only
 * their rows come back. KTP data is never included (it is deleted after the decision anyway).
 */
export async function exportMe(caller: Caller) {
  const { db, userId } = caller;
  const isOwner = caller.profile.role === "owner";

  const [favorites, viewings, reviews, inquiries, reports, notifications, listings] =
    await Promise.all([
      db.from("favorites").select("listing_id, created_at").eq("tenant_id", userId),
      db.from("viewings").select("*").or(`tenant_id.eq.${userId},owner_id.eq.${userId}`),
      db.from("reviews").select("*").eq("tenant_id", userId),
      db
        .from("inquiries")
        .select("*, messages:inquiry_messages(*)")
        .or(`tenant_id.eq.${userId},owner_id.eq.${userId}`),
      db.from("reports").select("*").eq("reporter_id", userId),
      db.from("notifications").select("*").eq("user_id", userId),
      isOwner
        ? db
            .from("listings")
            .select("*, photos:listing_photos(id, storage_path, sort_order, approved)")
            .eq("owner_id", userId)
        : Promise.resolve({ data: [], error: null }),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    profile: getMe(caller),
    favorites: camelize(must(favorites)),
    viewings: camelize(must(viewings)),
    reviews: camelize(must(reviews)),
    inquiries: camelize(must(inquiries)),
    reports: camelize(must(reports)),
    notifications: camelize(must(notifications)),
    listings: camelize(must(listings)),
  };
}

/**
 * ME-05. `admin` is the service-role client: deleting a Supabase Auth user needs it.
 * Order: KTP object → DB erasure (one transaction in SQL) → audit → auth user.
 */
export async function deleteMe(caller: Caller, admin: Db): Promise<void> {
  if (caller.profile.role === "admin") {
    throw new ApiError(403, "FORBIDDEN", "admins cannot delete themselves");
  }

  // A pending KTP upload must not outlive the account (FR-VER-05).
  const paths = must(await admin.rpc("pending_ktp_paths", { p_user: caller.userId })) ?? [];
  if (paths.length) {
    const { error } = await admin.storage.from("ktp").remove(paths);
    if (error) throw new ApiError(500, "INTERNAL_ERROR");
  }

  must(await admin.rpc("erase_account", { p_user: caller.userId }));
  // Audit rows keep only the user ID (ME-05).
  await writeAudit(admin, {
    actorId: caller.userId,
    action: "account.deleted",
    targetType: "user",
    targetId: caller.userId,
  });

  const { error } = await admin.auth.admin.deleteUser(caller.userId);
  if (error) {
    // The profile is already tombstoned, so the account is unusable (getCaller rejects it).
    console.error("auth user delete failed", { code: error.code });
    throw new ApiError(500, "INTERNAL_ERROR");
  }
}
