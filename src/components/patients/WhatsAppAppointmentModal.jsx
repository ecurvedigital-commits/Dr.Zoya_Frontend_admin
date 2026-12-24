import { useState } from "react";
import { financeApi } from "../../api/services";
import { useAuth, useToast } from "../../context/contexts";
import Icon from "../Icon";
import { Button, Dialog, FormError, Textarea } from "../ui";
import {
  WHATSAPP_TEMPLATES,
  buildAppointmentWhatsAppMessage,
  buildWhatsAppWebUrl,
  normalizeWhatsAppPhone,
} from "../../utils/whatsapp";
import { formatDateTime } from "../../utils/format";

export default function WhatsAppAppointmentModal({ appointment, onClose, onSent }) {
  const toast = useToast();
  const { clinicName } = useAuth();
  const [templateKey, setTemplateKey] = useState("confirmation");
  const [message, setMessage] = useState(() =>
    buildAppointmentWhatsAppMessage(appointment, "confirmation", clinicName || "DNA Skin & Dental Clinic"),
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  if (!appointment) return null;

  const cleanPhone = normalizeWhatsAppPhone(appointment.patientPhone);
  const waUrl = buildWhatsAppWebUrl(appointment.patientPhone, message);

  const handleTemplateChange = (key) => {
    setTemplateKey(key);
    setMessage(buildAppointmentWhatsAppMessage(appointment, key, clinicName || "DNA Skin & Dental Clinic"));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Message copied to clipboard");
    } catch {
      toast.error("Could not copy text");
    }
  };

  const handleSendWhatsAppWeb = async () => {
    if (!cleanPhone || !waUrl) {
      setError("Valid 10-digit patient phone number is required for WhatsApp Web.");
      return;
    }
    setError("");
    window.open(waUrl, "_blank", "noopener,noreferrer");
    setSending(true);
    try {
      const res = await financeApi.logAppointmentWhatsApp(appointment.id, { templateKey });
      toast.success(`WhatsApp Web opened & logged for ${appointment.patientName}`);
      onSent?.(res.appointment);
      onClose();
    } catch (err) {
      setError(err.message || "WhatsApp Web opened, but sent status could not be logged.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Send WhatsApp via WhatsApp Web"
      subtitle={`${appointment.patientName} · ${cleanPhone ? `+${cleanPhone}` : "Invalid / missing phone"}`}
      icon="whatsapp"
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="secondary" icon="copy" onClick={handleCopy}>
            Copy Text
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="success"
            icon="whatsapp"
            disabled={!cleanPhone}
            loading={sending}
            onClick={handleSendWhatsAppWeb}
          >
            Open WhatsApp Web &amp; Send
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormError error={error} />

        {appointment.whatsappSentCount > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800">
            <Icon name="check" className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Sent <b>{appointment.whatsappSentCount}×</b>
              {appointment.whatsappLastSentByName ? ` · Last by ${appointment.whatsappLastSentByName}` : ""}
              {appointment.whatsappLastSentAt ? ` (${formatDateTime(appointment.whatsappLastSentAt)})` : ""}
            </span>
          </div>
        )}

        <div>
          <p className="mb-1.5 text-xs font-bold text-slate-700">Message Template</p>
          <div className="grid grid-cols-3 gap-2">
            {WHATSAPP_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleTemplateChange(tpl.id)}
                className={`cursor-pointer rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                  templateKey === tpl.id
                    ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            Preview &amp; Edit Message
          </label>
          <Textarea
            rows={9}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="text-xs leading-relaxed font-sans"
          />
        </div>
      </div>
    </Dialog>
  );
}
