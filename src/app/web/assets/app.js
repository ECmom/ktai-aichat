const select = selector => document.querySelector(selector);
const question = select(".preview .question");
const answer = select(".preview .answer");
const examples = [
  [question.textContent, answer.textContent],
  ["냉장고에 달걀과 밥이 있어. 뭘 만들까?", "간장 달걀밥은 어때요? 따뜻한 밥에 달걀프라이를 올리고 간장과 참기름을 넣어 비벼 보세요."],
  ["‘도와주셔서 감사합니다’를 영어로 어떻게 말해?", "“Thank you for your help.”라고 하면 자연스러워요."],
];
let index = 0;
function changeExample(step) {
  index = (index + step + examples.length) % examples.length;
  [question.textContent, answer.textContent] = examples[index];
  document.querySelectorAll(".dots i").forEach((dot, i) => dot.classList.toggle("on", i === index));
}
select("#prev").onclick = () => changeExample(-1);
select("#next").onclick = () => changeExample(1);

async function request(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const error = new Error(response.statusText);
    if (typeof body?.detail === "string") error.detail = body.detail;
    throw error;
  }
  return response.json();
}

function element(tag, text, className = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

async function loadList(page) {
  const board = page.id === "board";
  const list = page.querySelector(".list");
  list.textContent = "불러오는 중…";
  try {
    const rows = await request(board ? "/board/getall" : "/item/");
    list.replaceChildren();
    if (!rows.length) list.textContent = board ? "등록된 글이 없습니다." : "등록된 상품이 없습니다.";
    for (const row of rows) {
      const card = element("article", "", "panel");
      card.append(element("strong", board ? row.title : row.name));
      if (board && row.created_at) card.append(element("small", new Date(row.created_at).toLocaleDateString("ko-KR")));
      card.append(element("p", board ? row.content : row.price.toLocaleString("ko-KR") + "원 · 평점 " + row.rate));
      list.append(card);
    }
  } catch {
    list.textContent = "목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
  }
}

const input = select("input");
const log = select("#history");
const submit = select("form button");
function navigate() {
  const id = location.hash.slice(1);
  const page = ["chat", "board", "items"].includes(id) ? document.getElementById(id) : select("#home");
  document.querySelectorAll("main section").forEach(section => section.hidden = section !== page);
  document.querySelectorAll("nav a").forEach(link => {
    if (link.hash === "#" + page.id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  window.scrollTo(0, 0);
  if (page.id === "chat") input.focus();
  if (page.querySelector(".list")) loadList(page);
}
window.addEventListener("hashchange", navigate);
navigate();

select("form").onsubmit = async event => {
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
