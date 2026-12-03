"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardList,
  ImageOff,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { money, plural, useVendorRefresh, vendorPost, weekdayNames } from "./vendor-data";
import { Field, ImageUploader, PageHeader, Panel, useConfirm, useVendor } from "./vendor-ui";
import {
  CuisineInput,
  HoursEditor,
  LocationPicker,
  defaultHours,
  emailPattern,
  phonePattern,
  type Hours,
  type Point,
} from "./restaurant-forms";

type DraftItem = {
  key: string;
  name: string;
  description: string;
  category: string;
  price: string;
  available: boolean;
  image: string | null;
  createdId?: string;
};
type Draft = {
  step: number;
  name: string;
  description: string;
  category: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  street: string;
  city: string;
  state: string;
  location: Point | null;
  logo: string | null;
  cover: string | null;
  hours: Hours;
  eta: number | "";
  categories: string[];
  items: DraftItem[];
  ownerUserId: string;
  commission: string;
  base: string;
  perKm: string;
  service: string;
  createdId?: string;
};
const storageKey = "rushbox-admin-onboarding-draft";
const blank: Draft = {
  step: 0,
  name: "",
  description: "",
  category: "",
  contactName: "",
  contactPhone: "",
  contactEmail: "",
  street: "",
  city: "",
  state: "Lagos",
  location: null,
  logo: null,
  cover: null,
  hours: defaultHours,
  eta: 30,
  categories: [],
  items: [],
  ownerUserId: "",
  commission: "",
  base: "",
  perKm: "",
  service: "",
};
const steps = [
  ["Business information", "Name, cuisine and contact"],
  ["Location", "Address and map pin"],
  ["Branding", "Logo and cover image"],
  ["Operating hours", "When orders are accepted"],
  ["Menu setup", "Categories and dishes"],
  ["Business & settlement", "Partner and fees"],
  ["Review & create", "Check everything"],
];
const nigerianStates = [
  "Abia", "Abuja (FCT)", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "Gombe", "Imo", "Jigawa", "Kaduna",
  "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun",
  "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara",
];
const addressOf = (draft: Draft) =>
  [draft.street.trim(), draft.city.trim(), draft.state.trim()].filter(Boolean).join(", ");

function loadDraft(): Draft {
  try {
    const saved = sessionStorage.getItem(storageKey);
    return saved ? { ...blank, ...JSON.parse(saved) } : blank;
  } catch {
    return blank;
  }
}

