// Общий код для всех страниц. Подключается в HTML первым.

// Пустая строка = «тот же адрес, с которого открыта страница».
// Так сайт работает и на localhost:8080, и на любом домене после деплоя.
const API_URL = "";
const CURRENCY = "₽";
const CART_KEY = "cart";
const SESSION_KEY = "session";

// --- Корзина ---
function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch (error) {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

function formatPrice(value) {
  return Number(value).toLocaleString("ru-RU") + " " + CURRENCY;
}

// --- Сессия: токен и данные пользователя после входа ---
function getSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY));
    return session && session.token && session.user ? session : null;
  } catch (error) {
    return null;
  }
}

function saveSession(token, user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ token, user }));
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

// Роль может прийти как "ADMIN" или как "ROLE_ADMIN", обрабатываем оба варианта
function isAdmin(user) {
  return typeof user.role === "string" && user.role.replace("ROLE_", "") === "ADMIN";
}

// --- Блок «Войти» / «Имя · Выйти» в шапке ---
function renderAuthNav() {
  const box = document.getElementById("auth-nav");
  if (!box) return;
  box.replaceChildren();

  const session = getSession();
  if (!session) {
    const link = document.createElement("a");
    link.href = "/login.html";
    link.textContent = "Войти";
    box.appendChild(link);
    return;
  }

  const links = [];
  if (isAdmin(session.user)) {
    const admin = document.createElement("a");
    admin.href = "/admin.html";
    admin.textContent = "Админка";
    if (location.pathname === "/admin.html") {
      admin.setAttribute("aria-current", "page");
    }
    links.push(admin);
  }

  const orders = document.createElement("a");
  orders.href = "/orders.html";
  orders.textContent = "Мои заказы";
  if (location.pathname === "/orders.html") {
    orders.setAttribute("aria-current", "page");
  }

  const hello = document.createElement("span");
  hello.className = "hello";
  hello.textContent = session.user.name;

  const logout = document.createElement("button");
  logout.className = "link-button";
  logout.type = "button";
  logout.textContent = "Выйти";
  logout.addEventListener("click", () => {
    clearSession();
    renderAuthNav();
  });

  box.append(...links, orders, hello, logout);
}

renderAuthNav();
