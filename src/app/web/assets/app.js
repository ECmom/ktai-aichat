const $ = selector => document.querySelector(selector);
const page = location.pathname.split("/").pop() || "home";
$("#" + page).hidden = false;
document.querySelectorAll("nav a").forEach(a => {
  if (a.pathname === location.pathname) {
    a.setAttribute("aria-current", "page");
    document.title = a.textContent + " · 냉장고 파먹기";
  }
});

function node(tag, text, className = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  return el;
}

function button(text, handler) {
  const b = node("button", text);
  b.onclick = handler;
  return b;
}

async function api(path, method = "GET", data) {
  const result = await fetch(path, {
    method, headers: {"Content-Type": "application/json"}, body: JSON.stringify(data)
  }).catch(() => { throw new Error("서버에 연결할 수 없습니다."); });
  const body = await result.json().catch(() => null);
  if (!result.ok || !body) {
    throw new Error(typeof body?.detail === "string" ? body.detail :
      result.status === 422 ? "입력값을 확인하세요." : "요청을 처리하지 못했습니다.");
  }
  return body;
}

async function load(target, path, render) {
  const box = node("div", "불러오는 중…");
  target.replaceChildren(box);
  try {
    const data = await api(path);
    box.replaceChildren();
    render(box, data);
  } catch (err) {
    box.replaceChildren(node("p", err.message), button("다시 시도", () => load(target, path, render)));
  }
}

const fields = {
  item: [["name", "재료명", "text", true], ["quantity", "수량 (예: 3개, 반 팩)", "text"],
    ["expiration_date", "유통기한", "date"]],
  board: [["title", "레시피 제목", "text", true], ["ingredients", "재료와 분량", "textarea"],
    ["content", "만드는 방법", "textarea", true]]
};
const dialog = $("dialog");
const editor = $("#editor");
$("#cancel").onclick = () => dialog.close();

function edit(kind, row = {}) {
  const recipe = kind === "board";
  $("#title").textContent = (recipe ? "레시피" : "식재료") + (row.id ? " 수정" : " 추가");
  $("#fields").replaceChildren();
  const error = $("#editor [role=alert]");
  error.textContent = "";
  for (const [name, label, type, required] of fields[kind]) {
    const wrap = node("label", label + (required ? " *" : ""));
    const field = document.createElement(type === "textarea" ? type : "input");
    if (type === "textarea") field.rows = name === "content" ? 7 : 2;
    else field.type = type;
    field.name = name;
    field.value = row[name] || "";
    field.required = !!required;
    wrap.append(field);
    $("#fields").append(wrap);
  }
  if (!recipe) classificationFields(row);
  const submit = $("#editor .primary");
  dialog.oncancel = event => { if (submit.disabled) event.preventDefault(); };
  editor.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = {};
    for (const [key, value] of new FormData(editor)) data[key] = value.trim() || null;
    submit.disabled = $("#cancel").disabled = true;
    try {
      const saved = await api("/" + kind + "/" + (row.id || ""), row.id ? "PUT" : "POST", data);
      if (!recipe) saveClassification(saved.id);
      dialog.close();
      refresh();
      if (page === "chat") $("#chat [role=alert]").textContent = "레시피 보관함에 저장했습니다.";
    } catch (err) {
      error.textContent = err.message;
    } finally {
      submit.disabled = $("#cancel").disabled = false;
    }
  };
  dialog.showModal();
}

function actions(kind, row) {
  const group = node("div", "", "actions");
  group.append(button("수정", () => edit(kind, row)), button("삭제", async event => {
    if (!confirm("‘" + (row.name || row.title) + "’ 항목을 삭제할까요?")) return;
    const b = event.currentTarget;
    b.disabled = true;
    try {
      await api("/" + kind + "/" + row.id, "DELETE");
      if (kind === "item") saveClassification(row.id, true);
      refresh();
    } catch (err) {
      alert(err.message);
      b.disabled = false;
    }
  }));
  return group;
}

