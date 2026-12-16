const confirmation = {
  not_requested: "No report email was requested.",
  pending: "Report email pending.",
  sending: "Report email submission in progress.",
  accepted: "The email provider accepted the report email. Inbox delivery is unconfirmed.",
  failed: "The report email could not be sent.",
  unknown: "The report email outcome is unknown. Do not resubmit.",
  disabled: "Report email is unavailable.",
};

export function emailNotice(status: unknown) {
  if (status === undefined) return confirmation.not_requested;
  return typeof status === "string" && Object.hasOwn(confirmation, status)
    ? confirmation[status as keyof typeof confirmation] : confirmation.unknown;
}
