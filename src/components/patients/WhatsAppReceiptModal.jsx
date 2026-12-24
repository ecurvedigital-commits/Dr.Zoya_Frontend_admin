import { useMemo, useState } from "react";
import { useToast } from "../../context/contexts";
import { Button, Dialog, FormError, Input, Textarea } from "../ui";
import {
  buildWhatsAppWebUrl,
  canNativeSharePdfFile,
  normalizeWhatsAppPhone,
  triggerPdfDownload,
} from "../../utils/whatsapp";

/**
 * Reusable WhatsApp Web + PDF Receipt sharing modal (Admin Portal).
 * Works for both Product Sales receipts and Patient Treatment invoices.
 */
export default function WhatsAppReceiptModal({
  title,
  subtitle,
  initialPhone = "",
  initialMessage = "",
  defaultFilename = "receipt.pdf",
  buildPdfBlob,
  onClose,
}) {
  const toast = useToast();
  const [phoneInput, setPhoneInput] = useState(initialPhone || "");
  const [message, setMessage] = useState(initialMessage || "");
  const [busyMode, setBusyMode] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  const cleanPhone = useMemo(() => normalizeWhatsAppPhone(phoneInput), [phoneInput]);
  const supportsFileShare = useMemo(() => canNativeSharePdfFile(defaultFilename), [defaultFilename]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Receipt message copied");
    } catch {
      toast.error("Could not copy text");
    }
  };

  const handleDownloadOnly = async () => {
    if (!buildPdfBlob) return;
    setError("");
    setStatusMsg("");
    setBusyMode("download");
    try {
      const result = await buildPdfBlob();
      if (result?.blob) {
        triggerPdfDownload(result.blob, result.filename || defaultFilename);
        setStatusMsg(`Downloaded ${result.filename || defaultFilename}`);
      }
    } catch (e) {
      setError(e?.message || "Could not generate PDF receipt.");
    } finally {
      setBusyMode("");
    }
  };

  const handleSharePdfDirectly = async () => {
    if (!buildPdfBlob) return;
    setError("");
    setStatusMsg("");
    setBusyMode("share");
    try {
      const result = await buildPdfBlob();
      if (!result?.blob) throw new Error("PDF could not be generated.");
      const file = new File([result.blob], result.filename || defaultFilename, { type: "application/pdf" });
      await navigator.share({
        title: result.filename || defaultFilename,
        text: message,
        files: [file],
      });
      setStatusMsg("PDF shared successfully.");
    } catch (e) {
      if (e?.name !== "AbortError") {
        setError(e?.message || "Direct PDF share is not supported here. Use 'Download PDF & WhatsApp Web'.");
      }
    } finally {
      setBusyMode("");
    }
  };

  const handleDownloadAndWhatsAppWeb = async () => {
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
    setStatusMsg("");
    setBusyMode("pdf_wa");
    try {
      let filename = defaultFilename;
      if (buildPdfBlob) {
        const result = await buildPdfBlob();
        if (result?.blob) {
          filename = result.filename || defaultFilename;
          triggerPdfDownload(result.blob, filename);
        }
      }
      window.open(url, "_blank", "noopener,noreferrer");
      toast.success("PDF downloaded & WhatsApp Web opened");
      setStatusMsg(`PDF "${filename}" downloaded & WhatsApp Web opened — attach the downloaded PDF in chat.`);
    } catch (e) {
      setError(e?.message || "Could not prepare PDF receipt for WhatsApp Web.");
    } finally {
      setBusyMode("");
    }
  };

  const handleSendTextOnly = () => {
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
      title={title || "Share Receipt on WhatsApp"}
      subtitle={subtitle || "Send receipt summary & PDF via WhatsApp Web"}
      icon="whatsapp"
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="secondary" icon="copy" onClick={handleCopy}>
            Copy
          </Button>
          {buildPdfBlob && (
            <Button
              variant="secondary"
              icon="download"
              loading={busyMode === "download"}
              disabled={Boolean(busyMode)}
              onClick={handleDownloadOnly}
            >
              PDF
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={!cleanPhone || Boolean(busyMode)}
            onClick={handleSendTextOnly}
          >
            Text Only
          </Button>
          {supportsFileShare && buildPdfBlob && (
            <Button
              variant="success"
              icon="whatsapp"
              loading={busyMode === "share"}
              disabled={Boolean(busyMode)}
              onClick={handleSharePdfDirectly}
            >
              Share PDF
            </Button>
          )}
          <Button
            variant="success"
            icon="whatsapp"
            loading={busyMode === "pdf_wa"}
            disabled={!cleanPhone || Boolean(busyMode)}
            onClick={handleDownloadAndWhatsAppWeb}
          >
            Download PDF &amp; WhatsApp
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormError error={error} />
        {statusMsg && (
          <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
            {statusMsg}
          </p>
        )}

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

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-[11px] text-emerald-900">
          <b>PDF on WhatsApp Web:</b> Browser security prevents WhatsApp Web links from auto-attaching local files.{" "}
          <b>Download PDF &amp; WhatsApp</b> saves the official PDF receipt and opens chat so you can drop/attach it directly.
        </div>
      </div>
    </Dialog>
  );
}
