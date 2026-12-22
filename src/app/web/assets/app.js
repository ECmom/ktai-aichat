const select = selector => document.querySelector(selector);
async function request(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const error = new Error(response.statusText);
    if (typeof body?.detail === "string") error.detail = body.detail;
    error.status = response.status; throw error;
  }
  return response.json();
}

function element(tag, text, className = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

const input = select("#chat input");
const log = select("#history");
const submit = select("#chat button");
const search = select("#search input");
const category = select("#search select");
const money = value => value.toLocaleString("ko-KR") + "원";
const link = (text, href, style) => {
  const a = element("a", text, style);
  a.href = href;
  return a;
};
function button(text, action, disabled = false) {
  const b = element("button", text);
  b.onclick = action;
  b.disabled = disabled;
  return b;
}

let cart = [];
try {
  const saved = JSON.parse(localStorage.getItem("layer.cart"));
  if (Array.isArray(saved)) cart = saved;
} catch {}
function updateCount() {
  select(".bag b").textContent = cart.reduce((sum, line) => sum + line.qty, 0);
}
function save() {
  updateCount();
  try {
    localStorage.setItem("layer.cart", JSON.stringify(cart));
  } catch {
    alert("저장 공간을 사용할 수 없어 새로고침하면 변경 사항이 사라집니다.");
  }
}
updateCount();

function showCart(box) {
  box.replaceChildren();
  if (!cart.length) box.append(element("p", "장바구니가 비어 있습니다."));
  let total = 0;
  for (const line of cart) {
    const row = element("div", "", "line");
    const info = link(line.name, "#items/" + encodeURIComponent(line.id));
    info.append(element("small", line.color + " / " + line.size));
    function change(qty) {
      if (qty) line.qty = qty;
      else cart.splice(cart.indexOf(line), 1);
      save();
      showCart(box);
    }
    total += line.qty * line.price;
    row.append(info, button("−", () => change(line.qty - 1), line.qty <= 1),
      element("span", line.qty), button("+", () => change(line.qty + 1), line.qty >= line.stock),
      element("strong", money(line.price * line.qty)), button("삭제", () => change(0)));
    box.append(row);
  }
  if (cart.length) box.append(element("h3", "예상 합계　" + money(total)),
    element("p", "담을 때의 가격과 재고 기준입니다. 이 브라우저에만 저장됩니다."));
  box.append(link("상품 보기 →", "#items", "primary"));
}

function options(box, item, rows) {
  if (!rows.length) {
    box.append(element("p", "등록된 옵션이 없습니다."));
    return;
  }
  const sizes = element("div");
  const status = element("p", "색상과 사이즈를 선택해 주세요.");
  const add = button("장바구니 담기", () => {
    const line = cart.find(matches);
    if (line) line.qty++;
    else cart.push({id:item.id, name:item.name, price:item.price, color:choice.color,
      size:choice.size, stock:choice.stock, qty:1});
    save();
    location.hash = "cart";
  }, true);
  add.className = "primary";
  let choice;
  const matches = line => line.id === item.id && line.color === choice.color && line.size === choice.size;
  function group(label, values, pick) {
    const field = element("fieldset");
    field.append(element("legend", label));
    for (const [value, stock] of values) {
      const b = button(value + (stock ? "" : " (품절)"), () => {
        field.querySelectorAll("button").forEach(el => el.setAttribute("aria-pressed", el === b));
        pick(value);
      }, !stock);
      b.setAttribute("aria-pressed", false);
      field.append(b);
    }
    return field;
  }
  const colors = [...new Set(rows.map(r => r.color))];
  box.append(group("색상", colors.map(c => [c, rows.some(r => r.color === c && r.stock)]), color => {
    add.disabled = true;
    status.textContent = "사이즈를 선택해 주세요.";
    const variants = rows.filter(r => r.color === color);
    sizes.replaceChildren(group("사이즈", variants.map(r => [r.size, r.stock]), size => {
      choice = variants.find(r => r.size === size);
      const qty = cart.find(matches)?.qty || 0;
      add.disabled = qty >= choice.stock;
      status.textContent = "재고 " + choice.stock + "개 · 장바구니 " + qty + "개";
    }));
  }), sizes, status, add);
}

function photo(item) {
  const frame = element("div", "", "photo");
  frame.innerHTML = '<svg viewBox="0 0 100 70" aria-hidden="true"><path d="M40 18a10 10 0 1 1 10 10v6L9 54q-6 6 2 6h78q8 0 2-6L50 34" fill="none" stroke="currentColor" stroke-width="3"/></svg>';
  if (/^https?:\/\//i.test(item.image_url)) {
    const img = new Image();
    img.alt = item.name;
    img.loading = "lazy";
    img.onload = () => frame.replaceChildren(img);
    img.src = item.image_url;
    frame.append(img);
    img.onerror = () => img.remove();
  }
  return frame;
}
function summary(box, item) {
  box.append(element("strong", item.name), element("p", money(item.price)),
    element("small", "★ " + item.rate, "rating"));
}

async function detail(box, id) {
  const path = "/item/" + encodeURIComponent(id);
  const item = await request(path);
  const info = element("div");
  const layout = element("article", "", "product");
  layout.append(photo(item), info);
  box.replaceChildren(layout);
  const label = element("small");
  info.append(label);
  categories.then(rows => label.textContent = rows.find(c => c.id === item.category_id)?.name || "");
  summary(info, item);
  if (item.description) info.append(element("p", item.description));
  const controls = element("div", "옵션 불러오는 중…");
  info.append(controls);
  async function loadOptions() {
    controls.textContent = "옵션 불러오는 중…";
    try {
      const rows = await request(path + "/options");
      controls.replaceChildren();
      options(controls, item, rows);
    } catch (error) {
      const message = error.status === 503 ? "현재 옵션과 재고를 확인할 수 없어 담기가 일시 중단되었습니다. " : "옵션을 불러오지 못했습니다. ";
      controls.replaceChildren(message, button("다시 시도", loadOptions));
    }
  }
  await loadOptions();
}

const categories = request("/item/categories").then(rows => {
  rows.forEach(row => category.add(new Option(row.name, row.id)));
  return rows;
}).catch(() => {
  category.hidden = true;
  return [];
});
async function list(box, page) {
  const board = page === "board";
  const params = new URLSearchParams();
  if (page === "items") {
    if (search.value.trim()) params.set("q", search.value.trim());
    if (category.value) params.set("category_id", category.value);
  }
  const rows = await request(board ? "/board/getall" : "/item/" + (params.size ? "?" + params : ""));
  box.replaceChildren();
  if (!rows.length) box.append(element("p", board ? "등록된 글이 없습니다." :
    params.size ? "검색 결과가 없습니다." : "등록된 상품이 없습니다."));
  for (const item of rows) {
    if (board) {
      const post = element("details");
      const title = element("summary", item.title);
      if (item.created_at) title.append(element("small", new Date(item.created_at).toLocaleDateString("ko-KR")));
      post.append(title, element("p", item.content));
      box.append(post);
    } else {
      const card = link("", "#items/" + encodeURIComponent(item.id), "card");
      card.append(photo(item));
      summary(card, item);
      box.append(card);
    }
  }
}

async function navigate() {
  const [route, id] = location.hash.slice(1).split("/");
  const page = route === "items" && id ? "detail" :
    ["items", "chat", "board", "cart"].includes(route) ? route : "home";
  document.querySelectorAll("main section").forEach(s => s.hidden = s.id !== page);
  document.querySelectorAll("nav a").forEach(a => {
    if (a.hash === "#" + route) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  window.scrollTo(0, 0);
  if (page === "chat") return input.focus();
  const target = select("#" + page + " [aria-live]");
  const box = element("div", "불러오는 중…", page === "items" || page === "home" ? "grid" : "");
  target.replaceChildren(box);
  if (page === "cart") return showCart(box);
  try {
    if (page === "detail") await detail(box, decodeURIComponent(id));
    else await list(box, page);
  } catch (error) {
    box.replaceChildren(element("p", error.status === 404 ? "상품을 찾을 수 없습니다." : "불러오지 못했습니다."),
      button("다시 시도", navigate));
  }
}
select("#search").onsubmit = event => { event.preventDefault(); navigate(); };
category.onchange = navigate;
window.addEventListener("hashchange", navigate);
navigate();
select("#chat form").onsubmit = async event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text || submit.disabled) return;
  const reply = element("p", "답변을 작성하고 있어요…", "answer");
  log.append(element("p", text, "question"), reply);
  log.scrollTop = log.scrollHeight;
  input.value = "";
  submit.disabled = true;
  try {
    const userId = sessionStorage.getItem("chatId") || crypto.randomUUID?.() ||
      Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
    sessionStorage.setItem("chatId", userId);
    reply.textContent = await request("/aichat/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, question: text }),
    });
  } catch (error) {
    reply.textContent = error.detail || "답변을 받지 못했습니다. 잠시 후 다시 시도해 주세요.";
    if (!input.value) input.value = text;
  } finally {
    submit.disabled = false;
    log.scrollTop = log.scrollHeight;
  }
};
