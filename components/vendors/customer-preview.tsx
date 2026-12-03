"use client";
import { useMemo, useState } from "react";
import { Clock3, ImageOff, MapPin, ShieldAlert } from "lucide-react";
import { imageUrl, money, type RestaurantDetail, type Row } from "./vendor-data";
import { Modal, OperationalPill, RestaurantLogo } from "./vendor-ui";

// Renders the menu the way the customer app lists it: only items customers can
// see, in the administrator's category order. Nothing here is public.
export function customerItems(detail: RestaurantDetail) {
  const order = detail.categories.map((category) => category.name.toLowerCase());
  const rank = (item: Row) => {
    const index = order.indexOf(String(item.category || "").toLowerCase());
    return index < 0 ? order.length : index;
  };
  return (detail.restaurant.items || [])
    .filter((item: Row) => !item.archived && !item.hidden)
    .map((item: Row, position: number) => ({ item, position }))
    .sort((a: Row, b: Row) => rank(a.item) - rank(b.item) || a.position - b.position)
    .map(({ item }: Row) => item);
}

const priceOf = (item: Row) =>
  item.variations?.length
    ? `From ${money(Math.min(...item.variations.map((option: Row) => Number(option.price))))}`
    : item.price === null || item.price === undefined
      ? "Price pending"
      : money(item.price);

export default function CustomerPreview({
  detail,
  close,
}: {
  detail: RestaurantDetail;
  close: () => void;
}) {
  const restaurant = detail.restaurant;
  const items = useMemo(() => customerItems(detail), [detail]);
  const groups = useMemo(() => {
    const map = new Map<string, Row[]>();
    for (const item of items) {
      const key = item.category || "Menu";
      map.set(key, [...(map.get(key) || []), item]);
    }
    return [...map.entries()];
  }, [items]);
  const [active, setActive] = useState(groups[0]?.[0] || "");
  return (
    <Modal title="Customer preview" close={close} className="vx-preview-modal">
      <p className="vx-preview-note">
        <ShieldAlert size={16} />
        {detail.summary.publication === "PUBLISHED" && !detail.summary.suspended
          ? "This is how customers currently see the restaurant."
          : "Private preview. Customers cannot see this restaurant until it is published."}
      </p>
      <div className="vx-phone">
        <div className="vx-phone-screen">
          <div
            className="vx-preview-cover"
            style={
              restaurant.coverImageId
                ? { backgroundImage: `url(${imageUrl(restaurant.coverImageId)})` }
                : undefined
            }
          >
            {!restaurant.coverImageId && <span>No cover image</span>}
          </div>
          <div className="vx-preview-head">
            <RestaurantLogo id={restaurant.profileImageId} name={restaurant.name} size={58} />
            <div>
              <h3>{restaurant.name}</h3>
              <p>{restaurant.category}</p>
              <span>
                <Clock3 size={13} /> {restaurant.eta ? `${restaurant.eta} min prep` : "Prep time not set"}
                <OperationalPill status={detail.summary.operational} />
              </span>
              {restaurant.address && (
                <span>
                  <MapPin size={13} /> {restaurant.address}
                </span>
              )}
            </div>
          </div>
          {restaurant.description && <p className="vx-preview-description">{restaurant.description}</p>}
          {groups.length > 0 && (
            <div className="vx-preview-tabs" role="tablist" aria-label="Menu categories">
              {groups.map(([name]) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  aria-selected={active === name}
                  className={active === name ? "active" : ""}
                  onClick={() => {
                    setActive(name);
                    document.getElementById(`preview-${name}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          <div className="vx-preview-menu">
            {!groups.length && <p className="vx-quiet">No menu items are visible to customers yet.</p>}
            {groups.map(([name, rows]) => (
              <section key={name} id={`preview-${name}`}>
                <h4>{name}</h4>
                {rows.map((item) => {
                  const soldOut = item.available === false;
                  return (
                    <article key={item.id} className={soldOut ? "sold-out" : ""}>
                      <div>
                        <strong>{item.name}</strong>
                        {item.description && <p>{item.description}</p>}
                        <span>{priceOf(item)}</span>
                        {soldOut && <em>Sold out</em>}
                      </div>
                      {item.imageId || item.thumbnailId ? (
                        <img src={imageUrl(item.thumbnailId || item.imageId)} alt="" loading="lazy" />
                      ) : (
                        <span className="vx-preview-noimg">
                          <ImageOff size={18} />
                        </span>
                      )}
                    </article>
                  );
                })}
              </section>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
