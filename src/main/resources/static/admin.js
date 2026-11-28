// API_URL, getSession, isAdmin лежат в common.js

const gate = document.getElementById("admin-gate");
const panel = document.getElementById("admin-panel");

const categoryForm = document.getElementById("category-form");
const productForm = document.getElementById("product-form");
const sizeForm = document.getElementById("size-form");
const stockForm = document.getElementById("stock-form");

const categorySelect = productForm.elements.categoryId;
const productSelect = sizeForm.elements.productId;
const stockProductSelect = stockForm.elements.productId;
const stockSizeSelect = stockForm.elements.sizeId;

let allSizes = []; // все размеры с остатками, нужны форме «Остатки на складе»

// --- Вход на страницу: пускаем только админа ---
// Это лишь удобство: настоящую защиту делает бэкенд (hasRole("ADMIN")).
function init() {
  const session = getSession();
  if (!session || !isAdmin(session.user)) {
    gate.hidden = false;
    return;
  }
  panel.hidden = false;
  loadLists();
}

// --- Списки для выпадающих меню ---
async function loadLists() {
  try {
    const [productsResponse, sizesResponse] = await Promise.all([
      fetch(`${API_URL}/products`),
      fetch(`${API_URL}/product_sizes`)
    ]);
    const products = productsResponse.ok ? await productsResponse.json() : [];
    allSizes = sizesResponse.ok ? await sizesResponse.json() : [];
    const categories = await fetchCategories(products);

    fillSelect(categorySelect, categories, c => c.name, "Выбери категорию");
    fillSelect(productSelect, products, p => `${p.name} (${p.category.name})`, "Выбери товар");
    // В форму остатков берём только товары, у которых уже есть хотя бы один размер
    const productsWithSizes = products.filter(p => allSizes.some(item => item.product.id === p.id));
    fillSelect(stockProductSelect, productsWithSizes, p => `${p.name} (${p.category.name})`, "Выбери товар");
    fillStockSizes();
  } catch (error) {
    console.error(error);
  }
}

async function fetchCategories(products) {
  try {
    const response = await fetch(`${API_URL}/categories`);
    if (response.ok) return await response.json();
  } catch (error) {
    // идём дальше, возьмём категории из товаров
  }
  // Запасной путь: собираем категории из списка товаров
  const map = new Map();
  products.forEach(p => map.set(p.category.id, p.category));
  return [...map.values()];
}

// Размеры выбранного товара, с текущим остатком в подписи
function fillStockSizes() {
  const productId = Number(stockProductSelect.value);
  const sizes = allSizes.filter(item => item.product.id === productId);
  const placeholder = productId ? "Выбери размер" : "Сначала выбери товар";
  fillSelect(stockSizeSelect, sizes, item => `${item.size}, сейчас ${item.quantity} шт.`, placeholder);
}

stockProductSelect.addEventListener("change", fillStockSizes);

function fillSelect(select, items, getLabel, placeholder) {
  const previous = select.value; // запоминаем выбор, чтобы не сбивать его при обновлении

  select.replaceChildren();
  const first = document.createElement("option");
  first.value = "";
  first.textContent = placeholder;
  select.appendChild(first);

  items.forEach(item => {
    const option = document.createElement("option");
    option.value = String(item.id);
    option.textContent = getLabel(item);
    select.appendChild(option);
  });

  select.value = previous;
  if (select.selectedIndex === -1) select.selectedIndex = 0; // прежнего значения в списке нет
}

// --- Отправка данных на бэкенд (с токеном админа) ---
async function send(path, body, method = "POST") {
  const session = getSession();
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + session.token
    },
    body: JSON.stringify(body)
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error("Нет прав. Войди как администратор (если только что выдал себе роль, выйди и войди заново).");
  }
  if (!response.ok) {
    throw new Error(await errorText(response));
  }
}

async function errorText(response) {
  try {
    const data = await response.json();
    if (data.message) return data.message;
  } catch (error) {
    // ответ без JSON
  }
  return `Бэкенд отклонил запрос (код ${response.status}). Проверь поля.`;
}

// --- Одна функция «вешает» отправку на любую из трёх форм ---
// submit получает данные формы и возвращает текст об успехе или бросает ошибку.
// keep: какие поля оставить заполненными после успеха.
function setupForm(form, submit, keep = []) {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    setMessage(form, "", false);

    try {
      const text = await submit(new FormData(form));

      const kept = keep.map(name => [name, form.elements[name].value]);
      form.reset();
      kept.forEach(([name, value]) => { form.elements[name].value = value; });

      setMessage(form, text, false);
    } catch (error) {
      console.error(error);
      const text = error instanceof TypeError
        ? "Нет связи с сервером. Проверь, что бэкенд запущен."
        : error.message;
      setMessage(form, text, true);
    } finally {
      button.disabled = false;
    }
  });
}

function setMessage(form, text, isError) {
  const box = form.querySelector(".form-msg");
  box.textContent = text;
  box.className = isError ? "form-msg form-error" : "form-msg form-ok";
  box.hidden = text === "";
}

// --- Три формы ---
setupForm(categoryForm, async data => {
  const name = data.get("name").trim();
  await send("/categories/create", { name });
  await loadLists(); // новая категория сразу появится в форме товара
  return `Категория «${name}» создана.`;
});

setupForm(productForm, async data => {
  const name = data.get("name").trim();
  await send("/products", {
    name,
    description: data.get("description").trim(),
    price: Number(data.get("price")),
    categoryId: Number(data.get("categoryId"))
  });
  await loadLists(); // новый товар сразу появится в форме размеров
  return `Товар «${name}» создан. Теперь добавь ему размеры.`;
}, ["categoryId"]);

setupForm(sizeForm, async data => {
  const size = data.get("size").trim();
  await send(`/products/${data.get("productId")}/size/create`, {
    size,
    quantity: Number(data.get("quantity"))
  });
  await loadLists(); // новый размер сразу виден в форме остатков
  return `Размер ${size} добавлен.`;
}, ["productId"]);

setupForm(stockForm, async data => {
  const quantity = Number(data.get("quantity"));
  await send(`/product_sizes/${data.get("sizeId")}`, { quantity }, "PATCH");
  await loadLists(); // подписи размеров покажут новый остаток
  return `Готово: на складе теперь ${quantity} шт.`;
}, ["productId"]);

init();
