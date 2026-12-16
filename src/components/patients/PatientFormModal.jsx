import { useEffect, useRef, useState } from "react";
import { patientsApi } from "../../api/services";
import { assetUrl } from "../../api/axios";
import Icon from "../Icon";
import { Button, Dialog, Field, FormError, IconButton, Input, Select, Textarea } from "../ui";
import { useAuth, useToast } from "../../context/contexts";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-", "Unknown"];
const PATIENT_TYPES = ["New patient", "Returning", "VIP", "Corporate"];
const REFERENCES = ["Walk-in", "Doctor Referral", "Patient Referral", "Google / Search", "Instagram / Social", "Other"];

function ageFromDobString(dobStr) {
  if (!dobStr || !/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) return "";
  const [y, m, d] = dobStr.split("-").map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age >= 0 && age <= 130 ? String(age) : "";
}

export default function PatientFormModal({
  open = true,
  patient = null,
  nextPatientCode = "P1",
  alertPresets: initialPresets = [],
  onClose,
  onSaved,
  canDeleteAlerts = true,
}) {
  const isEdit = Boolean(patient);
  const toast = useToast();
  const { branches = [], activeBranchId = "all" } = useAuth();
  const activeBranches = branches.filter((b) => b.isActive !== false);
  const [branchId, setBranchId] = useState(
    patient?.branch?.id ||
      (activeBranchId !== "all" ? activeBranchId : "") ||
      activeBranches.find((b) => b.isDefault)?.id ||
      activeBranches[0]?.id ||
      "",
  );

  const [patientCode, setPatientCode] = useState(patient?.patientCode || nextPatientCode);
  const [firstName, setFirstName] = useState(patient?.firstName || "");
  const [middleName, setMiddleName] = useState(patient?.middleName || "");
  const [lastName, setLastName] = useState(patient?.lastName || "");
  const [gender, setGender] = useState(patient?.gender || "Female");
  const [dateOfBirth, setDateOfBirth] = useState(patient?.dateOfBirth || "");
  const [age, setAge] = useState(patient?.age != null ? String(patient.age) : "");
  const [bloodGroup, setBloodGroup] = useState(patient?.bloodGroup || "");

  const [phone, setPhone] = useState(patient?.phone || "");
  const [secondaryPhone, setSecondaryPhone] = useState(patient?.secondaryPhone || "");
  const [email, setEmail] = useState(patient?.email || "");

  const [address, setAddress] = useState(patient?.address || "");
  const [locality, setLocality] = useState(patient?.locality || "");
  const [city, setCity] = useState(patient?.city || "");
  const [zipCode, setZipCode] = useState(patient?.zipCode || "");

  const [reference, setReference] = useState(patient?.reference || "");
  const [patientType, setPatientType] = useState(patient?.patientType || "New patient");

  // Photo state (File upload OR Webcam Capture OR Existing)
  const [imageFile, setImageFile] = useState(null);
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [removePhoto, setRemovePhoto] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  // Medical alerts panel
  const [presets, setPresets] = useState(initialPresets);
  const [alertSearch, setAlertSearch] = useState("");
  const [selectedAlerts, setSelectedAlerts] = useState(patient?.medicalAlerts || []);
  const [otherHistory, setOtherHistory] = useState(patient?.otherHistory || "");
  const [showNewAlertInput, setShowNewAlertInput] = useState(false);
  const [newAlertText, setNewAlertText] = useState("");
  const [editingPresetId, setEditingPresetId] = useState("");
  const [editingPresetLabel, setEditingPresetLabel] = useState("");
  const [busyAlert, setBusyAlert] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialPresets.length > 0) return;
    let cancelled = false;
    patientsApi
      .listAlertPresets()
      .then((res) => {
        if (!cancelled) setPresets(res.items || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialPresets.length]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const openCamera = async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError("Could not open camera. Please check browser permissions or upload a photo file.");
    }
  };

  const capturePhoto = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const canvas = document.createElement("canvas");
    canvas.width = vid.videoWidth || 640;
    canvas.height = vid.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
    setPhotoDataUrl(dataUrl);
    setImageFile(null);
    setRemovePhoto(false);
    stopCamera();
  };

  const toggleAlert = (label) => {
    setSelectedAlerts((prev) =>
      prev.some((x) => x.toLowerCase() === label.toLowerCase())
        ? prev.filter((x) => x.toLowerCase() !== label.toLowerCase())
        : [...prev, label],
    );
  };

  const handleCreatePreset = async () => {
    const val = newAlertText.trim();
    if (val.length < 2) return;
    setBusyAlert(true);
    try {
      const res = await patientsApi.createAlertPreset(val);
      setPresets((prev) => [...prev, res.item].sort((a, b) => a.label.localeCompare(b.label)));
      if (!selectedAlerts.some((x) => x.toLowerCase() === res.item.label.toLowerCase())) {
        setSelectedAlerts((prev) => [...prev, res.item.label]);
      }
      setNewAlertText("");
      setShowNewAlertInput(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyAlert(false);
    }
  };

  const handleRenamePreset = async (preset) => {
    const val = editingPresetLabel.trim();
    if (val.length < 2) return;
    setBusyAlert(true);
    try {
      const res = await patientsApi.updateAlertPreset(preset.id, val);
      setPresets((prev) => prev.map((p) => (p.id === preset.id ? res.item : p)));
      setSelectedAlerts((prev) => prev.map((x) => (x === preset.label ? res.item.label : x)));
      setEditingPresetId("");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyAlert(false);
    }
  };

  const handleDeletePreset = async (preset) => {
    setBusyAlert(true);
    try {
      await patientsApi.deleteAlertPreset(preset.id);
      setPresets((prev) => prev.filter((p) => p.id !== preset.id));
      setSelectedAlerts((prev) => prev.filter((x) => x !== preset.label));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyAlert(false);
    }
  };

  const previewSrc = photoDataUrl
    ? photoDataUrl
    : imageFile
      ? URL.createObjectURL(imageFile)
      : !removePhoto && patient?.photoUrl
        ? assetUrl(patient.photoUrl)
        : "";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!firstName.trim()) return setError("First name is required.");
    if (!phone.trim() || phone.trim().length < 5) return setError("Valid phone number is required.");
    if (age === "" && !dateOfBirth) return setError("Please enter Age or Date of Birth.");

    setSaving(true);
    try {
      const payload = {
        ...(isEdit ? {} : { patientCode: patientCode.trim().toUpperCase() || undefined, ...(branchId ? { branchId } : {}) }),
        firstName: firstName.trim(),
        middleName: middleName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        gender,
        dateOfBirth: dateOfBirth || undefined,
        age: age !== "" ? Number(age) : undefined,
        bloodGroup: bloodGroup || undefined,
        phone: phone.trim(),
        secondaryPhone: secondaryPhone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        locality: locality.trim() || undefined,
        city: city.trim() || undefined,
        zipCode: zipCode.trim() || undefined,
        reference: reference.trim() || undefined,
        patientType,
        medicalAlerts: selectedAlerts,
        otherHistory: otherHistory.trim() || undefined,
        ...(photoDataUrl && !imageFile ? { photoDataUrl } : {}),
        ...(isEdit && removePhoto ? { removePhoto: true } : {}),
      };

      const res = isEdit
        ? await patientsApi.update(patient.id, payload, imageFile || null)
        : await patientsApi.create(payload, imageFile || null);
      toast.success(isEdit ? `Updated ${res.patient.fullName}` : `Patient ${res.patient.patientCode} registered`);
      stopCamera();
      onSaved?.(res.patient);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const filteredPresets = presets.filter((p) =>
    !alertSearch.trim() ? true : p.label.toLowerCase().includes(alertSearch.trim().toLowerCase()),
  );

  return (
    <Dialog
      open={open}
      onClose={() => {
        stopCamera();
        onClose();
      }}
      title={isEdit ? `Edit Patient · ${patient.patientCode}` : "Add Patient"}
      subtitle="Register patient demographics, contact details, photo, and clinical medical alerts"
      icon="users"
      maxWidth="max-w-5xl"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              stopCamera();
              onClose();
            }}
          >
            Cancel
          </Button>
          <Button type="submit" form="patient-form-main" icon="check" loading={saving}>
            {isEdit ? "Save Changes" : "Save Patient"}
          </Button>
        </>
      }
    >
      <form id="patient-form-main" onSubmit={handleSubmit} className="space-y-4">
        <FormError message={error} />

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left 8 cols: Patient Fields */}
          <div className="space-y-4 lg:col-span-8">
            {/* BASIC DETAILS */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Basic Details</p>
                {!isEdit && activeBranches.length > 1 && (
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                    <span>Branch:</span>
                    <select
                      value={branchId}
                      onChange={(e) => setBranchId(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-indigo-700"
                    >
                      {activeBranches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <Field label="Patient Id" required>
                  <Input
                    value={patientCode}
                    disabled={isEdit}
                    onChange={(e) => setPatientCode(e.target.value.toUpperCase())}
                    placeholder="P1"
                  />
                </Field>
                <Field label="First name" required>
                  <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Enter first name" />
                </Field>
                <Field label="Middle name">
                  <Input value={middleName} onChange={(e) => setMiddleName(e.target.value)} placeholder="Middle name" />
                </Field>
                <Field label="Last name">
                  <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" />
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <Field label="Gender" required>
                  <Select value={gender} onChange={(e) => setGender(e.target.value)}>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </Select>
                </Field>
                <Field label="Date of birth">
                  <Input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDateOfBirth(val);
                      const derived = ageFromDobString(val);
                      if (derived !== "") setAge(derived);
                    }}
                  />
                </Field>
                <Field label="Age" required>
                  <Input type="number" min="0" max="130" value={age} onChange={(e) => setAge(e.target.value)} placeholder="Enter age" />
                </Field>
                <Field label="Blood group">
                  <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                    <option value="">Select...</option>
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </div>

            {/* CONTACT DETAILS */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Contact Details</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Phone" required>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Enter phone" />
                </Field>
                <Field label="Secondary Phone">
                  <Input value={secondaryPhone} onChange={(e) => setSecondaryPhone(e.target.value)} placeholder="Secondary phone" />
                </Field>
                <Field label="Email">
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter email" />
                </Field>
              </div>
            </div>

            {/* ADDRESS */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Address</p>
              <Field label="Address">
                <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House no, street, landmark" />
              </Field>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Locality">
                  <Input value={locality} onChange={(e) => setLocality(e.target.value)} placeholder="Enter locality" />
                </Field>
                <Field label="City">
                  <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Enter city" />
                </Field>
                <Field label="Zip-code">
                  <Input value={zipCode} onChange={(e) => setZipCode(e.target.value)} placeholder="Pin code" />
                </Field>
              </div>
            </div>

            {/* ADDITIONAL DETAILS + PHOTO / CAMERA */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Additional Details</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Reference">
                  <Select value={reference} onChange={(e) => setReference(e.target.value)}>
                    <option value="">Select reference...</option>
                    {REFERENCES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Patient Type">
                  <Select value={patientType} onChange={(e) => setPatientType(e.target.value)}>
                    {PATIENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-bold text-slate-600">Patient Photo</span>
                <div className="flex flex-wrap items-center gap-3">
                  {previewSrc ? (
                    <img src={previewSrc} alt="Patient preview" className="h-14 w-14 rounded-xl border border-slate-200 object-cover" />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-slate-400">
                      <Icon name="user" className="h-6 w-6" />
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setImageFile(f);
                        setPhotoDataUrl("");
                        setRemovePhoto(false);
                      }
                    }}
                  />
                  <Button type="button" variant="secondary" size="sm" icon="upload" onClick={() => fileInputRef.current?.click()}>
                    Browse Photo
                  </Button>
                  <Button type="button" size="sm" icon="camera" onClick={cameraOpen ? stopCamera : openCamera}>
                    {cameraOpen ? "Close Camera" : "Open Camera"}
                  </Button>
                  {previewSrc && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setImageFile(null);
                        setPhotoDataUrl("");
                        setRemovePhoto(true);
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
                {cameraError && <p className="mt-1.5 text-xs font-semibold text-rose-600">{cameraError}</p>}
                {cameraOpen && (
                  <div className="mt-3 rounded-xl border border-indigo-200 bg-slate-950 p-3 text-center">
                    <video ref={videoRef} autoPlay playsInline muted className="mx-auto max-h-56 rounded-lg" />
                    <div className="mt-2.5 flex justify-center gap-2">
                      <Button type="button" size="sm" icon="camera" onClick={capturePhoto}>
                        Capture Photo
                      </Button>
                      <Button type="button" variant="secondary" size="sm" onClick={stopCamera}>
                        Cancel Camera
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right 4 cols: Medical Alerts */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 h-full flex flex-col">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-extrabold text-slate-900">Medical Alert</h4>
                <Button type="button" size="sm" icon="plus" onClick={() => setShowNewAlertInput((s) => !s)}>
                  Add New
                </Button>
              </div>

              {showNewAlertInput && (
                <div className="flex gap-1.5">
                  <Input
                    value={newAlertText}
                    onChange={(e) => setNewAlertText(e.target.value)}
                    placeholder="e.g. Penicillin Allergy"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleCreatePreset();
                      }
                    }}
                  />
                  <Button type="button" size="sm" loading={busyAlert} onClick={handleCreatePreset}>
                    Add
                  </Button>
                </div>
              )}

              <Input value={alertSearch} onChange={(e) => setAlertSearch(e.target.value)} placeholder="Search alerts..." />

              <div className="max-h-72 flex-1 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
                {filteredPresets.map((p) => {
                  const checked = selectedAlerts.some((x) => x.toLowerCase() === p.label.toLowerCase());
                  const isEditingThis = editingPresetId === p.id;
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-slate-50">
                      {isEditingThis ? (
                        <div className="flex flex-1 items-center gap-1">
                          <Input
                            value={editingPresetLabel}
                            onChange={(e) => setEditingPresetLabel(e.target.value)}
                            className="h-7 text-xs"
                          />
                          <IconButton icon="check" title="Save" onClick={() => handleRenamePreset(p)} />
                          <IconButton icon="x" title="Cancel" onClick={() => setEditingPresetId("")} />
                        </div>
                      ) : (
                        <>
                          <label className="flex flex-1 cursor-pointer items-center gap-2 font-medium text-slate-700">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleAlert(p.label)}
                              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                            />
                            <span>{p.label}</span>
                          </label>
                          <div className="flex items-center gap-0.5">
                            <IconButton
                              icon="edit"
                              title="Edit option"
                              onClick={() => {
                                setEditingPresetId(p.id);
                                setEditingPresetLabel(p.label);
                              }}
                            />
                            {canDeleteAlerts && (
                              <IconButton icon="trash" tone="rose" title="Delete option" onClick={() => handleDeletePreset(p)} />
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
                {filteredPresets.length === 0 && (
                  <p className="p-4 text-center text-xs text-slate-400">No alerts match your search.</p>
                )}
              </div>

              <Field label="Other History">
                <Textarea
                  rows={3}
                  value={otherHistory}
                  onChange={(e) => setOtherHistory(e.target.value)}
                  placeholder="Surgeries, ongoing medications, allergies, notes..."
                />
              </Field>
            </div>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
