"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FolderPlus,
  ImageOff,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import {
  imageUrl,
  money,
  useVendorRefresh,
  vendorPost,
  type RestaurantDetail,
  type Row,
} from "./vendor-data";
import {
  ActionsMenu,
  Drawer,
  EmptyState,
  Field,
  FilterSelect,
  ImageUploader,
  Modal,
  SearchBox,
  StatusPill,
  useConfirm,
  useVendor,
} from "./vendor-ui";

const confirmedPrice = (item: Row) =>
  !item.archived &&
  (item.importSource ? item.priceStatus === "CONFIRMED" : true) &&
  (item.variations?.length
    ? item.variations.some((option: Row) => Number.isSafeInteger(option.price) && option.available !== false)
    : Number.isSafeInteger(item.price));
const priceText = (item: Row) =>
  item.variations?.length
    ? item.variations.length === 1
      ? money(item.variations[0].price)
      : `${money(Math.min(...item.variations.map((option: Row) => option.price)))} – ${money(
          Math.max(...item.variations.map((option: Row) => option.price)),
        )}`
    : Number.isSafeInteger(item.price)
      ? money(item.price)
      : "No price";

function ItemStatus({ item }: { item: Row }) {
  return (
    <span className="vx-item-status">
      {item.available === false ? (
        <StatusPill tone="warning">Sold out</StatusPill>
      ) : (
        <StatusPill tone="success">Available</StatusPill>
      )}
      {item.hidden ? <StatusPill tone="neutral">Hidden</StatusPill> : <StatusPill tone="info">Visible</StatusPill>}
      {!confirmedPrice(item) && <StatusPill tone="danger">Price needed</StatusPill>}
    </span>
  );
}

