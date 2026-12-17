// settings-user-details.tsx
// The signed-in user's details card at the top of the settings dialog: name, mobile number, role (badges) and email.
// Which fields show comes from config.layout.userDetailFields (or the SettingsMenu prop); it is hidden without a user.
import type { ReactElement } from "react";
import { useUi } from "../context/use-ui.ts";
import type { AuthUser } from "../interfaces/app-types.ts";
import type { UserDetailField } from "../interfaces/ui-config.ts";
import { authUserSignal } from "../state/auth-service.ts";
/** All the fields, in display order: the default of userDetailFields. */
export const ALL_USER_DETAIL_FIELDS: UserDetailField[] = ["name", "mobile", "role", "email"];
/** Translation key of each field's label. */
const FIELD_LABEL_KEYS: Record<UserDetailField, string> = {
  name: "ui.name",
  mobile: "ui.mobileNumber",
  role: "ui.role",
  email: "ui.email",
};
/** The roles to show: roles, else the persona. */
function readRoles(user: AuthUser): string[] {
  if (user.roles && user.roles.length > 0) {
    return user.roles;
  }
  return user.persona ? [user.persona] : [];
}
/** The text value of a field ("" when the user has none). */
function readFieldText(user: AuthUser, field: UserDetailField): string {
  if (field === "name") {
    return user.name ?? "";
  }
  if (field === "mobile") {
    return user.mobile ?? "";
  }
  return user.email ?? "";
}
/** The role badges. */
function buildRoleBadges(roles: string[]): ReactElement[] {
  const badges: ReactElement[] = [];
  for (const role of roles) {
    const badge = (
      <span key={role} className="badge badge-soft badge-primary text-[11px]">
        {role}
      </span>
    );
    badges.push(badge);
  }
  return badges;
}
/** Builds one label + value cell; a field without a value is left out (null). */
function buildFieldCell(user: AuthUser, field: UserDetailField, label: string): ReactElement | null {
  const isRole = field === "role";
  const roles = readRoles(user);
  const text = readFieldText(user, field);
  const hasValue = isRole ? roles.length > 0 : text !== "";
  if (!hasValue) {
    return null;
  }
  const value = isRole ? <div className="flex flex-wrap gap-1">{buildRoleBadges(roles)}</div> : <p className="break-words text-xs font-semibold">{text}</p>;
  return (
    <div key={field} className="min-w-0">
      <p className="mb-1 text-xs uppercase tracking-wide opacity-60">{label}</p>
      {value}
    </div>
  );
}
export interface SettingsUserDetailsProps {
  /** Fields to show, in the order given. Default: name, mobile, role, email. */
  fields?: UserDetailField[];
}
export function SettingsUserDetails(props: SettingsUserDetailsProps) {
  const { fields = ALL_USER_DETAIL_FIELDS } = props;
  const { t } = useUi();
  const user = authUserSignal.value;
  if (!user) {
    return null;
  }
  const cells: ReactElement[] = [];
  for (const field of fields) {
    const labelKey = FIELD_LABEL_KEYS[field];
    const label = t(labelKey);
    const cell = buildFieldCell(user, field, label);
    if (cell) {
      cells.push(cell);
    }
  }
  if (cells.length === 0) {
    return null;
  }
  return (
    <section aria-label={t("ui.userDetails")} className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-box border border-base-300 bg-base-200/50 p-4">
      {cells}
    </section>
  );
}
