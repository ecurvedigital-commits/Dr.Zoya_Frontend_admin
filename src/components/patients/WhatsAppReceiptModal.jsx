import { useMemo, useState } from "react";
import { useToast } from "../../context/contexts";
import { Button, Dialog, FormError, Input, Textarea } from "../ui";
import { buildWhatsAppWebUrl, normalizeWhatsAppPhone } from "../../utils/whatsapp";

/**
 * Reusable WhatsApp Web Receipt text sharing modal (Admin Portal).
 * Works for both Product Sales receipts and Patient Treatment invoices.
 */
export default function WhatsAppReceiptModal({
  title,
  subtitle,
  initialPhone = "",
  initialMessage = "",
  onClose,
}) {
  const toast = useToast();
  const [phoneInput, setPhoneInput] = useState(initialPhone || "");
  const [message, setMessage] = useState(initialMessage || "");
  const [error, setError] = useState("");

  const cleanPhone = useMemo(() => normalizeWhatsAppPhone(phoneInput), [phoneInput]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Receipt message copied");
    } catch {
      toast.error("Could not copy text");
    }
  };

  const handleOpenWhatsAppWeb = () => {
    if (!cleanPhone) {
      setError("Please enter a valid 10-digit WhatsApp mobile number.");
      return;
    }
    const url = buildWhatsAppWebUrl(cleanPhone, message);
    if (!url) {
      setError("Valid WhatsApp mobile number is required.");
      return;
    }
    setError("");
    window.open(url, "_blank", "noopener,noreferrer");
    onClose?.();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={title || "Send Receipt on WhatsApp"}
      subtitle={subtitle || "Send formatted receipt details via WhatsApp Web"}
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
            onClick={handleOpenWhatsAppWeb}
          >
            Open WhatsApp Web &amp; Send
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormError error={error} />

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">Patient WhatsApp Mobile Number *</span>
            {cleanPhone ? (
              <span className="text-[11px] font-bold text-emerald-700">+{cleanPhone}</span>
            ) : (
              <span className="text-[11px] font-semibold text-rose-600">Enter 10-digit mobile</span>
            )}
          </div>
          <Input
            type="tel"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="e.g. 9876543210"
          />
        </div>

        <Textarea
          label="Receipt Message Preview (Editable)"
          rows={9}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
    </Dialog>
  );
}
