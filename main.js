// Import Firebase modules
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.2.1/firebase-app.js";
import { getFirestore, collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, where } from "https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBdcYEcb_V3I6-HdPlWFxZ3EIVENHMfV-w",
  authDomain: "webmanager-13446.firebaseapp.com",
  projectId: "webmanager-13446",
  storageBucket: "webmanager-13446.firebasestorage.app",
  messagingSenderId: "185339799604",
  appId: "1:185339799604:web:972276088926c419d9c261",
  measurementId: "G-VH90JKCLDH"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const itemsCol = collection(db, "items");

let items = [];
let openDropdowns = new Set();

// --- Load items from Firestore ---
async function loadItems() {
  const snapshot = await getDocs(itemsCol);
  items = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
  renderItems();
}

// --- Render items in the list ---
function renderItems() {
  const search = (document.getElementById("search").value || "").toLowerCase();
  const itemsDiv = document.getElementById("items");
  itemsDiv.innerHTML = "";

  const sortedItems = [...items].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  );

  sortedItems.forEach(item => {
    if (!item.name.toLowerCase().includes(search)) return;

    const minStock = item.minStock ?? 3; // Default if not set
    const itemDiv = document.createElement("div");
    itemDiv.className = "item" + (item.stock < minStock ? " stock-low" : "");

    const header = document.createElement("div");
    header.className = "item-header";
    header.innerHTML = `<span>${item.name}</span><span>Stock: ${item.stock}</span>`;
    header.onclick = () => toggleDropdown(item.id);
    itemDiv.appendChild(header);

    const content = document.createElement("div");
    content.className = "dropdown-content";
    content.id = `content-${item.id}`;

    // Stock input
    const stockInput = document.createElement("input");
    stockInput.type = "number";
    stockInput.min = 0;
    stockInput.value = item.stock;
    stockInput.addEventListener("change", () => updateStock(item, Number(stockInput.value)));
    content.appendChild(stockInput);

    // Add stock
    const addDiv = document.createElement("div");
    addDiv.className = "controls";
    const addInput = document.createElement("input");
    addInput.type = "number";
    addInput.min = 0;
    addInput.value = 0;
    const addBtn = document.createElement("button");
    addBtn.textContent = "+";
    addBtn.addEventListener("click", () => {
      updateStock(item, item.stock + Number(addInput.value));
      addInput.value = 0;
    });
    addDiv.appendChild(addInput);
    addDiv.appendChild(addBtn);
    content.appendChild(addDiv);

    // Subtract stock
    const subDiv = document.createElement("div");
    subDiv.className = "controls";
    const subInput = document.createElement("input");
    subInput.type = "number";
    subInput.min = 0;
    subInput.value = 0;
    const subBtn = document.createElement("button");
    subBtn.textContent = "-";
    subBtn.addEventListener("click", () => {
      updateStock(item, item.stock - Number(subInput.value));
      subInput.value = 0;
    });
    subDiv.appendChild(subInput);
    subDiv.appendChild(subBtn);
    content.appendChild(subDiv);

    // Empty line before location
    const spacingDiv = document.createElement("div");
    spacingDiv.className = "spacing-row";
    content.appendChild(spacingDiv);

    // Location input
    const locDiv = document.createElement("div");
    locDiv.className = "row";
    const locLabel = document.createElement("label");
    locLabel.textContent = "Localização:";
    const locInput = document.createElement("input");
    locInput.type = "text";
    locInput.value = item.location || "";
    locInput.addEventListener("change", () => updateLocation(item, locInput.value));
    locDiv.appendChild(locLabel);
    locDiv.appendChild(locInput);
    content.appendChild(locDiv);

    // Delete button
    const deleteDiv = document.createElement("div");
    deleteDiv.className = "delete-row";
    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => deleteItem(item.id));
    deleteDiv.appendChild(deleteBtn);
    content.appendChild(deleteDiv);

    itemDiv.appendChild(content);

    if (openDropdowns.has(item.id)) content.classList.add("show");
    itemsDiv.appendChild(itemDiv);
  });
}

// --- CRUD Functions ---
function toggleDropdown(id) {
  const content = document.getElementById(`content-${id}`);
  if (!content) return;
  content.classList.toggle("show");
  openDropdowns.has(id) ? openDropdowns.delete(id) : openDropdowns.add(id);
}

async function updateStock(item, newStock) {
  const docRef = doc(db, "items", item.id);
  await updateDoc(docRef, { stock: Math.max(0, newStock) });
  await loadItems();
}

