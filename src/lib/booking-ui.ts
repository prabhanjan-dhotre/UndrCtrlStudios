// Shared display helpers for bookings/calendar/home — status colors, labels, IST formatting.
export const STATUS_LABEL: Record<string, string> = {
  enquiry: "Enquiry", tentative: "Tentative", confirmed: "Confirmed", in_progress: "In Progress",
  shoot_completed: "Shoot Completed", payment_completed: "Payment Completed", cancelled: "Cancelled", no_show: "No-show",
};
export const STATUS_COLOR: Record<string, { bg: string; ink: string }> = {
  enquiry: { bg: "#EFEDE8", ink: "#635B55" },
  tentative: { bg: "#F7E3C9", ink: "#8A4B12" },
  confirmed: { bg: "#D6ECDF", ink: "#1B5E3B" },
  in_progress: { bg: "#D3E4FA", ink: "#144A8F" },
  shoot_completed: { bg: "#E4DEF5", ink: "#4A3A86" },
  payment_completed: { bg: "#D7EDEA", ink: "#11564E" },
  cancelled: { bg: "#F3D9D5", ink: "#8A2A20" },
  no_show: { bg: "#F3D9D5", ink: "#8A2A20" },
};
export const SHOOT_TYPE_LABEL: Record<string, string> = {
  still: "Still", video: "Video", video_stills: "Video + Stills", podcast: "Podcast", other: "Other",
};

export function fmtDateIST(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}
export function fmtTimeIST(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
}
export function fmtDateTimeIST(iso: string): string {
  return `${fmtDateIST(iso)}, ${fmtTimeIST(iso)}`;
}
