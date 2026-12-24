const groups = [
  ["종류", "채소·과일", "육류·달걀", "수산물", "유제품", "곡물", "기타"],
  ["보관 장소", "냉장", "냉동", "실온"]
];

function classification(row) {
  try {
    const saved = JSON.parse(localStorage.getItem("cook.item." + row.id));
    if (Array.isArray(saved) && saved.length === 2) return saved;
  } catch {}
  return ["미분류", "미지정"];
}

function classificationFields(row) {
  const values = classification(row);
  groups.forEach(([title, ...options], i) => {
    const label = node("label", title);
    const select = node("select", "");
    select.add(new Option(i ? "미지정" : "미분류"));
    options.forEach(value => select.add(new Option(value)));
    select.value = values[i];
    label.append(select);
    $("#fields").append(label);
  });
  $("#fields").append(node("small", "종류와 보관 장소는 이 브라우저에만 저장돼요."));
}

function saveClassification(id, remove = false) {
  const key = "cook.item." + id;
  try {
    if (remove) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(Array.from(document.querySelectorAll("#fields select"), s => s.value)));
  } catch {
    alert("재료 변경은 완료했지만 브라우저 저장소에 분류를 반영하지 못했어요.");
  }
}

function renderCharts(rows) {
  const charts = $("#charts");
  charts.replaceChildren();
  const tags = rows.map(classification);
  const deadlines = rows.map(r => !r.expiration_date ? "미입력" : r.days < 0 ? "만료" :
    r.days <= 3 ? "오늘~3일" : "4일 이상");
  const series = [
    ["재료 종류", groups[0].slice(1).concat("미분류"), tags.map(t => t[0])],
    ["유통기한", ["만료", "오늘~3일", "4일 이상", "미입력"], deadlines],
    ["보관 장소", ["냉장", "냉동", "실온", "미지정"], tags.map(t => t[1])]
  ];
  for (const [title, labels, values] of series) {
    const card = node("article", "");
    card.append(node("strong", title));
    const bar = node("div", "", "distribution");
    card.append(bar);
    labels.forEach((label, i) => {
      const count = values.filter(value => value === label).length;
      if (!count && (title === "재료 종류" || label.startsWith("미"))) return;
      const pct = count * 100 / (rows.length || 1);
      const color = label.startsWith("미") ? "#a1ada9" :
        (title === "유통기한" ? ["#cd5244","#f6ad3b","#28966e"] :
          ["#228666","#639ed5","#e5a042","#bc77a0","#9485cd","#739696"])[i];
      const segment = node("span", "");
      segment.style.background = color;
      segment.style.width = pct + "%";
      bar.append(segment);
      const line = node("div", label, "stat");
      line.style.setProperty("--dot", color);
      line.append(node("b", count + "건" + (title === "재료 종류" ? " · " + Math.round(pct) + "%" : "")));
      card.append(line);
    });
    if (!rows.length && title === "재료 종류") card.append(node("p", "등록된 재료가 없어요."));
    charts.append(card);
  }
}

function externalLink(title, url) {
  const a = node("a", title);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

async function loadMaps() {
  if (window.kakao?.maps?.services) return kakao.maps;
  const {key} = await api("/ui/map-config");
  if (!key) return null;
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&libraries=services&appkey=" + encodeURIComponent(key);
    script.onerror = reject;
    script.onload = () => window.kakao?.maps ? kakao.maps.load(() => resolve(kakao.maps)) : reject();
    document.head.append(script);
    setTimeout(reject, 10000);
  });
}

