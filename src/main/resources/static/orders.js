// API_URL, formatPrice, getSession, clearSession лежат в common.js

const list = document.getElementById("orders-list");
const emptyBox = document.getElementById("orders-empty");
const errorBox = document.getElementById("orders-error");

// Маленький помощник: создаёт элемент, ставит класс и текст.
// Без него каждый элемент занимал бы три строки.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function loadOrders() {
  const session = getSession();
  if (!session) {
    location.href = "/login.html?next=/orders.html";
    return;
  }

  try {
    const response = await fetch(`${API_URL}/user/${session.user.id}/orders`, {
      headers: { "Authorization": "Bearer " + session.token }
    });

    if (response.status === 401 || response.status === 403) {
      clearSession();
      location.href = "/login.html?next=/orders.html";
      return;
    }
    if (!response.ok) {
      throw new Error("Сервер ответил статусом " + response.status);
    }

    renderOrders(await response.json());
  } catch (error) {
    console.error(error);
    errorBox.textContent = "Не удалось загрузить заказы. Проверь, что бэкенд запущен.";
    errorBox.hidden = false;
  }
}

function renderOrders(orders) {
  list.replaceChildren();
  emptyBox.hidden = orders.length > 0;

  // Сначала самые новые
  const sorted = [...orders].sort((a, b) => b.id - a.id);
  sorted.forEach(order => list.appendChild(createOrder(order)));
}

function createOrder(order) {
  const card = el("li", "order");

  // Шапка: номер, дата, статус
  const head = el("div", "order-head");
  const titleBox = el("div");
  titleBox.append(
    el("strong", "order-title", `Заказ № ${order.id}`),
    el("span", "order-date", formatDate(order.createdAt))
  );
  head.append(titleBox, el("span", "order-status", order.status));

  // Состав заказа
  const items = el("ul", "order-items");
  order.items.forEach(item => {
    const row = el("li", "order-item");
    const name = el("span", "order-item-name", item.productName);
    name.appendChild(el("span", "cart-size", `Размер ${item.size}`));
    const qty = el("span", "order-item-qty", `${item.quantity} × ${formatPrice(item.price)}`);
    const sum = el("span", "price", formatPrice(Number(item.price) * item.quantity));
    row.append(name, qty, sum);
    items.appendChild(row);
  });

  // Итог
  const total = order.items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  const footer = el("p", "order-total", "Итого: ");
  footer.appendChild(el("strong", "", formatPrice(total)));

  card.append(head, items, footer);
  return card;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("ru-RU", { dateStyle: "long", timeStyle: "short" });
}

loadOrders();