async function updateLocation(item, newLocation) {
  const docRef = doc(db, "items", item.id);
  await updateDoc(docRef, { location: newLocation });
  await loadItems();
}

async function deleteItem(id) {
  await deleteDoc(doc(db, "items", id));
  openDropdowns.delete(id);
  await loadItems();
}

async function addItem() {
  const name = document.getElementById("newName").value.trim();
  const stock = Number(document.getElementById("newStock").value || 0);
  const location = document.getElementById("newLocation").value.trim();
  const minStock = 3; // default min stock

  if (!name) return;

  const q = query(itemsCol, where("name", "==", name));
  const snapshot = await getDocs(q);

  if (!snapshot.empty) {
    // Merge with existing
    const existing = snapshot.docs[0];
    const docRef = doc(db, "items", existing.id);
    await updateDoc(docRef, {
      stock: existing.data().stock + stock,
      location: location || existing.data().location,
      minStock: existing.data().minStock ?? minStock
    });
  } else {
    // Add new
    await addDoc(itemsCol, { name, stock, location, minStock });
  }

  document.getElementById("newName").value = "";
  document.getElementById("newStock").value = "";
  document.getElementById("newLocation").value = "";

  await loadItems();
}

// --- Low Stock Popup ---
function closeModal() {
  document.getElementById("lowStockModal").style.display = "none";
}

function showLowStock() {
  const modal = document.getElementById("lowStockModal");
  const listDiv = document.getElementById("lowStockList");
  listDiv.innerHTML = "";

  const lowItems = items
    .filter(i => i.stock < (i.minStock ?? 3))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

  if (lowItems.length === 0) {
    alert("No low stock items.");
    return;
  }

  lowItems.forEach(i => {
  const div = document.createElement("div");
  div.className = "low-item";
  div.style.display = "flex";
  div.style.justifyContent = "space-between";
  div.style.alignItems = "center";

  const nameSpan = document.createElement("span");
  nameSpan.textContent = i.name;
  nameSpan.style.flex = "1"; // left side

  const stockSpan = document.createElement("span");
  stockSpan.textContent = `Stock: ${i.stock}`;
  stockSpan.style.flex = "1";
  stockSpan.style.textAlign = "center"; // center

  const locSpan = document.createElement("span");
  locSpan.textContent = i.location || "";
  locSpan.style.flex = "1";
  locSpan.style.textAlign = "right"; // right side

  div.appendChild(nameSpan);
  div.appendChild(stockSpan);
  div.appendChild(locSpan);
  listDiv.appendChild(div);
});


  modal.style.display = "block";
}

// --- Clear Database ---
async function clearDB() {
  if (!confirm("Clear entire database?")) return;
  const snapshot = await getDocs(itemsCol);
  for (const d of snapshot.docs) {
    await deleteDoc(doc(db, "items", d.id));
  }
  openDropdowns.clear();
  await loadItems();
  alert("Database cleared");
}

// --- Excel Import ---
async function importExcel(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

  for (const row of rows) {
    const name = row.name || row.Name || row["Item"] || row["Nome"] || "";
    const stock = Number(row.stock || row.Stock || 0);
    const location = row.location || row.Location || row.Localização || "";
    const minStock = Number(row.minStock || row.MinStock || row["Low Stock"] || 3);

    if (!name) continue;

    const q = query(itemsCol, where("name", "==", name));
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      const existing = snapshot.docs[0];
      const docRef = doc(db, "items", existing.id);
      await updateDoc(docRef, {
        stock: existing.data().stock + stock,
        location: location || existing.data().location,
        minStock: existing.data().minStock ?? minStock
      });
    } else {
      await addDoc(itemsCol, { name, stock, location, minStock });
    }
  }

  await loadItems();
  alert("Excel import finished!");
}

function triggerExcelImport() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".xlsx,.xls,.csv";
  input.addEventListener("change", () => {
    if (input.files[0]) importExcel(input.files[0]);
  });
  input.click();
}

// --- Event listeners ---
document.getElementById("addBtn").addEventListener("click", addItem);
document.getElementById("importExcelBtn").addEventListener("click", triggerExcelImport);
document.getElementById("showLowStockBtn").addEventListener("click", showLowStock);
document.getElementById("clearDBBtn").addEventListener("click", clearDB);
document.getElementById("closeLowStockBtn").addEventListener("click", closeModal);
document.getElementById("search").addEventListener("input", loadItems);

// Initial load
loadItems();

