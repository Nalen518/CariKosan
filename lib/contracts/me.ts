import { z } from "zod";

// ME-01…05 (API_Contract.md §3.1). Shared by Route Handlers and the client.

export const roleSchema = z.enum(["tenant", "owner", "admin"]);
export type Role = z.infer<typeof roleSchema>;

export const accountStatusSchema = z.enum(["active", "warned", "restricted", "suspended"]);
export type AccountStatus = z.infer<typeof accountStatusSchema>;

export const notificationPrefsSchema = z.object({
  emailViewingReminders: z.boolean(),
  emailReportOutcomes: z.boolean(),
  emailNewInquiries: z.boolean(),
});
export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;

/** FR-NOTIF-02: all on by default except new inquiry messages. */
export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  emailViewingReminders: true,
  emailReportOutcomes: true,
  emailNewInquiries: false,
};

/**
 * ME-01 response. `phone` is returned only here, to its owner, for the Settings form
 * (never on public or counter-party endpoints, ME-02).
 */
export type Me = {
  id: string;
  email: string | null;
  displayName: string | null;
  phone: string | null;
  role: Role;
  roleChosen: boolean;
  status: AccountStatus;
  notificationPrefs: NotificationPrefs;
  createdAt: string;
};

/** ME-02 request: any subset of { displayName, phone, notificationPrefs }. `phone: null` clears it. */
export const updateMeSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9][0-9 .-]{7,18}$/, "nomor HP tidak valid")
      .nullable(),
    notificationPrefs: notificationPrefsSchema.partial().strict(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "nothing to update");
export type UpdateMe = z.infer<typeof updateMeSchema>;

/** ME-03 request. */
export const chooseRoleSchema = z.object({ role: z.enum(["tenant", "owner"]) }).strict();

/** ME-05 request. */
export const deleteMeSchema = z.object({ confirm: z.literal("HAPUS") }).strict();