function setupMarkets() {
  const panel = $("#markets");
  const form = $("#finder");
  const status = $("#mapStatus");
  const canvas = $("#storeMap");
  const frame = node("div", "", "mapFrame");
  const toggle = button("지도 크게 보기", () => {
    const large = frame.classList.toggle("large");
    toggle.textContent = large ? "× 닫기" : "지도 크게 보기";
    toggle.focus();
  });
  canvas.before(frame);
  frame.append(toggle, canvas);
  frame.hidden = true;
  document.addEventListener("keydown", e => {
    if (!modal.open && e.key === "Escape" && frame.classList.contains("large")) toggle.click();
  });
  let activeMap;
  new ResizeObserver(() => {
    if (!activeMap || !canvas.clientWidth) return;
    const center = activeMap.getCenter();
    activeMap.relayout();
    activeMap.setCenter(center);
  }).observe(canvas);
  const list = $("#places");
  if (location.hash === "#markets") panel.open = true;
  let request = 0;
  const key = "cook.markets.v1";
  const modal = $("#marketDialog");
  const editor = $("#marketEditor");
  const info = $("#marketInfo");
  const error = $("#marketDialog [role=alert]");
  let favorites = [];
  try {
    favorites = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(favorites)) throw new Error();
  } catch {
    favorites = [];
    status.textContent = "저장된 단골마트를 읽지 못했어요.";
  }
  const saved = place => favorites.find(p => p.id === place.id);
  const address = p => p.road_address_name || p.address_name;
  const route = p => externalLink("길찾기 ↗", "https://map.kakao.com/link/to/" + encodeURIComponent(p.id));
  function orderLink(place) {
    if (!place?.order) return null;
    try {
      const url = new URL(place.order);
      if (url.protocol !== "https:" || url.username || url.password) return null;
      const link = externalLink("주문하기 ↗", url.href);
      link.className = "primary";
      return link;
    } catch { return null; }
  }
  function persist(next) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      error.textContent = "저장하지 못했어요. 브라우저 저장 공간을 확인하세요.";
      return;
    }
    favorites = next;
    modal.close();
    showFavorites();
  }
  $("#closeMarket").onclick = () => modal.close();
  function openStore(place, editing = false) {
    const favorite = saved(place);
    const p = favorite || place;
    $("#marketName").textContent = p.place_name;
    $("#marketAddress").textContent = address(p) + (place.distance ? " · " + place.distance + "m" : "");
    error.textContent = "";
    editor.hidden = !editing;
    info.hidden = editing;
    info.replaceChildren();
    if (editing) {
      editor.elements.title.value = p.place_name;
      for (const field of ["order", "phone", "delivery", "hours"]) editor.elements[field].value = p[field] || "";
      $("#removeMarket").hidden = !favorite;
      $("#removeMarket").onclick = () => {
        if (confirm(p.place_name + "을 단골에서 삭제할까요?")) persist(favorites.filter(f => f.id !== p.id));
      };
      editor.onsubmit = event => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(editor));
        const entry = {id:p.id, x:p.x, y:p.y, address_name:address(p), place_name:data.title.trim(),
          phone:data.phone.trim(), order:data.order.trim(), delivery:data.delivery.trim(), hours:data.hours.trim()};
        if (!entry.place_name || (entry.order && !orderLink(entry))) {
          error.textContent = "마트 이름과 https://로 시작하는 공식 주문 주소를 확인하세요.";
          return;
        }
        persist([entry, ...favorites.filter(f => f.id !== p.id)]);
      };
    } else {
      if (p.delivery) info.append(node("p", "배달 · " + p.delivery));
      if (p.hours) info.append(node("p", "영업시간 · " + p.hours));
      const actions = node("div", "", "actions");
      const order = orderLink(p);
      if (order) {
        info.append(node("p", new URL(order.href).hostname + "에서 상품을 담고 결제하세요."));
        actions.append(order);
      } else info.append(node("p", "공식 주문 링크를 저장하면 여기서 주문 페이지를 열 수 있어요."));
      if (p.phone) actions.append(externalLink("전화 " + p.phone, "tel:" + p.phone.replace(/[^0-9+]/g, "")));
      actions.append(route(p), button(favorite ? "단골 정보 수정" : "★ 단골 등록", () => openStore(p, true)));
      info.append(actions);
    }
    if (!modal.open) modal.showModal();
    if (editing) editor.elements.title.focus();
  }

  function draw(places, maps) {
    list.replaceChildren();
    let map, bounds;
    if (maps && places.length) {
      frame.hidden = canvas.hidden = false;
      bounds = new maps.LatLngBounds();
      map = new maps.Map(canvas, {center: new maps.LatLng(places[0].y, places[0].x), level: 4});
      activeMap = map;
      map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT);
    }
    for (const place of places) {
      const favorite = saved(place);
      const title = favorite ? "★ " + favorite.place_name : place.place_name;
      const row = node("div", "", "store");
      const focus = button(title, () => openStore(place));
      row.append(focus, node("span", address(place)));
      if (map) {
        const position = new maps.LatLng(place.y, place.x);
        bounds.extend(position);
        const marker = new maps.Marker({map, position, title});
        maps.event.addListener(marker, "click", () => openStore(place));
        row.append(button("위치", () => {
          map.setLevel(3);
          map.panTo(position);
          canvas.scrollIntoView({block:"center"});
        }));
      }
      const order = orderLink(favorite);
      if (order) row.append(order);
      row.append(button(favorite ? "수정" : "★ 단골 등록", () => openStore(place, true)), route(place));
      list.append(row);
    }
    if (map && places.length > 1) map.setBounds(bounds);
  }

  async function showFavorites() {
    const current = ++request;
    activeMap = null;
    frame.hidden = canvas.hidden = true;
    canvas.replaceChildren();
    draw(favorites, null);
    status.textContent = favorites.length ? "단골마트 " + favorites.length + "곳 · 핀이나 이름을 눌러 주문하세요." :
      "아직 단골마트가 없어요. 검색 결과에서 ★ 단골 등록을 눌러 주세요.";
    if (!favorites.length) return;
    const maps = await loadMaps().catch(() => null);
    if (current !== request) return;
    if (maps) draw(favorites, maps);
    else status.textContent = "지도를 불러오지 못했어요. 아래 목록에서 주문할 수 있어요.";
  }
  $("#favorites").onclick = showFavorites;
  if (favorites.length) {
    panel.open = true;
    showFavorites();
  }
  async function search(near) {
    const current = ++request;
    const type = form.querySelector("select").value;
    const area = form.querySelector("input").value.trim();
    if (!near && !area) {
      status.textContent = "동네나 역 이름을 입력해 주세요.";
      return;
    }
    const query = near ? "내 주변 " + type : area.includes(type) ? area : area + " " + type;
    list.replaceChildren(externalLink("카카오맵에서 " + query + " 검색 ↗", "https://map.kakao.com/link/search/" + encodeURIComponent(query)));
    status.textContent = "검색 준비 중…";
    activeMap = null;
    frame.hidden = canvas.hidden = true;
    canvas.replaceChildren();
    try {
      const maps = await loadMaps();
      if (current !== request) return;
      if (!maps) {
        status.textContent = "아래 링크에서 검색 결과를 열고 매장을 선택해 길찾기를 이용하세요." +
          (near ? " 위치는 카카오맵에서 설정해 주세요." : "");
        return;
      }
      const options = {size: 5};
      if (near) {
        status.textContent = "현재 위치를 확인하고 있어요.";
        const {coords} = await new Promise((ok, fail) =>
          navigator.geolocation.getCurrentPosition(ok, fail, {timeout: 10000}));
        if (current !== request) return;
        options.location = new maps.LatLng(coords.latitude, coords.longitude);
        options.radius = 5000;
        options.sort = maps.services.SortBy.DISTANCE;
      }
      status.textContent = "매장 검색 중…";
      new maps.services.Places().keywordSearch(near ? type : query, (places, result) => {
        if (current !== request) return;
        if (result !== maps.services.Status.OK) {
          status.textContent = "검색 결과를 찾지 못했어요. 다른 동네를 입력해 보세요.";
          return;
        }
        status.textContent = query + " · " + places.length + "곳";
        draw(places, maps);
      }, options);
    } catch {
      if (current === request) status.textContent = "지도나 위치를 불러올 수 없어요. 아래 링크로 검색해 주세요.";
    }
  }
  form.onsubmit = event => { event.preventDefault(); search(false); };
  $("#nearby").onclick = () => search(true);
}

document.addEventListener("DOMContentLoaded", () => {
  if (page === "items") setupMarkets();
});