export default function OnboardWizard() {
  const { csrf, go, notify, canAction } = useVendor();
  const refresh = useVendorRefresh();
  const { confirm, dialog } = useConfirm();
  const [draft, setDraft] = useState<Draft>(blank);
  const [loaded, setLoaded] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState("");
  const [failure, setFailure] = useState("");
  const [visited, setVisited] = useState(0);
  useEffect(() => {
    const saved = loadDraft();
    setDraft(saved);
    setVisited(saved.step);
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      // Photos can exceed browser storage; keep the text so nothing typed is lost.
      try {
        sessionStorage.setItem(
          storageKey,
          JSON.stringify({ ...draft, logo: null, cover: null, items: draft.items.map((item) => ({ ...item, image: null })) }),
        );
      } catch {}
    }
  }, [draft, loaded]);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const allCategories = useMemo(
    () => [...new Set([...draft.categories, ...draft.items.map((item) => item.category).filter(Boolean)])],
    [draft.categories, draft.items],
  );

  const validate = (step: number) => {
    const next: Record<string, string> = {};
    if (step === 0) {
      if (draft.name.trim().length < 2) next.name = "Enter the restaurant name.";
      if (!draft.category.trim()) next.category = "Add at least one cuisine category.";
      if (draft.contactPhone && !phonePattern.test(draft.contactPhone)) next.contactPhone = "Enter a valid phone number.";
      if (draft.contactEmail && !emailPattern.test(draft.contactEmail)) next.contactEmail = "Enter a valid email address.";
    }
    if (step === 3 && (draft.eta === "" || draft.eta < 1 || draft.eta > 240))
      next.eta = "Preparation time must be between 1 and 240 minutes.";
    if (step === 4)
      draft.items.forEach((item, index) => {
        if (!item.name.trim()) next[`item-${index}`] = "Give this dish a name.";
        else if (item.price && !/^\d{1,7}$/.test(item.price)) next[`item-${index}`] = "Use a whole naira price.";
      });
    if (step === 5) {
      const rate = draft.commission === "" ? null : Number(draft.commission);
      if (rate !== null && (!Number.isFinite(rate) || rate < 0 || rate > 50)) next.commission = "Commission must be between 0% and 50%.";
      for (const key of ["base", "perKm", "service"] as const)
        if (draft[key] && Number(draft[key]) > 100000) next[key] = "Maximum ₦100,000.";
    }
    setErrors(next);
    return !Object.keys(next).length;
  };
  const goTo = (step: number) => {
    if (step > draft.step && !validate(draft.step)) return;
    set("step", step);
    setVisited((current) => Math.max(current, step));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const create = async (destination: "draft" | "restaurant" | "setup") => {
    for (const step of [0, 3, 4, 5])
      if (!validate(step)) {
        set("step", step);
        return;
      }
    setFailure("");
    let id = draft.createdId;
    try {
      setCreating("Creating the restaurant…");
      const rate = draft.commission === "" ? undefined : Number(draft.commission) / 100;
      const deliveryPricing = Object.fromEntries(
        (["base", "perKm", "service"] as const).filter((key) => draft[key] !== "").map((key) => [key, Number(draft[key])]),
      );
      const profile = {
        name: draft.name.trim(),
        category: draft.category.trim(),
        address: addressOf(draft),
        eta: draft.eta === "" ? 30 : draft.eta,
        description: draft.description.trim(),
        contactName: draft.contactName.trim(),
        contactPhone: draft.contactPhone.trim(),
        contactEmail: draft.contactEmail.trim(),
        hours: draft.hours,
        deliveryPricing,
        ...(rate !== undefined ? { commissionRate: rate } : {}),
        ...(draft.location ? { location: draft.location } : {}),
        ...(draft.ownerUserId.trim() ? { ownerUserId: draft.ownerUserId.trim() } : {}),
      };
      if (!id) {
        const saved = await vendorPost(
          "vendors/save",
          {
            ...profile,
            status: "DRAFT",
            ...(draft.logo ? { profileImage: draft.logo } : {}),
            ...(draft.cover ? { coverImage: draft.cover } : {}),
          },
          csrf,
        );
        id = saved.id as string;
        setDraft((current) => ({ ...current, createdId: id }));
      }
      if (allCategories.length) {
        setCreating("Saving menu categories…");
        await vendorPost("vendors/categories", { vendorId: id, categories: allCategories.map((name) => ({ name })) }, csrf);
      }
      const items = [...draft.items];
      for (const [index, item] of items.entries()) {
        if (item.createdId) continue;
        setCreating(`Adding dish ${index + 1} of ${items.length}…`);
        const price = item.price === "" ? null : Number(item.price);
        const saved = await vendorPost(
          "vendors/product",
          {
            vendorId: id,
            name: item.name.trim(),
            description: item.description.trim(),
            category: item.category,
            price,
            variations: [],
            available: item.available && price !== null,
          },
          csrf,
        );
        if (item.image) await vendorPost("vendors/image", { vendorId: id, productId: saved.id, dataUrl: item.image }, csrf);
        items[index] = { ...item, createdId: saved.id };
        setDraft((current) => ({ ...current, items: current.items.map((row) => (row.key === item.key ? { ...row, createdId: saved.id } : row)) }));
      }
      await refresh(id);
      sessionStorage.removeItem(storageKey);
      notify(`${draft.name.trim()} was created as a draft. It is not visible to customers yet.`);
      go(destination === "setup" ? `/vendors/setup/${id}` : `/vendors/restaurants/${id}/overview`);
    } catch (error) {
      const message = (error as Error).message;
      setFailure(
        id
          ? `The restaurant was saved, but this step failed: ${message} Retry to finish, or continue from the restaurant page.`
          : message,
      );
      if (/partner/i.test(message)) set("step", 5);
    } finally {
      setCreating("");
    }
  };
  const discard = () =>
    confirm({
      title: "Discard this onboarding?",
      icon: <Trash2 size={22} />,
      tone: "danger",
      message: <p>Everything entered in this wizard will be cleared.{draft.createdId ? " The restaurant already created is kept as a draft." : ""}</p>,
      confirmLabel: "Discard",
      run: async () => {
        sessionStorage.removeItem(storageKey);
        setDraft(blank);
        setVisited(0);
        setErrors({});
      },
    });
  if (!canAction("vendors/save"))
    return (
      <div className="vx-page">
        <PageHeader title="Onboard Restaurant" crumbs={[{ label: "Vendors", path: "/vendors" }, { label: "Onboard Restaurant" }]} />
        <Panel>
          <p>You need the “Create restaurants” permission to onboard restaurants.</p>
        </Panel>
      </div>
    );
  const step = draft.step;
  return (
    <div className="vx-page">
      <PageHeader
        crumbs={[{ label: "Vendors", path: "/vendors" }, { label: "Onboard Restaurant" }]}
        title="Onboard Restaurant"
        subtitle="New restaurants are saved as drafts. Nothing is published until it passes Setup & Review."
        actions={
          <>
            <button type="button" className="vx-button ghost" onClick={discard} disabled={Boolean(creating)}>
              Discard
            </button>
            <button type="button" className="vx-button secondary" onClick={() => create("draft")} disabled={Boolean(creating) || draft.name.trim().length < 2}>
              <Save size={16} /> Save as draft
            </button>
          </>
        }
      />
      <div className="vx-wizard">
        <ol className="vx-stepper" aria-label="Onboarding steps">
          {steps.map(([title, text], index) => (
            <li key={title} className={index === step ? "current" : index < step || index <= visited ? "done" : ""}>
              <button type="button" onClick={() => goTo(index)} disabled={index > visited + 1 || Boolean(creating)} aria-current={index === step ? "step" : undefined}>
                <span>{index < step ? <Check size={14} /> : index + 1}</span>
                <span>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <section className="vx-panel vx-wizard-body">
          <header>
            <small>
              Step {step + 1} of {steps.length}
            </small>
            <h2>{steps[step][0]}</h2>
          </header>
          {step === 0 && (
            <div className="vx-form-grid">
              <Field label="Restaurant name" error={errors.name}>
                <input value={draft.name} maxLength={100} onChange={(event) => set("name", event.target.value)} autoFocus />
              </Field>
              <Field label="Cuisine categories" error={errors.category} hint="Press Enter after each one, e.g. Nigerian, Grills.">
                <CuisineInput value={draft.category} onChange={(value) => set("category", value)} />
              </Field>
              <Field label="Business description" optional hint="Shown to customers on the restaurant page.">
                <textarea rows={4} maxLength={2000} value={draft.description} onChange={(event) => set("description", event.target.value)} />
              </Field>
              <div className="vx-form-grid three">
                <Field label="Contact person" optional>
                  <input value={draft.contactName} maxLength={100} onChange={(event) => set("contactName", event.target.value)} />
                </Field>
                <Field label="Phone number" optional error={errors.contactPhone}>
                  <input type="tel" value={draft.contactPhone} maxLength={40} onChange={(event) => set("contactPhone", event.target.value)} />
                </Field>
                <Field label="Email address" optional error={errors.contactEmail}>
                  <input type="email" value={draft.contactEmail} maxLength={254} onChange={(event) => set("contactEmail", event.target.value)} />
                </Field>
              </div>
            </div>
          )}
          {step === 1 && (
            <div className="vx-form-grid">
              <Field label="Street address" hint="Required before publishing.">
                <input value={draft.street} maxLength={200} placeholder="e.g. 12 Allen Avenue" onChange={(event) => set("street", event.target.value)} />
              </Field>
              <div className="vx-form-grid two">
                <Field label="City or area">
                  <input value={draft.city} maxLength={60} placeholder="e.g. Ikeja" onChange={(event) => set("city", event.target.value)} />
                </Field>
                <Field label="State">
                  <select value={draft.state} onChange={(event) => set("state", event.target.value)}>
                    <option value="">Choose a state</option>
                    {nigerianStates.map((state) => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <LocationPicker value={draft.location} address={addressOf(draft)} onChange={(point) => set("location", point)} />
            </div>
          )}
          {step === 2 && (
            <div className="vx-form-grid two">
              <ImageUploader label="Restaurant logo" shape="round" value={draft.logo} onChange={(value) => set("logo", value || null)} hint="Required to publish. Square images work best." />
              <ImageUploader label="Cover image" shape="wide" value={draft.cover} onChange={(value) => set("cover", value || null)} hint="Optional wide banner for the restaurant page." />
            </div>
          )}
          {step === 3 && (
            <>
              <HoursEditor hours={draft.hours} eta={draft.eta} onChange={(hours) => set("hours", hours)} onEta={(eta) => set("eta", eta)} />
              {errors.eta && <p className="vx-form-error">{errors.eta}</p>}
            </>
          )}
          {step === 4 && <MenuStep draft={draft} setDraft={setDraft} categories={allCategories} errors={errors} />}
          {step === 5 && (
            <div className="vx-form-grid">
              <Field label="Restaurant partner account" optional hint="The partner who will receive and prepare orders. Their phone number must already be verified.">
                <input value={draft.ownerUserId} maxLength={80} placeholder="Partner account reference" onChange={(event) => set("ownerUserId", event.target.value)} />
              </Field>
              <div className="vx-form-grid four">
                <Field label="Commission (%)" optional error={errors.commission} hint="Empty uses the platform default.">
                  <input inputMode="decimal" value={draft.commission} onChange={(event) => set("commission", event.target.value.replace(/[^0-9.]/g, ""))} />
                </Field>
                <Field label="Delivery base fee (₦)" optional error={errors.base}>
                  <input inputMode="numeric" value={draft.base} onChange={(event) => set("base", event.target.value.replace(/[^0-9]/g, ""))} />
                </Field>
                <Field label="Delivery per km (₦)" optional error={errors.perKm}>
                  <input inputMode="numeric" value={draft.perKm} onChange={(event) => set("perKm", event.target.value.replace(/[^0-9]/g, ""))} />
                </Field>
                <Field label="Service fee (₦)" optional error={errors.service}>
                  <input inputMode="numeric" value={draft.service} onChange={(event) => set("service", event.target.value.replace(/[^0-9]/g, ""))} />
                </Field>
              </div>
              <div className="vx-callout info">
                <strong>Settlement bank account</strong>
                <p>
                  Payout bank accounts are added after the restaurant is created, from Finance &amp; Revenue. They are
                  verified and approved by a second administrator before any payout.
                </p>
              </div>
            </div>
          )}
          {step === 6 && <ReviewStep draft={draft} categories={allCategories} edit={(index) => set("step", index)} />}
          {failure && <p className="vx-form-error vx-wizard-error" role="alert">{failure}</p>}
          <footer className="vx-wizard-footer">
            <button type="button" className="vx-button secondary" disabled={step === 0 || Boolean(creating)} onClick={() => goTo(step - 1)}>
              <ArrowLeft size={16} /> Back
            </button>
            {creating && (
              <span className="vx-progress-text" role="status">
                <Loader2 size={16} className="vx-spin" /> {creating}
              </span>
            )}
            {step < steps.length - 1 ? (
              <button type="button" className="vx-button primary" onClick={() => goTo(step + 1)} disabled={Boolean(creating)}>
                Continue <ArrowRight size={16} />
              </button>
            ) : (
              <div className="vx-wizard-final">
                <button type="button" className="vx-button secondary" onClick={() => create("draft")} disabled={Boolean(creating)}>
                  <Save size={16} /> Save as draft
                </button>
                <button type="button" className="vx-button secondary" onClick={() => create("restaurant")} disabled={Boolean(creating)}>
                  Create restaurant
                </button>
                <button type="button" className="vx-button primary" onClick={() => create("setup")} disabled={Boolean(creating)}>
                  <ClipboardList size={16} /> Create &amp; go to Setup &amp; Review
                </button>
              </div>
            )}
          </footer>
        </section>
      </div>
      {dialog}
    </div>
  );
}

function MenuStep({
  draft,
  setDraft,
  categories,
  errors,
}: {
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  categories: string[];
  errors: Record<string, string>;
}) {
  const [name, setName] = useState("");
  const update = (key: string, patch: Partial<DraftItem>) =>
    setDraft((current) => ({ ...current, items: current.items.map((item) => (item.key === key ? { ...item, ...patch } : item)) }));
  const addCategory = () => {
    const value = name.trim();
    if (!value || categories.some((row) => row.toLowerCase() === value.toLowerCase())) return setName("");
    setDraft((current) => ({ ...current, categories: [...current.categories, value] }));
    setName("");
  };
  return (
    <div className="vx-form-grid">
      <p className="vx-hint">You can skip this step and build the menu later from the restaurant's Menu tab.</p>
      <div>
        <span className="vx-label">Menu categories</span>
        <div className="vx-chip-row">
          {categories.map((category) => (
            <span key={category} className="vx-chip">
              {category}
              {!draft.items.some((item) => item.category === category) && (
                <button type="button" aria-label={`Remove ${category}`} onClick={() => setDraft((current) => ({ ...current, categories: current.categories.filter((row) => row !== category) }))}>
                  ×
                </button>
              )}
            </span>
          ))}
          <form
            className="vx-inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              addCategory();
            }}
          >
            <input value={name} maxLength={80} placeholder="Add a category, e.g. Rice dishes" aria-label="New category" onChange={(event) => setName(event.target.value)} />
            <button type="submit" className="vx-button secondary small">
              <Plus size={14} /> Add
            </button>
          </form>
        </div>
      </div>
      <div className="vx-draft-items">
        {draft.items.map((item, index) => (
          <article key={item.key} className="vx-draft-item">
            <ImageUploader label="Photo" shape="square" value={item.image} onChange={(value) => update(item.key, { image: value || null })} hint=" " />
            <div className="vx-form-grid">
              <div className="vx-form-grid two">
                <Field label="Dish name" error={errors[`item-${index}`]}>
                  <input value={item.name} maxLength={100} onChange={(event) => update(item.key, { name: event.target.value })} />
                </Field>
                <Field label="Category">
                  <select value={item.category} onChange={(event) => update(item.key, { category: event.target.value })}>
                    <option value="">Uncategorised</option>
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="vx-form-grid two">
                <Field label="Price (₦)" hint="Leave empty if not confirmed yet — the dish stays unavailable.">
                  <input inputMode="numeric" value={item.price} onChange={(event) => update(item.key, { price: event.target.value.replace(/[^0-9]/g, "") })} />
                </Field>
                <label className="vx-toggle compact">
                  <input type="checkbox" checked={item.available && item.price !== ""} disabled={item.price === ""} onChange={(event) => update(item.key, { available: event.target.checked })} />
                  <span>
                    <strong>Available</strong>
                    <small>{item.price === "" ? "Needs a price" : "Customers can order it"}</small>
                  </span>
                </label>
              </div>
              <Field label="Description" optional>
                <input value={item.description} maxLength={1000} onChange={(event) => update(item.key, { description: event.target.value })} />
              </Field>
            </div>
            <button
              type="button"
              className="vx-icon-button"
              aria-label={`Remove ${item.name || "dish"}`}
              onClick={() => setDraft((current) => ({ ...current, items: current.items.filter((row) => row.key !== item.key) }))}
              disabled={Boolean(item.createdId)}
            >
              <Trash2 size={16} />
            </button>
          </article>
        ))}
      </div>
      <button
        type="button"
        className="vx-button secondary"
        onClick={() =>
          setDraft((current) => ({
            ...current,
            items: [
              ...current.items,
              { key: crypto.randomUUID(), name: "", description: "", category: categories[0] || "", price: "", available: true, image: null },
            ],
          }))
        }
      >
        <Plus size={16} /> Add dish
      </button>
    </div>
  );
}

function ReviewStep({ draft, categories, edit }: { draft: Draft; categories: string[]; edit: (step: number) => void }) {
  const section = (index: number, rows: [string, React.ReactNode][]) => (
    <section className="vx-review-section">
      <header>
        <h3>{steps[index][0]}</h3>
        <button type="button" className="vx-button ghost small" onClick={() => edit(index)}>
          <Pencil size={13} /> Edit
        </button>
      </header>
      <dl className="vx-facts">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || "Not provided"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
  const missing = [
    !draft.logo && "Restaurant logo",
    !(addressOf(draft).length >= 3 && draft.location) && "Address and map pin",
    !draft.items.some((item) => item.price !== "" && item.available) && "At least one priced, available dish",
  ].filter(Boolean) as string[];
  return (
    <div className="vx-review">
      {missing.length > 0 ? (
        <div className="vx-callout warning">
          <strong>Needed before publishing</strong>
          <p>{missing.join(" · ")}. You can still create the restaurant now and finish these in Setup &amp; Review.</p>
        </div>
      ) : (
        <div className="vx-callout success">
          <strong>All required details are here</strong>
          <p>After creating, publish it from Setup &amp; Review.</p>
        </div>
      )}
      {section(0, [
        ["Restaurant name", draft.name],
        ["Cuisine", draft.category],
        ["Description", draft.description],
        ["Contact", [draft.contactName, draft.contactPhone, draft.contactEmail].filter(Boolean).join(" · ")],
      ])}
      {section(1, [
        ["Address", addressOf(draft)],
        ["Map pin", draft.location ? `${draft.location.latitude.toFixed(5)}, ${draft.location.longitude.toFixed(5)}` : ""],
      ])}
      <section className="vx-review-section">
        <header>
          <h3>{steps[2][0]}</h3>
          <button type="button" className="vx-button ghost small" onClick={() => edit(2)}>
            <Pencil size={13} /> Edit
          </button>
        </header>
        <div className="vx-review-images">
          {[
            ["Logo", draft.logo],
            ["Cover", draft.cover],
          ].map(([label, image]) => (
            <figure key={label}>
              {image ? <img src={image} alt="" /> : <span><ImageOff size={18} /></span>}
              <figcaption>{label}</figcaption>
            </figure>
          ))}
        </div>
      </section>
      {section(3, [
        [
          "Schedule",
          draft.hours.enabled
            ? `${draft.hours.days.length === 7 ? "Every day" : draft.hours.days.map((day) => weekdayNames[day].slice(0, 3)).join(", ")} · ${draft.hours.open}–${draft.hours.close}`
            : "Always accepting orders",
        ],
        ["Preparation time", draft.eta ? `${draft.eta} minutes` : ""],
      ])}
      <section className="vx-review-section">
        <header>
          <h3>{steps[4][0]}</h3>
          <button type="button" className="vx-button ghost small" onClick={() => edit(4)}>
            <Pencil size={13} /> Edit
          </button>
        </header>
        <p>
          {plural(draft.items.length, "dish", "dishes")} in {plural(categories.length, "category", "categories")}
        </p>
        {draft.items.length > 0 && (
          <ul className="vx-mini-menu">
            {draft.items.map((item) => (
              <li key={item.key}>
                <span>{item.name || "Unnamed dish"}</span>
                <small>{item.category || "Uncategorised"}</small>
                <b>{item.price ? money(item.price) : "No price"}</b>
              </li>
            ))}
          </ul>
        )}
      </section>
      {section(5, [
        ["Partner account", draft.ownerUserId],
        ["Commission", draft.commission ? `${draft.commission}%` : "Platform default"],
        [
          "Delivery pricing",
          [draft.base && `Base ${money(draft.base)}`, draft.perKm && `${money(draft.perKm)}/km`, draft.service && `Service ${money(draft.service)}`]
            .filter(Boolean)
            .join(" · ") || "Platform rates",
        ],
      ])}
    </div>
  );
}
