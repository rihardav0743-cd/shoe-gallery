const els = {
  grid: document.getElementById("grid"),
  count: document.getElementById("count"),
  search: document.getElementById("search"),
  sort: document.getElementById("sort"),
  clear: document.getElementById("clear"),
  sizeMin: document.getElementById("sizeMin"),
  sizeMax: document.getElementById("sizeMax"),
  brand: document.getElementById("filter-brand"),
  type: document.getElementById("filter-type"),
  color: document.getElementById("filter-color"),
  gender: document.getElementById("filter-gender"),
  lightbox: document.getElementById("lightbox"),
  lightboxImg: document.getElementById("lightboxImg"),
  lightboxMeta: document.getElementById("lightboxMeta"),
  closeLightbox: document.getElementById("closeLightbox"),
};

let allShoes = [];
let filters = {
  q: "",
  brand: new Set(),
  type: new Set(),
  color: new Set(),
  gender: new Set(),
  sizeMin: null,
  sizeMax: null,
  sort: "featured",
};

function norm(s) {
  return (s ?? "").toString().trim().toLowerCase();
}

function uniqueValues(items, key) {
  const set = new Set();
  for (const it of items) {
    const v = it[key];
    if (Array.isArray(v)) v.forEach(x => set.add(x));
    else if (v !== undefined && v !== null && v !== "") set.add(v);
  }
  return Array.from(set).sort((a, b) => String(a).localeCompare(String(b)));
}

function chip(container, label, setRef) {
  const id = `${container.id}-${label}`.replace(/\s+/g, "-").toLowerCase();
  const wrap = document.createElement("label");
  wrap.className = "chip";
  wrap.setAttribute("for", id);

  const input = document.createElement("input");
  input.type = "checkbox";
  input.id = id;

  const text = document.createElement("span");
  text.textContent = label;

  input.addEventListener("change", () => {
    if (input.checked) setRef.add(label);
    else setRef.delete(label);
    render();
  });

  wrap.appendChild(input);
  wrap.appendChild(text);
  container.appendChild(wrap);
}

function buildFilters() {
  els.brand.innerHTML = "";
  els.type.innerHTML = "";
  els.color.innerHTML = "";
  els.gender.innerHTML = "";

  for (const v of uniqueValues(allShoes, "brand")) chip(els.brand, v, filters.brand);
  for (const v of uniqueValues(allShoes, "type")) chip(els.type, v, filters.type);
  for (const v of uniqueValues(allShoes, "color")) chip(els.color, v, filters.color);
  for (const v of uniqueValues(allShoes, "gender")) chip(els.gender, v, filters.gender);
}

function matchesMultiSet(value, set) {
  if (set.size === 0) return true;
  return set.has(value);
}

function matchesSize(shoe) {
  const min = filters.sizeMin;
  const max = filters.sizeMax;
  if (min == null && max == null) return true;

  const sizes = Array.isArray(shoe.sizes) ? shoe.sizes.map(Number) : [];
  if (sizes.length === 0) return false;

  const lo = min == null ? -Infinity : min;
  const hi = max == null ? Infinity : max;
  return sizes.some(s => s >= lo && s <= hi);
}

function matchesSearch(shoe) {
  const q = norm(filters.q);
  if (!q) return true;

  const hay = [
    shoe.name,
    shoe.brand,
    shoe.type,
    shoe.color,
    shoe.gender,
    ...(shoe.tags || []),
  ]
    .map(norm)
    .join(" | ");

  return hay.includes(q);
}

function applyFilters(items) {
  return items.filter(shoe => {
    return (
      matchesSearch(shoe) &&
      matchesMultiSet(shoe.brand, filters.brand) &&
      matchesMultiSet(shoe.type, filters.type) &&
      matchesMultiSet(shoe.color, filters.color) &&
      matchesMultiSet(shoe.gender, filters.gender) &&
      matchesSize(shoe)
    );
  });
}

function parseDate(s) {
  // expects YYYY-MM-DD
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : 0;
}

function applySort(items) {
  const sorted = [...items];
  switch (filters.sort) {
    case "name_asc":
      sorted.sort((a, b) => String(a.name).localeCompare(String(b.name)));
      break;
    case "name_desc":
      sorted.sort((a, b) => String(b.name).localeCompare(String(a.name)));
      break;
    case "newest":
      sorted.sort((a, b) => parseDate(b.added) - parseDate(a.added));
      break;
    case "featured":
    default:
      sorted.sort((a, b) => {
        const fa = !!a.featured;
        const fb = !!b.featured;
        if (fa !== fb) return fb - fa;
        return parseDate(b.added) - parseDate(a.added);
      });
      break;
  }
  return sorted;
}

