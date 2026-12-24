export const WHATSAPP_TEMPLATES = [
  { id: "confirmation", label: "Appointment Confirmation" },
  { id: "reminder", label: "Visit Reminder" },
  { id: "reschedule", label: "Slot Updated / Rescheduled" },
];

export function normalizeWhatsAppPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return "";
}

export function formatTime12h(hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(String(hhmm).trim())) return hhmm || "";
  const [hStr, mStr] = String(hhmm).trim().split(":");
  const h = Number(hStr);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, "0")}:${mStr} ${ampm}`;
}

export function formatNiceDate(yyyyMmDd) {
  if (!yyyyMmDd) return "";
  const d = new Date(`${String(yyyyMmDd).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(yyyyMmDd);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function buildAppointmentWhatsAppMessage(apt, templateKey = "confirmation", clinicFallbackName = "DNA Skin & Dental Clinic") {
  if (!apt) return "";
  const branchName = apt.branch?.name || clinicFallbackName;
  const dateText = formatNiceDate(apt.appointmentDate);
  const timeText = formatTime12h(apt.appointmentTime);
  const serviceText = apt.serviceName || apt.appointmentType || apt.appointmentFor || "Consultation";
  const doctorLine = apt.doctorName ? `\n*Doctor:* ${apt.doctorName}` : "";
  const addrLine = apt.branch?.address ? `\n*Address:* ${apt.branch.address}` : "";
  const contactLine = apt.branch?.phone ? ` or call ${apt.branch.phone}` : "";

  if (templateKey === "reminder") {
    return (
      `Hello *${apt.patientName}*,\n\n` +
      `This is a gentle reminder for your upcoming appointment at *${branchName}*.\n\n` +
      `*Appointment No:* ${apt.appointmentNumber}\n` +
      `*Date:* ${dateText}\n` +
      `*Time:* ${timeText}\n` +
      `*Treatment:* ${serviceText}${doctorLine}${addrLine}\n\n` +
      `Please arrive 10 minutes early. Reply here${contactLine} if you need any assistance.\n\n` +
      `Thank you,\n*DNA Skin & Dental Clinic*`
    );
  }

  if (templateKey === "reschedule") {
    return (
      `Hello *${apt.patientName}*,\n\n` +
      `Your appointment slot at *${branchName}* has been *UPDATED*:\n\n` +
      `*Appointment No:* ${apt.appointmentNumber}\n` +
      `*New Date:* ${dateText}\n` +
      `*New Time:* ${timeText}\n` +
      `*Treatment:* ${serviceText}${doctorLine}${addrLine}\n\n` +
      `Please reply to confirm this timing${contactLine}.\n\n` +
      `Thank you,\n*DNA Skin & Dental Clinic*`
    );
  }

  return (
    `Hello *${apt.patientName}*,\n\n` +
    `Your appointment at *${branchName}* is *CONFIRMED*.\n\n` +
    `*Appointment No:* ${apt.appointmentNumber}\n` +
    `*Date:* ${dateText}\n` +
    `*Time:* ${timeText}\n` +
    `*Treatment:* ${serviceText}${doctorLine}${addrLine}\n\n` +
    `Please arrive 10 minutes before your slot. Reply to this message${contactLine} for any changes.\n\n` +
    `Thank you,\n*DNA Skin & Dental Clinic*`
  );
}

export function buildWhatsAppWebUrl(rawPhone, messageText) {
  const phone = normalizeWhatsAppPhone(rawPhone);
  if (!phone) return "";
  return `https://wa.me/${phone}?text=${encodeURIComponent(messageText || "")}`;
}