function inventory(box, {items, today}) {
  const rows = items.map(row => ({...row, days: row.expiration_date ?
    (Date.parse(row.expiration_date) - Date.parse(today)) / 86400000 : Infinity}));
  rows.sort((a, b) => a.days - b.days);
  if (page === "home") renderCharts(rows);
  const visible = page === "home" ? rows.filter(row => row.days <= 3) : rows;
  if (!visible.length) {
    box.append(node("p", items.length ? "기한이 지났거나 3일 이내인 재료가 없어요." :
      "냉장고가 비어 있어요. 첫 재료를 등록해 보세요.", "empty"));
    if (!items.length) box.append(button("＋ 재료 추가", () => edit("item")));
  }
  for (const row of visible) {
    const line = node("article", "", "line");
    const info = node("div", "");
    info.append(node("strong", row.name), node("small", (row.quantity || "수량 미입력") +
      " · " + (row.expiration_date || "기한 미입력")));
    line.append(info);
    if (row.days <= 0) line.append(node("b", row.days === 0 ? "D-Day" : "만료", "red"));
    else if (row.days <= 3) line.append(node("b", "임박 (D-" + row.days + ")", "orange"));
    if (page === "items") {
      info.append(node("small", classification(row).join(" · ")));
      line.append(actions("item", row));
    }
    box.append(line);
  }
}

function recipes(box, rows) {
  if (!rows.length) box.append(node("p", "아직 저장한 레시피가 없어요. AI 셰프의 답변도 저장할 수 있어요.", "empty"));
  for (const row of page === "home" ? rows.slice(0, 3) : rows) {
    const card = node("details", "");
    card.append(node("summary", row.title));
    if (row.ingredients) card.append(node("h3", "재료"), node("p", row.ingredients));
    card.append(node("h3", "만드는 방법"), node("p", row.content));
    if (page === "board") card.append(actions("board", row));
    box.append(card);
  }
}

$("#addItem").onclick = () => edit("item");
$("#addRecipe").onclick = () => edit("board");
$("#shop").onclick = async () => {
  $("#markets").open = true;
  const box = $("#shopping");
  box.hidden = false;
  box.textContent = "냉장고 재료를 살펴보고 있어요…";
  $("#shop").disabled = true;
  try {
    const result = await api("/item/shopping", "POST");
    box.replaceChildren(node("h2", "추천 장보기 목록"), node("p", result.message));
    const copy = button("목록 복사", async () => {
      try {
        await navigator.clipboard.writeText(result.message);
        copy.textContent = "복사 완료";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(box.querySelector("p"));
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        copy.textContent = "선택된 목록을 Ctrl+C로 복사하세요";
      }
    });
    box.append(copy, button("단골마트에서 주문", () => {
      $("#markets").open = true;
      $("#favorites").click();
      $("#markets").scrollIntoView();
    }));
  } catch (err) {
    box.textContent = err.message;
  } finally {
    $("#shop").disabled = false;
  }
};

function refresh() {
  $("#shopping").hidden = true;
  if (page === "home" || page === "items") load($(page === "home" ? "#soon" : "#inventory"), "/item/", inventory);
  if (page === "home" || page === "board") load($(page === "home" ? "#recent" : "#recipes"), "/board/", recipes);
}
refresh();

const historyBox = $("#history");
const input = $("#ask textarea");
const send = $("#ask button");
function bubble(row) {
  const user = row.role === "user";
  const el = node("article", "", user ? "user" : "chef");
  el.append(node("strong", user ? "나" : "AI 셰프"), node("p", row.message));
  if (!user) el.append(button("레시피로 저장", () => edit("board", {
    title: row.message.split("\n")[0].replace(/^[#* ]+/, "").slice(0, 60),
    content: row.message
  })));
  return el;
}
async function readHistory() {
  send.disabled = true;
  historyBox.textContent = "대화를 불러오는 중…";
  try {
    const rows = await api("/aichat/");
    historyBox.replaceChildren(...rows.map(bubble));
    if (!rows.length) historyBox.append(node("p", "어떤 재료를 활용하고 싶으세요?", "empty"));
    send.disabled = false;
    historyBox.scrollTop = historyBox.scrollHeight;
  } catch (err) {
    historyBox.replaceChildren(err.message, button("다시 시도", readHistory));
  }
}
if (page === "chat") readHistory();
$("#ask").onsubmit = async event => {
  event.preventDefault();
  const message = input.value.trim();
  if (!message || send.disabled) return;
  send.disabled = input.readOnly = true;
  const status = $("#chat [role=alert]");
  status.textContent = "셰프가 답변을 준비하고 있어요…";
  try {
    const rows = await api("/aichat/", "POST", {message});
    historyBox.querySelector(".empty")?.remove();
    historyBox.append(...rows.map(bubble));
    historyBox.scrollTop = historyBox.scrollHeight;
    input.value = status.textContent = "";
  } catch (err) {
    status.textContent = err.message;
  } finally {
    send.disabled = input.readOnly = false;
    input.focus();
  }
};