export default function RestaurantMenu({ detail }: { detail: RestaurantDetail }) {
  const { csrf, notify, canAction } = useVendor();
  const refresh = useVendorRefresh();
  const { confirm, dialog } = useConfirm();
  const vendorId = detail.restaurant.id;
  const items: Row[] = useMemo(
    () => (detail.restaurant.items || []).filter((item: Row) => !item.archived),
    [detail],
  );
  const categories = detail.categories;
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [view, setView] = useState<"grid" | "table">("grid");
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<Row | null>(null);
  const [managing, setManaging] = useState(false);
  const [busy, setBusy] = useState(false);
  const categoryOf = (item: Row) =>
    categories.find(
      (row) =>
        row.id === item.categoryId ||
        row.name.toLowerCase() === String(item.category || "").toLowerCase(),
    );
  const visible = items.filter((item) => {
    const owner = categoryOf(item);
    if (category === "uncategorised" ? owner : category !== "all" && owner?.id !== category) return false;
    if (query && !`${item.name} ${item.description || ""}`.toLowerCase().includes(query.toLowerCase()))
      return false;
    if (filter === "available") return item.available !== false;
    if (filter === "sold-out") return item.available === false;
    if (filter === "hidden") return item.hidden === true;
    if (filter === "price") return !confirmedPrice(item);
    if (filter === "photo") return !(item.imageId || item.thumbnailId);
    return true;
  });
  useEffect(() => setSelected((current) => current.filter((id) => items.some((item) => item.id === id))), [items]);
  const canEdit = canAction("vendors/product");
  const canFlags = canAction("vendors/product-flags");
  const canCategories = canAction("vendors/categories");
  const canRemove = canAction("vendors/product-archive");
  const flags = async (ids: string[], change: Row, message: string) => {
    setBusy(true);
    try {
      await vendorPost("vendors/product-flags", { vendorId, ids, ...change }, csrf);
      await refresh(vendorId);
      setSelected([]);
      notify(message);
    } catch (failure) {
      notify((failure as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };
  const remove = (rows: Row[]) =>
    confirm({
      title: rows.length === 1 ? `Remove ${rows[0].name}?` : `Remove ${rows.length} menu items?`,
      icon: <Trash2 size={22} />,
      tone: "danger",
      message: (
        <p>
          {rows.length === 1 ? "The item is" : "These items are"} taken off the menu. Past orders
          that included {rows.length === 1 ? "it" : "them"} keep their records.
        </p>
      ),
      confirmLabel: rows.length === 1 ? "Remove item" : "Remove items",
      run: async () => {
        for (const row of rows)
          await vendorPost("vendors/product-archive", { vendorId, id: row.id }, csrf);
        await refresh(vendorId);
        setSelected([]);
        notify(rows.length === 1 ? `${rows[0].name} was removed.` : `${rows.length} items were removed.`);
      },
    });
  const counts = (id: string) =>
    items.filter((item) =>
      id === "all" ? true : id === "uncategorised" ? !categoryOf(item) : categoryOf(item)?.id === id,
    ).length;
  const itemActions = (item: Row) => [
    { label: "Edit item", icon: <Pencil size={16} />, hidden: !canEdit, onSelect: () => setEditing(item) },
    {
      label: item.available === false ? "Mark available" : "Mark sold out",
      icon: <UtensilsCrossed size={16} />,
      hidden: !canFlags,
      onSelect: () =>
        flags(
          [item.id],
          { available: item.available === false },
          item.available === false ? `${item.name} is available.` : `${item.name} is sold out.`,
        ),
    },
    {
      label: item.hidden ? "Show to customers" : "Hide from customers",
      icon: item.hidden ? <Eye size={16} /> : <EyeOff size={16} />,
      hidden: !canFlags,
      onSelect: () =>
        flags([item.id], { hidden: !item.hidden }, item.hidden ? `${item.name} is visible.` : `${item.name} is hidden.`),
    },
    { label: "Remove item", icon: <Trash2 size={16} />, danger: true, hidden: !canRemove, onSelect: () => remove([item]) },
  ];
  const toggle = (id: string) =>
    setSelected((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
  const selectedRows = items.filter((item) => selected.includes(item.id));
  return (
    <div className="vx-menu-layout">
      <aside className="vx-category-list" aria-label="Menu categories">
        <header>
          <h3>Categories</h3>
          {canCategories && (
            <button type="button" className="vx-icon-button" aria-label="Manage categories" onClick={() => setManaging(true)}>
              <Settings2 size={17} />
            </button>
          )}
        </header>
        {[
          { id: "all", name: "All items" },
          ...categories,
          ...(items.some((item) => !categoryOf(item)) ? [{ id: "uncategorised", name: "Uncategorised" }] : []),
        ].map((row) => (
          <button
            key={row.id}
            type="button"
            className={category === row.id ? "active" : ""}
            aria-pressed={category === row.id}
            onClick={() => setCategory(row.id)}
          >
            <span>{row.name}</span>
            <small>{counts(row.id)}</small>
          </button>
        ))}
        {canCategories && (
          <button type="button" className="vx-add-category" onClick={() => setManaging(true)}>
            <FolderPlus size={16} /> Add category
          </button>
        )}
      </aside>
      <section className="vx-menu-main">
        <div className="vx-toolbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Search menu items" />
          <FilterSelect
            label="Availability"
            value={filter}
            onChange={setFilter}
            options={[
              ["", "All items"],
              ["available", "Available"],
              ["sold-out", "Sold out"],
              ["hidden", "Hidden"],
              ["price", "Needs a price"],
              ["photo", "No photo"],
            ]}
          />
          <div className="vx-view-toggle" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "grid"} className={view === "grid" ? "active" : ""} onClick={() => setView("grid")} aria-label="Grid view">
              <LayoutGrid size={16} />
            </button>
            <button type="button" aria-pressed={view === "table"} className={view === "table" ? "active" : ""} onClick={() => setView("table")} aria-label="Table view">
              <List size={16} />
            </button>
          </div>
          {canEdit && (
            <button type="button" className="vx-button primary" onClick={() => setEditing({})}>
              <Plus size={16} /> Add menu item
            </button>
          )}
        </div>
        {selected.length > 0 && (
          <div className="vx-bulk" role="region" aria-label="Bulk actions">
            <strong>{selected.length} selected</strong>
            {canFlags && (
              <>
                <button type="button" className="vx-button secondary small" disabled={busy} onClick={() => flags(selected, { available: true }, "Items marked available.")}>
                  Mark available
                </button>
                <button type="button" className="vx-button secondary small" disabled={busy} onClick={() => flags(selected, { available: false }, "Items marked sold out.")}>
                  Mark sold out
                </button>
                <button type="button" className="vx-button secondary small" disabled={busy} onClick={() => flags(selected, { hidden: true }, "Items hidden from customers.")}>
                  Hide
                </button>
                <button type="button" className="vx-button secondary small" disabled={busy} onClick={() => flags(selected, { hidden: false }, "Items shown to customers.")}>
                  Show
                </button>
              </>
            )}
            {canRemove && (
              <button type="button" className="vx-button ghost small danger-text" disabled={busy} onClick={() => remove(selectedRows)}>
                <Trash2 size={14} /> Remove
              </button>
            )}
            <button type="button" className="vx-button ghost small" onClick={() => setSelected([])}>
              Clear
            </button>
          </div>
        )}
        {!visible.length ? (
          <EmptyState
            icon={<UtensilsCrossed size={28} />}
            title={items.length ? "No items match" : "This menu is empty"}
            text={items.length ? "Try another category, search or filter." : "Add the restaurant's first dish to start its menu."}
            action={
              !items.length &&
              canEdit && (
                <button type="button" className="vx-button primary" onClick={() => setEditing({})}>
                  <Plus size={16} /> Add menu item
                </button>
              )
            }
          />
        ) : view === "grid" ? (
          <div className="vx-item-grid">
            {visible.map((item) => (
              <article key={item.id} className={`vx-item-card ${selected.includes(item.id) ? "selected" : ""}`}>
                <div className="vx-item-photo">
                  {item.imageId || item.thumbnailId ? (
                    <img src={imageUrl(item.thumbnailId || item.imageId)} alt="" loading="lazy" />
                  ) : (
                    <span>
                      <ImageOff size={22} />
                      No photo
                    </span>
                  )}
                  {(canFlags || canRemove) && (
                    <label className="vx-item-check">
                      <input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} aria-label={`Select ${item.name}`} />
                    </label>
                  )}
                </div>
                <div className="vx-item-body">
                  <strong>{item.name}</strong>
                  <small>{categoryOf(item)?.name || item.category || "Uncategorised"}</small>
                  <b>{priceText(item)}</b>
                  <ItemStatus item={item} />
                </div>
                <footer>
                  {canEdit && (
                    <button type="button" className="vx-button secondary small" onClick={() => setEditing(item)}>
                      <Pencil size={14} /> Edit
                    </button>
                  )}
                  <ActionsMenu label={`More actions for ${item.name}`} actions={itemActions(item)} />
                </footer>
              </article>
            ))}
          </div>
        ) : (
          <div className="vx-table-wrap">
            <table className="vx-table">
              <thead>
                <tr>
                  {(canFlags || canRemove) && (
                    <th className="vx-check-col">
                      <input
                        type="checkbox"
                        aria-label="Select all visible items"
                        checked={visible.every((item) => selected.includes(item.id))}
                        onChange={(event) =>
                          setSelected(event.target.checked ? [...new Set([...selected, ...visible.map((item) => item.id)])] : selected.filter((id) => !visible.some((item) => item.id === id)))
                        }
                      />
                    </th>
                  )}
                  <th>Item</th>
                  <th>Category</th>
                  <th className="numeric">Price</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id}>
                    {(canFlags || canRemove) && (
                      <td className="vx-check-col">
                        <input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} aria-label={`Select ${item.name}`} />
                      </td>
                    )}
                    <td>
                      <div className="vx-name-cell">
                        <span className="vx-thumb">
                          {item.imageId || item.thumbnailId ? <img src={imageUrl(item.thumbnailId || item.imageId)} alt="" loading="lazy" /> : <ImageOff size={16} />}
                        </span>
                        <span>
                          <strong>{item.name}</strong>
                          {item.description && <small>{item.description}</small>}
                        </span>
                      </div>
                    </td>
                    <td className="vx-muted-cell">{categoryOf(item)?.name || item.category || "Uncategorised"}</td>
                    <td className="numeric">{priceText(item)}</td>
                    <td>
                      <ItemStatus item={item} />
                    </td>
                    <td className="vx-actions-cell">
                      {canEdit && (
                        <button type="button" className="vx-icon-button" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>
                          <Pencil size={16} />
                        </button>
                      )}
                      <ActionsMenu label={`More actions for ${item.name}`} actions={itemActions(item)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {editing && (
        <ItemDrawer
          item={editing}
          detail={detail}
          defaultCategory={categories.find((row) => row.id === category)?.name}
          close={() => setEditing(null)}
        />
      )}
      {managing && <CategoryManager detail={detail} close={() => setManaging(false)} />}
      {dialog}
    </div>
  );
}

function ItemDrawer({
  item,
  detail,
  defaultCategory,
  close,
}: {
  item: Row;
  detail: RestaurantDetail;
  defaultCategory?: string;
  close: () => void;
}) {
  const { csrf, notify, canAction } = useVendor();
  const refresh = useVendorRefresh();
  const vendorId = detail.restaurant.id;
  const isNew = !item.id;
  const [form, setForm] = useState({
    name: item.name || "",
    description: item.description || "",
    category: item.category || defaultCategory || detail.categories[0]?.name || "",
    newCategory: "",
    price: item.price === null || item.price === undefined ? "" : String(item.price),
    available: item.available !== false,
    hidden: item.hidden === true,
    confirmSource: false,
  });
  const [options, setOptions] = useState<Row[]>(
    (item.variations || []).map((option: Row) => ({ ...option, price: String(option.price) })),
  );
  const [image, setImage] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key: string, value: unknown) => setForm((current) => ({ ...current, [key]: value }));
  const category = form.category === "__new" ? form.newCategory.trim() : form.category;
  const save = async () => {
    setError("");
    if (form.name.trim().length < 1) return setError("Enter the food name.");
    if (form.category === "__new" && !category) return setError("Enter the new category name.");
    const price = form.price.trim() === "" ? null : Number(form.price);
    if (price !== null && (!Number.isSafeInteger(price) || price < 0 || price > 1000000))
      return setError("Prices are whole naira amounts up to ₦1,000,000.");
    if (options.some((option) => !String(option.label).trim() || !Number.isSafeInteger(Number(option.price))))
      return setError("Give every portion a name and a whole-naira price.");
    if (form.available && price === null && !options.length)
      return setError("Add a price (or portions) before marking this item available.");
    setBusy(true);
    try {
      const saved = await vendorPost(
        "vendors/product",
        {
          vendorId,
          id: item.id,
          name: form.name.trim(),
          description: form.description.trim(),
          category,
          price,
          variations: options.map((option) => ({
            id: option.id,
            label: String(option.label).trim(),
            price: Number(option.price),
            available: option.available !== false,
          })),
          available: form.available,
          confirmSource: form.confirmSource,
        },
        csrf,
      );
      if (image) await vendorPost("vendors/image", { vendorId, productId: saved.id, dataUrl: image }, csrf);
      if (form.hidden !== (item.hidden === true))
        await vendorPost("vendors/product-flags", { vendorId, ids: [saved.id], hidden: form.hidden }, csrf);
      await refresh(vendorId);
      notify(isNew ? `${saved.name} was added to the menu.` : `${saved.name} was updated.`);
      close();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Drawer
      open
      wide
      close={() => !busy && close()}
      title={isNew ? "Add menu item" : `Edit ${item.name}`}
      subtitle={detail.restaurant.name}
      footer={
        <>
          {error && <p className="vx-form-error" role="alert">{error}</p>}
          <button type="button" className="vx-button secondary" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="vx-button primary" onClick={save} disabled={busy}>
            {busy ? "Saving…" : isNew ? "Add item" : "Save changes"}
          </button>
        </>
      }
    >
      <div className="vx-form-grid">
        <ImageUploader
          label="Food photo"
          shape="wide"
          current={item.imageId || item.thumbnailId}
          value={image}
          onChange={setImage}
          removable={false}
          hint="Square or landscape photos look best. Large photos are resized automatically."
        />
        <Field label="Food name">
          <input value={form.name} maxLength={100} onChange={(event) => set("name", event.target.value)} data-autofocus />
        </Field>
        <Field label="Description" optional>
          <textarea rows={3} maxLength={1000} value={form.description} onChange={(event) => set("description", event.target.value)} />
        </Field>
        <div className="vx-form-grid two">
          <Field label="Category">
            <select value={form.category} onChange={(event) => set("category", event.target.value)}>
              {!detail.categories.length && <option value="">Uncategorised</option>}
              {detail.categories.map((row) => (
                <option key={row.id} value={row.name}>
                  {row.name}
                </option>
              ))}
              {form.category && !detail.categories.some((row) => row.name === form.category) && form.category !== "__new" && (
                <option value={form.category}>{form.category}</option>
              )}
              <option value="__new">New category…</option>
            </select>
          </Field>
          {form.category === "__new" ? (
            <Field label="New category name">
              <input value={form.newCategory} maxLength={80} onChange={(event) => set("newCategory", event.target.value)} />
            </Field>
          ) : (
            <Field label="Price (₦)" hint={options.length ? "Portions below set the prices." : "Whole naira, no kobo."} optional={options.length > 0}>
              <input inputMode="numeric" value={form.price} placeholder="e.g. 3500" onChange={(event) => set("price", event.target.value.replace(/[^0-9]/g, ""))} />
            </Field>
          )}
        </div>
        {form.category === "__new" && (
          <Field label="Price (₦)" hint="Whole naira, no kobo." optional={options.length > 0}>
            <input inputMode="numeric" value={form.price} placeholder="e.g. 3500" onChange={(event) => set("price", event.target.value.replace(/[^0-9]/g, ""))} />
          </Field>
        )}
        <fieldset className="vx-fieldset">
          <legend>Portions and variants</legend>
          <p className="vx-hint">Use portions when customers choose a size, e.g. Small ₦2,000 · Large ₦3,500.</p>
          {options.map((option, index) => (
            <div className="vx-option-row" key={option.id || index}>
              <input
                aria-label={`Portion ${index + 1} name`}
                placeholder="Portion name"
                value={option.label}
                maxLength={80}
                onChange={(event) => setOptions((current) => current.map((row, position) => (position === index ? { ...row, label: event.target.value } : row)))}
              />
              <input
                aria-label={`Portion ${index + 1} price`}
                inputMode="numeric"
                placeholder="₦"
                value={option.price}
                onChange={(event) => setOptions((current) => current.map((row, position) => (position === index ? { ...row, price: event.target.value.replace(/[^0-9]/g, "") } : row)))}
              />
              <label className="vx-switch-inline">
                <input
                  type="checkbox"
                  checked={option.available !== false}
                  onChange={(event) => setOptions((current) => current.map((row, position) => (position === index ? { ...row, available: event.target.checked } : row)))}
                />
                Available
              </label>
              <button type="button" className="vx-icon-button" aria-label={`Remove portion ${index + 1}`} onClick={() => setOptions((current) => current.filter((_, position) => position !== index))}>
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          <button type="button" className="vx-button ghost small" onClick={() => setOptions((current) => [...current, { label: "", price: "" }])} disabled={options.length >= 30}>
            <Plus size={14} /> Add portion
          </button>
        </fieldset>
        <div className="vx-toggles">
          <label className="vx-toggle">
            <input type="checkbox" checked={form.available} onChange={(event) => set("available", event.target.checked)} />
            <span>
              <strong>Available to order</strong>
              <small>Turn off to show it as sold out.</small>
            </span>
          </label>
          {canAction("vendors/product-flags") && (
            <label className="vx-toggle">
              <input type="checkbox" checked={!form.hidden} onChange={(event) => set("hidden", !event.target.checked)} />
              <span>
                <strong>Visible on the menu</strong>
                <small>Hidden items stay in this list but customers cannot see them.</small>
              </span>
            </label>
          )}
        </div>
        {item.importSource && item.priceStatus !== "CONFIRMED" && (
          <div className="vx-callout warning">
            <strong>Imported item awaiting confirmation</strong>
            {item.importSource.priceText && <p>Menu source shows: {item.importSource.priceText}</p>}
            {(item.reviewReasons || []).length > 0 && <p>{item.reviewReasons.join(" · ")}</p>}
            <label className="vx-check-inline">
              <input type="checkbox" checked={form.confirmSource} onChange={(event) => set("confirmSource", event.target.checked)} />I checked the name, price and portions against the restaurant's menu.
            </label>
          </div>
        )}
      </div>
    </Drawer>
  );
}

function CategoryManager({ detail, close }: { detail: RestaurantDetail; close: () => void }) {
  const { csrf, notify } = useVendor();
  const refresh = useVendorRefresh();
  const vendorId = detail.restaurant.id;
  const [rows, setRows] = useState<Row[]>(detail.categories.map((row) => ({ ...row })));
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const used = (row: Row) =>
    (detail.restaurant.items || []).filter(
      (item: Row) =>
        !item.archived &&
        (item.categoryId === row.id || String(item.category || "").toLowerCase() === String(row.name).toLowerCase()),
    ).length;
  const move = (index: number, step: number) =>
    setRows((current) => {
      const next = [...current];
      const [row] = next.splice(index, 1);
      next.splice(index + step, 0, row);
      return next;
    });
  const add = () => {
    const value = name.trim();
    if (!value) return;
    if (rows.some((row) => row.name.toLowerCase() === value.toLowerCase())) return setError("That category already exists.");
    setRows((current) => [...current, { name: value }]);
    setName("");
    setError("");
  };
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await vendorPost("vendors/categories", { vendorId, categories: rows.map(({ id, name }) => ({ id, name })) }, csrf);
      await refresh(vendorId);
      notify("Menu categories saved.");
      close();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Menu categories" close={() => !busy && close()}>
      <div className="vx-modal-body">
        <p className="vx-hint">Customers see categories in this order. Rename a category to update all of its items.</p>
        <form
          className="vx-inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
        >
          <input value={name} maxLength={80} placeholder="New category, e.g. Soups" aria-label="New category name" onChange={(event) => setName(event.target.value)} data-autofocus />
          <button type="submit" className="vx-button secondary">
            <Plus size={15} /> Add
          </button>
        </form>
        <ol className="vx-category-editor">
          {rows.map((row, index) => (
            <li key={row.id || `new-${row.name}`}>
              <input
                aria-label={`Category ${index + 1} name`}
                value={row.name}
                maxLength={80}
                onChange={(event) => setRows((current) => current.map((value, position) => (position === index ? { ...value, name: event.target.value } : value)))}
              />
              <small>{row.id ? `${used(row)} items` : "New"}</small>
              <button type="button" className="vx-icon-button" aria-label={`Move ${row.name} up`} disabled={index === 0} onClick={() => move(index, -1)}>
                <ArrowUp size={15} />
              </button>
              <button type="button" className="vx-icon-button" aria-label={`Move ${row.name} down`} disabled={index === rows.length - 1} onClick={() => move(index, 1)}>
                <ArrowDown size={15} />
              </button>
              <button
                type="button"
                className="vx-icon-button"
                aria-label={`Delete ${row.name}`}
                disabled={row.id && used(row) > 0}
                title={row.id && used(row) > 0 ? "Move or remove its items first" : undefined}
                onClick={() => setRows((current) => current.filter((_, position) => position !== index))}
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
          {!rows.length && <li className="vx-quiet">No categories yet.</li>}
        </ol>
        {error && <p className="vx-form-error" role="alert">{error}</p>}
      </div>
      <footer className="vx-modal-footer">
        <button type="button" className="vx-button secondary" onClick={close} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="vx-button primary" onClick={save} disabled={busy}>
          {busy ? "Saving…" : "Save categories"}
        </button>
      </footer>
    </Modal>
  );
}