function openLightbox(shoe) {
  els.lightboxImg.src = shoe.image;
  els.lightboxImg.alt = shoe.name;

  const lines = [];
  lines.push(`<div><strong>${escapeHtml(shoe.name)}</strong></div>`);
  lines.push(
    `<div>${escapeHtml(shoe.brand)} • ${escapeHtml(shoe.type)} • ${escapeHtml(
      shoe.color
    )} • ${escapeHtml(shoe.gender)}</div>`
  );

  if (Array.isArray(shoe.sizes) && shoe.sizes.length) {
    lines.push(`<div>Sizes: ${shoe.sizes.join(", ")}</div>`);
  }
  if (Array.isArray(shoe.tags) && shoe.tags.length) {
    lines.push(`<div>Tags: ${shoe.tags.map(escapeHtml).join(", ")}</div>`);
  }

  els.lightboxMeta.innerHTML = lines.join("");
  els.lightbox.style.display = "grid";
  els.lightbox.setAttribute("aria-hidden", "false");
}

function closeLightbox() {
  els.lightbox.style.display = "none";
  els.lightbox.setAttribute("aria-hidden", "true");
  els.lightboxImg.src = "";
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function card(shoe) {
  const div = document.createElement("div");
  div.className = "card";
  div.tabIndex = 0;

  const img = document.createElement("img");
  img.className = "thumb";
  img.loading = "lazy";
  img.src = shoe.image;
  img.alt = shoe.name;

  const meta = document.createElement("div");
  meta.className = "meta";

  const name = document.createElement("div");
  name.className = "name";
  name.textContent = shoe.name;

  const tags = document.createElement("div");
  tags.className = "tags";
  const tagLine = [
    shoe.brand,
    shoe.type,
    shoe.color,
    shoe.gender,
    Array.isArray(shoe.tags) ? shoe.tags.join(" • ") : "",
  ]
    .filter(Boolean)
    .join(" • ");
  tags.textContent = tagLine;

  meta.appendChild(name);
  meta.appendChild(tags);

  div.appendChild(img);
  div.appendChild(meta);

  div.addEventListener("click", () => openLightbox(shoe));
  div.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") openLightbox(shoe);
  });

  return div;
}

function render() {
  // read inputs
  filters.q = els.search.value || "";
  filters.sort = els.sort.value;

  const min = els.sizeMin.value.trim();
  const max = els.sizeMax.value.trim();
  filters.sizeMin = min === "" ? null : Number(min);
  filters.sizeMax = max === "" ? null : Number(max);

  // filter + sort
  const filtered = applySort(applyFilters(allShoes));

  els.grid.innerHTML = "";
  for (const shoe of filtered) els.grid.appendChild(card(shoe));

  els.count.textContent = String(filtered.length);
}

function resetAll() {
  filters.q = "";
  filters.brand.clear();
  filters.type.clear();
  filters.color.clear();
  filters.gender.clear();
  filters.sizeMin = null;
  filters.sizeMax = null;
  filters.sort = "featured";

  els.search.value = "";
  els.sort.value = "featured";
  els.sizeMin.value = "";
  els.sizeMax.value = "";

  // uncheck all chips
  document.querySelectorAll(".chip input[type='checkbox']").forEach(cb => (cb.checked = false));
  render();
}

async function init() {
  const res = await fetch("shoes.json", { cache: "no-store" });
  allShoes = await res.json();

  buildFilters();

  // events
  els.search.addEventListener("input", render);
  els.sort.addEventListener("change", render);
  els.sizeMin.addEventListener("input", render);
  els.sizeMax.addEventListener("input", render);
  els.clear.addEventListener("click", resetAll);

  els.closeLightbox.addEventListener("click", closeLightbox);
  els.lightbox.addEventListener("click", (e) => {
    if (e.target === els.lightbox) closeLightbox();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeLightbox();
  });

  render();
}

init().catch(err => {
  console.error(err);
  els.grid.innerHTML = `<div style="color:#ffb4b4">Failed to load shoes.json. Check console.</div>`;
});
