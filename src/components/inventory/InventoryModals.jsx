import { useEffect, useState } from "react";
import { inventoryApi } from "../../api/services";
import { assetUrl } from "../../api/axios";
import { useAuth, useToast } from "../../context/contexts";
import { clinicDateKey, compact, fieldErrors, formatMoney } from "../../utils/format";
import { PRODUCT_UNITS, newIdempotencyKey } from "../../utils/inventory";
import { Button, Dialog, Field, FormError, Input, Select, Textarea } from "../ui";
import Icon from "../Icon";

/* ------------------------------------------------------------------ */
/* Category Modal                                                      */
/* ------------------------------------------------------------------ */

export function CategoryFormModal({ open, category, categories = [], onClose, onSaved }) {
  const isEdit = !!category;
  const toast = useToast();
  const [form, setForm] = useState({
    name: category?.name || "",
    description: category?.description || "",
    parent: category?.parent?.id || "",
    isActive: category?.isActive ?? true,
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (ev) => {
    ev.preventDefault();
    if (form.name.trim().length < 2) return setErrors({ name: "Category name must be at least 2 characters" });
    setSaving(true);
    setErrors({});
    setError(null);
    try {
      const payload = {
        name: form.name.trim(),
        ...(!isEdit && form.branchId ? { branchId: form.branchId } : {}),
        description: form.description.trim() || null,
        parent: form.parent || null,
        isActive: form.isActive,
      };
      const res = isEdit
        ? await inventoryApi.updateCategory(category.id, payload)
        : await inventoryApi.createCategory(payload);
      toast.success(isEdit ? "Category updated" : "Category created");
      onSaved?.(res.category);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${category.name}` : "Add category"}
      icon="tag"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="category-form" loading={saving} icon="check">
            {isEdit ? "Save changes" : "Create category"}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />
        <Field label="Category name *" error={errors.name}>
          <Input value={form.name} onChange={set("name")} placeholder="e.g. Skincare Consumables" invalid={!!errors.name} autoFocus />
        </Field>
        <Field label="Parent category (optional)" error={errors.parent}>
          <Select value={form.parent} onChange={set("parent")}>
            <option value="">None (top-level category)</option>
            {categories
              .filter((c) => c.id !== category?.id)
              .map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
          </Select>
        </Field>
        <Field label="Description" error={errors.description}>
          <Textarea value={form.description} onChange={set("description")} placeholder="Optional notes about items in this category" />
        </Field>
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Supplier Modal                                                      */
/* ------------------------------------------------------------------ */

export function SupplierFormModal({ open, supplier, onClose, onSaved }) {
  const isEdit = !!supplier;
  const toast = useToast();
  const [form, setForm] = useState({
    name: supplier?.name || "",
    code: supplier?.code || "",
    contactPerson: supplier?.contactPerson || "",
    phone: supplier?.phone || "",
    alternatePhone: supplier?.alternatePhone || "",
    email: supplier?.email || "",
    gstin: supplier?.gstin || "",
    pan: supplier?.pan || "",
    paymentTerms: supplier?.paymentTerms || "",
    address: supplier?.address || "",
    city: supplier?.city || "",
    state: supplier?.state || "",
    pincode: supplier?.pincode || "",
    notes: supplier?.notes || "",
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (ev) => {
    ev.preventDefault();
    const v = {};
    if (form.name.trim().length < 2) v.name = "Supplier name is required";
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email.trim())) v.email = "Invalid email format";
    if (form.gstin && !/^[0-9A-Za-z]{15}$/.test(form.gstin.trim())) v.gstin = "GSTIN must be 15 alphanumeric characters";
    setErrors(v);
    if (Object.keys(v).length) return;

    setSaving(true);
    setError(null);
    try {
      const payload = isEdit
        ? {
            name: form.name.trim(),
            contactPerson: form.contactPerson.trim() || null,
            phone: form.phone.trim() || null,
            alternatePhone: form.alternatePhone.trim() || null,
            email: form.email.trim() || null,
            gstin: form.gstin.trim().toUpperCase() || null,
            pan: form.pan.trim().toUpperCase() || null,
            paymentTerms: form.paymentTerms.trim() || null,
            address: form.address.trim() || null,
            city: form.city.trim() || null,
            state: form.state.trim() || null,
            pincode: form.pincode.trim() || null,
            notes: form.notes.trim() || null,
          }
        : compact({
            ...form,
            name: form.name.trim(),
            code: form.code.trim().toUpperCase(),
            gstin: form.gstin.trim().toUpperCase(),
            pan: form.pan.trim().toUpperCase(),
            email: form.email.trim(),
          });
      const res = isEdit
        ? await inventoryApi.updateSupplier(supplier.id, payload)
        : await inventoryApi.createSupplier(payload);
      toast.success(isEdit ? "Supplier updated" : "Supplier added");
      onSaved?.(res.supplier);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${supplier.name}` : "Add supplier"}
      subtitle={isEdit ? supplier.code : "Leave supplier code blank to auto-generate (e.g. SUP-1001)"}
      icon="truck"
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="supplier-form" loading={saving} icon="check">
            {isEdit ? "Save changes" : "Create supplier"}
          </Button>
        </>
      }
    >
      <form id="supplier-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2"><FormError error={error} /></div>
        <Field label="Supplier / Vendor Name *" error={errors.name}>
          <Input value={form.name} onChange={set("name")} placeholder="MedPlus Healthcare Pvt Ltd" invalid={!!errors.name} autoFocus />
        </Field>
        <Field label="Supplier Code" error={errors.code}>
          <Input value={form.code} onChange={set("code")} placeholder="Auto-generate" disabled={isEdit} invalid={!!errors.code} />
        </Field>
        <Field label="Contact Person" error={errors.contactPerson}>
          <Input value={form.contactPerson} onChange={set("contactPerson")} placeholder="Rajesh Verma" />
        </Field>
        <Field label="Phone" error={errors.phone}>
          <Input value={form.phone} onChange={set("phone")} placeholder="+91 98XXXXXXXX" />
        </Field>
        <Field label="Email" error={errors.email}>
          <Input type="email" value={form.email} onChange={set("email")} placeholder="orders@vendor.com" invalid={!!errors.email} />
        </Field>
        <Field label="Alternate Phone" error={errors.alternatePhone}>
          <Input value={form.alternatePhone} onChange={set("alternatePhone")} placeholder="Optional" />
        </Field>
        <Field label="GSTIN" error={errors.gstin} hint="15-character GST number">
          <Input value={form.gstin} onChange={set("gstin")} maxLength={15} placeholder="27ABCDE1234F1Z5" invalid={!!errors.gstin} />
        </Field>
        <Field label="Payment Terms" error={errors.paymentTerms}>
          <Input value={form.paymentTerms} onChange={set("paymentTerms")} placeholder="Net 30 / Immediate" />
        </Field>
        <Field label="Address" error={errors.address} className="sm:col-span-2">
          <Input value={form.address} onChange={set("address")} placeholder="Street address, building, area" />
        </Field>
        <Field label="City" error={errors.city}>
          <Input value={form.city} onChange={set("city")} placeholder="Mumbai" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="State" error={errors.state}>
            <Input value={form.state} onChange={set("state")} placeholder="Maharashtra" />
          </Field>
          <Field label="Pincode" error={errors.pincode}>
            <Input value={form.pincode} onChange={set("pincode")} placeholder="400001" />
          </Field>
        </div>
        <Field label="Notes" error={errors.notes} className="sm:col-span-2">
          <Textarea value={form.notes} onChange={set("notes")} placeholder="Delivery schedule or account details" />
        </Field>
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Product Modal                                                       */
/* ------------------------------------------------------------------ */

export function ProductFormModal({ open, product, categories = [], locations = [], onClose, onSaved }) {
  const isEdit = !!product;
  const toast = useToast();
  const { branches = [], activeBranchId = "all" } = useAuth();
  const activeBranches = branches.filter((b) => b.isActive !== false);
  const defaultBranchId =
    product?.branch?.id ||
    (activeBranchId !== "all" ? activeBranchId : "") ||
    activeBranches.find((b) => b.isDefault)?.id ||
    activeBranches[0]?.id ||
    "";
  const [form, setForm] = useState({
    name: product?.name || "",
    branchId: defaultBranchId,
    productCode: product?.productCode || "",
    sku: product?.sku || "",
    barcode: product?.barcode || "",
    category: product?.category?.id || categories[0]?.id || "",
    subcategory: product?.subcategory || "",
    brand: product?.brand || "",
    description: product?.description || "",
    unit: product?.unit || "pcs",
    purchasePrice: product?.purchasePrice ?? "",
    sellingPrice: product?.sellingPrice ?? "",
    taxPercent: product?.taxPercent ?? "0",
    hsnCode: product?.hsnCode || "",
    minStock: product?.minStock ?? "5",
    reorderLevel: product?.reorderLevel ?? "10",
    trackBatch: product?.trackBatch ?? false,
    trackExpiry: product?.trackExpiry ?? false,
    status: product?.status || "active",
    imageUrl: product?.hasUploadedImage ? "" : product?.imageUrl || "",
    initialStock: "0",
    locationId: locations.find((l) => l.isDefault)?.id || locations[0]?.id || "",
    batchNumber: "",
    manufacturingDate: "",
    expiryDate: "",
  });
  const [filePreview, setFilePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const previewUrl = filePreview || (!removeImage && product?.imageUrl ? assetUrl(product.imageUrl) : form.imageUrl || null);

  useEffect(() => {
    return () => {
      if (filePreview) URL.revokeObjectURL(filePreview);
    };
  }, [filePreview]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (ev) => {
    ev.preventDefault();
    const v = {};
    if (form.name.trim().length < 2) v.name = "Product name is required";
    if (!form.category) v.category = "Select a category";
    if (form.purchasePrice === "" || Number(form.purchasePrice) < 0) v.purchasePrice = "Enter valid purchase price";
    if (form.sellingPrice === "" || Number(form.sellingPrice) < 0) v.sellingPrice = "Enter valid selling price";
    if (!isEdit && Number(form.initialStock) > 0) {
      if ((form.trackBatch || form.trackExpiry) && !form.batchNumber.trim()) {
        v.batchNumber = "Batch number required for initial stock";
      }
      if (form.trackExpiry && !form.expiryDate) {
        v.expiryDate = "Expiry date required for initial stock";
      }
    }
    setErrors(v);
    if (Object.keys(v).length) return;

    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: form.name.trim(),
        ...(!isEdit && form.branchId ? { branchId: form.branchId } : {}),
        ...(form.productCode.trim() ? { productCode: form.productCode.trim().toUpperCase() } : {}),
        sku: form.sku.trim() || null,
        barcode: form.barcode.trim() || null,
        category: form.category,
        subcategory: form.subcategory.trim() || null,
        brand: form.brand.trim() || null,
        description: form.description.trim() || null,
        unit: form.unit.trim() || "pcs",
        purchasePrice: Number(form.purchasePrice),
        sellingPrice: Number(form.sellingPrice),
        taxPercent: Number(form.taxPercent || 0),
        hsnCode: form.hsnCode.trim() || null,
        minStock: Number(form.minStock || 0),
        reorderLevel: Number(form.reorderLevel || 0),
        trackBatch: Boolean(form.trackBatch || form.trackExpiry),
        trackExpiry: Boolean(form.trackExpiry),
        status: form.status,
        ...(form.imageUrl.trim() ? { imageUrl: form.imageUrl.trim() } : isEdit ? { imageUrl: null } : {}),
        ...(isEdit && removeImage ? { removeImage: true } : {}),
      };

      if (!isEdit && Number(form.initialStock) > 0) {
        payload.initialStock = Number(form.initialStock);
        if (form.locationId) payload.locationId = form.locationId;
        if (form.batchNumber.trim()) payload.batchNumber = form.batchNumber.trim();
        if (form.manufacturingDate) payload.manufacturingDate = form.manufacturingDate;
        if (form.expiryDate) payload.expiryDate = form.expiryDate;
      }

      const res = isEdit
        ? await inventoryApi.updateProduct(product.id, payload, imageFile)
        : await inventoryApi.createProduct(payload, imageFile);
      toast.success(isEdit ? "Product updated" : "Product created");
      onSaved?.(res.product);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${product.name}` : "Add product"}
      subtitle={isEdit ? `${product.productCode} · stock is updated via Stock Inward / Adjustment` : "Leave Product Code blank to auto-generate (e.g. PRD-1001)"}
      icon="box"
      maxWidth="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="product-form" loading={saving} icon="check">
            {isEdit ? "Save changes" : "Create product"}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} className="space-y-5" noValidate>
        <FormError error={error} />

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Product Name *" error={errors.name} className={isEdit || activeBranches.length <= 1 ? "sm:col-span-2" : ""}>
            <Input value={form.name} onChange={set("name")} placeholder="e.g. Hyaluronic Acid Serum 30ml" invalid={!!errors.name} autoFocus />
          </Field>
          {!isEdit && activeBranches.length > 1 && (
            <Field label="Clinic Branch *" error={errors.branchId}>
              <Select value={form.branchId} onChange={set("branchId")}>
                {activeBranches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Product Code" error={errors.productCode}>
            <Input value={form.productCode} onChange={set("productCode")} placeholder="Auto-generate" invalid={!!errors.productCode} />
          </Field>
          <Field label="Category *" error={errors.category}>
            <Select value={form.category} onChange={set("category")} invalid={!!errors.category}>
              <option value="">Select category…</option>
              {categories.filter((c) => c.isActive || c.id === form.category).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Subcategory" error={errors.subcategory}>
            <Input value={form.subcategory} onChange={set("subcategory")} placeholder="e.g. Serums / Fillers" />
          </Field>
          <Field label="Brand" error={errors.brand}>
            <Input value={form.brand} onChange={set("brand")} placeholder="e.g. Allergan / Cetaphil" />
          </Field>
          <Field label="SKU" error={errors.sku}>
            <Input value={form.sku} onChange={set("sku")} placeholder="Optional SKU" invalid={!!errors.sku} />
          </Field>
          <Field label="Barcode" error={errors.barcode}>
            <Input value={form.barcode} onChange={set("barcode")} placeholder="EAN / UPC" invalid={!!errors.barcode} />
          </Field>
          <Field label="Unit *" error={errors.unit}>
            <Select value={form.unit} onChange={set("unit")}>
              {PRODUCT_UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-4">
          <Field label="Purchase Price (₹) *" error={errors.purchasePrice}>
            <Input type="number" min="0" step="0.01" value={form.purchasePrice} onChange={set("purchasePrice")} invalid={!!errors.purchasePrice} />
          </Field>
          <Field label="Selling Price / MRP (₹) *" error={errors.sellingPrice} hint="Tax-inclusive MRP">
            <Input type="number" min="0" step="0.01" value={form.sellingPrice} onChange={set("sellingPrice")} invalid={!!errors.sellingPrice} />
          </Field>
          <Field label="Tax (%)" error={errors.taxPercent}>
            <Input type="number" min="0" max="100" step="0.01" value={form.taxPercent} onChange={set("taxPercent")} />
          </Field>
          <Field label="HSN Code" error={errors.hsnCode}>
            <Input value={form.hsnCode} onChange={set("hsnCode")} placeholder="e.g. 3004" />
          </Field>
          <Field label="Min Stock Alert" error={errors.minStock}>
            <Input type="number" min="0" step="1" value={form.minStock} onChange={set("minStock")} />
          </Field>
          <Field label="Reorder Level" error={errors.reorderLevel}>
            <Input type="number" min="0" step="1" value={form.reorderLevel} onChange={set("reorderLevel")} />
          </Field>
          <Field label="Status" error={errors.status}>
            <Select value={form.status} onChange={set("status")}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
          <div className="flex flex-col justify-center gap-2 pt-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={form.trackBatch || form.trackExpiry}
                onChange={(e) => setForm((f) => ({ ...f, trackBatch: e.target.checked, trackExpiry: e.target.checked ? f.trackExpiry : false }))}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Track Batch
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={form.trackExpiry}
                onChange={(e) => setForm((f) => ({ ...f, trackExpiry: e.target.checked, trackBatch: e.target.checked ? true : f.trackBatch }))}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Track Expiry (FEFO)
            </label>
          </div>
        </div>

        {!isEdit && (
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
            <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
              Opening Stock (Optional — creates an audited inward transaction)
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Opening Quantity" error={errors.initialStock}>
                <Input type="number" min="0" step="0.01" value={form.initialStock} onChange={set("initialStock")} />
              </Field>
              <Field label="Store Location">
                <Select value={form.locationId} onChange={set("locationId")}>
                  {locations.filter((l) => l.isActive).map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </Select>
              </Field>
              {(form.trackBatch || form.trackExpiry || Number(form.initialStock) > 0) && (
                <Field label={`Batch Number${form.trackBatch ? " *" : ""}`} error={errors.batchNumber}>
                  <Input value={form.batchNumber} onChange={set("batchNumber")} placeholder="e.g. BATCH-01" invalid={!!errors.batchNumber} />
                </Field>
              )}
              {Number(form.initialStock) > 0 && (form.trackBatch || form.trackExpiry) && (
                <>
                  <Field label="Mfg Date">
                    <Input type="date" value={form.manufacturingDate} onChange={set("manufacturingDate")} />
                  </Field>
                  <Field label={`Expiry Date${form.trackExpiry ? " *" : ""}`} error={errors.expiryDate}>
                    <Input type="date" value={form.expiryDate} onChange={set("expiryDate")} invalid={!!errors.expiryDate} />
                  </Field>
                </>
              )}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Description" error={errors.description}>
            <Textarea value={form.description} onChange={set("description")} placeholder="Usage notes, dosage form, storage instructions" />
          </Field>
          <div>
            <span className="mb-1.5 block text-xs font-bold text-slate-600">Product Image (Upload or URL)</span>
            <div className="flex items-center gap-3">
              {previewUrl ? (
                <img src={previewUrl} alt="Product preview" className="h-16 w-16 rounded-2xl border border-slate-200 object-cover" />
              ) : (
                <div className="grid h-16 w-16 place-items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-slate-400">
                  <Icon name="image" className="h-6 w-6" />
                </div>
              )}
              <div className="flex-1 space-y-2">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setImageFile(f);
                    setFilePreview((prev) => {
                      if (prev) URL.revokeObjectURL(prev);
                      return f ? URL.createObjectURL(f) : null;
                    });
                    if (f) setRemoveImage(false);
                  }}
                  className="block w-full text-xs text-slate-500 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-indigo-700 hover:file:bg-indigo-100"
                />
                <Input value={form.imageUrl} onChange={set("imageUrl")} placeholder="Or paste image URL (optional)" className="py-1.5 text-xs" />
                {(previewUrl && isEdit) && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setFilePreview((prev) => {
                        if (prev) URL.revokeObjectURL(prev);
                        return null;
                      });
                      setRemoveImage(true);
                      setForm((f) => ({ ...f, imageUrl: "" }));
                    }}
                    className="cursor-pointer text-xs font-bold text-rose-600 hover:underline"
                  >
                    Remove image
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Location Modal                                                      */
/* ------------------------------------------------------------------ */

export function LocationFormModal({ open, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: "", code: "", type: "clinic_room", description: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (ev) => {
    ev.preventDefault();
    if (form.name.trim().length < 2) return setErrors({ name: "Location name is required" });
    setSaving(true);
    setErrors({});
    setError(null);
    try {
      const res = await inventoryApi.createLocation(compact({ ...form, name: form.name.trim(), code: form.code.trim().toUpperCase() }));
      toast.success("Location added");
      onSaved?.(res.location);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add storage location"
      subtitle="Add a clinic room, pharmacy counter, or sub-store"
      icon="building"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="loc-form" loading={saving} icon="check">Create location</Button>
        </>
      }
    >
      <form id="loc-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />
        <Field label="Location Name *" error={errors.name}>
          <Input value={form.name} onChange={set("name")} placeholder="e.g. Dental Procedure Room 1" invalid={!!errors.name} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" error={errors.code}>
            <Input value={form.code} onChange={set("code")} placeholder="Auto (e.g. LOC-101)" />
          </Field>
          <Field label="Type">
            <Select value={form.type} onChange={set("type")}>
              <option value="clinic_room">Clinic Room</option>
              <option value="pharmacy">Pharmacy</option>
              <option value="main_store">Main Store</option>
              <option value="warehouse">Warehouse</option>
            </Select>
          </Field>
        </div>
        <Field label="Description">
          <Textarea value={form.description} onChange={set("description")} placeholder="Optional notes" />
        </Field>
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Unified Stock Action Modal (Inward / Outward / Adjustment / Transfer) */
/* ------------------------------------------------------------------ */

export function StockActionModal({ open, mode = "outward", product = null, products = [], locations = [], onClose, onSaved }) {
  const toast = useToast();
  const [selectedProductId, setSelectedProductId] = useState(product?.id || products[0]?.id || "");
  const [locationId, setLocationId] = useState(locations.find((l) => l.isDefault)?.id || locations[0]?.id || "");
  const [toLocationId, setToLocationId] = useState(locations.find((l) => !l.isDefault)?.id || "");
  const [adjustmentType, setAdjustmentType] = useState("decrease");
  const [quantity, setQuantity] = useState("1");
  const [targetQuantity, setTargetQuantity] = useState("0");
  const [unitCost, setUnitCost] = useState(product?.purchasePrice ?? "");
  const [batchId, setBatchId] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [manufacturingDate, setManufacturingDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [batches, setBatches] = useState([]);
  const [idempotencyKey] = useState(() => newIdempotencyKey(`stk-${mode}`));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const activeProduct =
    product || products.find((p) => p.id === selectedProductId) || null;

  useEffect(() => {
    if (!selectedProductId) return;
    inventoryApi
      .listBatches({ productId: selectedProductId, locationId: locationId || undefined, status: "active", limit: 100 })
      .then((res) => setBatches(res.items || []))
      .catch(() => setBatches([]));
  }, [selectedProductId, locationId]);

  const titles = {
    inward: { title: "Manual Stock Inward", icon: "download", submit: "Record Inward" },
    outward: { title: "Stock Outward / Dispense", icon: "upload", submit: "Deduct Stock" },
    adjustment: { title: "Stock Adjustment", icon: "sliders", submit: "Apply Adjustment" },
    transfer: { title: "Stock Transfer", icon: "repeat", submit: "Transfer Stock" },
  };
  const meta = titles[mode] || titles.outward;

  const submit = async (ev) => {
    ev.preventDefault();
    if (!selectedProductId) return setError("Please select a product.");
    if (reason.trim().length < 3) return setError("Please enter a reason (at least 3 characters).");
    setSaving(true);
    setError(null);
    try {
      if (mode === "inward") {
        await inventoryApi.manualInward(
          compact({
            productId: selectedProductId,
            locationId,
            quantity: Number(quantity),
            unitCost: unitCost !== "" ? Number(unitCost) : undefined,
            batchNumber: batchNumber.trim(),
            manufacturingDate,
            expiryDate,
            referenceNumber: referenceNumber.trim(),
            reason: reason.trim(),
            notes: notes.trim(),
            idempotencyKey,
          }),
        );
        toast.success("Stock inward recorded");
      } else if (mode === "outward") {
        await inventoryApi.stockOutward(
          compact({
            productId: selectedProductId,
            locationId,
            quantity: Number(quantity),
            batchId: batchId || undefined,
            referenceNumber: referenceNumber.trim(),
            reason: reason.trim(),
            notes: notes.trim(),
            idempotencyKey,
          }),
        );
        toast.success("Stock outward recorded");
      } else if (mode === "adjustment") {
        await inventoryApi.stockAdjustment(
          compact({
            productId: selectedProductId,
            locationId,
            adjustmentType,
            quantity: adjustmentType === "set" ? undefined : Number(quantity),
            targetQuantity: adjustmentType === "set" ? Number(targetQuantity) : undefined,
            batchId: batchId || undefined,
            batchNumber: batchNumber.trim(),
            manufacturingDate,
            expiryDate,
            reason: reason.trim(),
            notes: notes.trim(),
            idempotencyKey,
          }),
        );
        toast.success("Stock adjustment saved");
      } else if (mode === "transfer") {
        await inventoryApi.stockTransfer(
          compact({
            productId: selectedProductId,
            fromLocationId: locationId,
            toLocationId,
            quantity: Number(quantity),
            batchId: batchId || undefined,
            reason: reason.trim(),
            notes: notes.trim(),
            idempotencyKey,
          }),
        );
        toast.success("Stock transferred");
      }
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const needsBatchInput =
    mode === "inward" || (mode === "adjustment" && (adjustmentType === "increase" || adjustmentType === "set"));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={meta.title}
      subtitle={activeProduct ? `${activeProduct.name} · Current stock: ${activeProduct.currentStock} ${activeProduct.unit}` : "Every stock change creates an immutable transaction"}
      icon={meta.icon}
      maxWidth="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="stock-action-form" loading={saving} icon="check">{meta.submit}</Button>
        </>
      }
    >
      <form id="stock-action-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />

        {!product && (
          <Field label="Product *">
            <Select
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                const p = products.find((x) => x.id === e.target.value);
                if (p) setUnitCost(String(p.purchasePrice ?? ""));
                setBatchId("");
              }}
            >
              <option value="">Select product…</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.productCode} · {p.name} ({p.currentStock} {p.unit})
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={mode === "transfer" ? "From Location *" : "Location *"}>
            <Select value={locationId} onChange={(e) => { setLocationId(e.target.value); setBatchId(""); }}>
              {locations.filter((l) => l.isActive).map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </Select>
          </Field>

          {mode === "transfer" && (
            <Field label="To Location *">
              <Select value={toLocationId} onChange={(e) => setToLocationId(e.target.value)}>
                <option value="">Select destination…</option>
                {locations.filter((l) => l.isActive && l.id !== locationId).map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </Select>
            </Field>
          )}

          {mode === "adjustment" && (
            <Field label="Adjustment Type *">
              <Select value={adjustmentType} onChange={(e) => setAdjustmentType(e.target.value)}>
                <option value="increase">Increase (+)</option>
                <option value="decrease">Decrease (-)</option>
                <option value="set">Set Physical Count</option>
              </Select>
            </Field>
          )}

          {mode === "adjustment" && adjustmentType === "set" ? (
            <Field label={`Physical Count (${activeProduct?.unit || "units"}) *`}>
              <Input type="number" min="0" step="0.01" value={targetQuantity} onChange={(e) => setTargetQuantity(e.target.value)} />
            </Field>
          ) : (
            <Field label={`Quantity (${activeProduct?.unit || "units"}) *`}>
              <Input type="number" min="0.01" step="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </Field>
          )}

          {mode === "inward" && (
            <Field label="Unit Cost (₹)" hint={activeProduct ? `Default: ${formatMoney(activeProduct.purchasePrice)}` : undefined}>
              <Input type="number" min="0" step="0.01" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
            </Field>
          )}
        </div>

        {needsBatchInput && (activeProduct?.trackBatch || activeProduct?.trackExpiry) && (
          <div className="grid gap-3 rounded-2xl bg-slate-50 p-3 sm:grid-cols-3">
            <Field label="Batch Number *">
              <Input value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} placeholder="BATCH-01" />
            </Field>
            <Field label="Mfg Date">
              <Input type="date" value={manufacturingDate} onChange={(e) => setManufacturingDate(e.target.value)} />
            </Field>
            <Field label={`Expiry Date${activeProduct?.trackExpiry ? " *" : ""}`}>
              <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
            </Field>
          </div>
        )}

        {!needsBatchInput && activeProduct?.trackBatch && batches.length > 0 && (
          <Field label="Batch Selection (leave blank for automatic FEFO)" hint="FEFO picks earliest expiring active batch automatically">
            <Select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">Auto-select (FEFO)</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchNumber} · Avail: {b.availableQuantity} {b.expiryDate ? `· Exp: ${b.expiryDate}` : ""}
                </option>
              ))}
            </Select>
          </Field>
        )}

        {(mode === "inward" || mode === "outward") && (
          <Field label="Reference Number (optional)" hint="e.g. Treatment / Invoice / Challan ref">
            <Input value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} placeholder={`REF-${clinicDateKey()}`} />
          </Field>
        )}

        <Field label="Reason *">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={mode === "adjustment" ? "e.g. Physical audit count discrepancy" : "e.g. Clinic treatment usage / opening balance"} />
        </Field>

        <Field label="Notes (optional)">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Additional context" />
        </Field>
      </form>
    </Dialog>
  );
}
