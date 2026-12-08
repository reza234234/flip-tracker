// Reza Zarlons - CS 111 Project 4: Flip Tracker
// Tracks Pokémon cards you buy and sell, and works out your profit.
// Each card is stored as an object in the `cards` array and saved to
// localStorage as JSON so the list is still there after a refresh.

// ===================== Data =====================

const STORAGE_KEY = "flipTrackerCards";
const CONDITIONS = ["Raw", "PSA 7", "PSA 8", "PSA 9", "PSA 10"];

let cards = [];               // every card, inventory and sold
let currentTab = "inventory"; // "inventory", "sold" or "stats"
let expandedId = null;        // id of the row that is showing its details
let sellingId = null;         // id of the card open in the "Mark Sold" popup

// ===================== DOM elements =====================

const addForm = document.getElementById("add-form");
const nameInput = document.getElementById("card-name");
const setInput = document.getElementById("card-set");
const conditionSelect = document.getElementById("card-condition");
const buyPriceInput = document.getElementById("buy-price");
const buyDateInput = document.getElementById("buy-date");
const formMessage = document.getElementById("form-message");

const totalSpentEl = document.getElementById("total-spent");
const totalSoldEl = document.getElementById("total-sold");
const totalProfitEl = document.getElementById("total-profit");
const inventoryCountEl = document.getElementById("inventory-count");
const soldCountEl = document.getElementById("sold-count");

const tabButtons = document.querySelectorAll(".tab");
const listPanel = document.getElementById("list-panel");
const statsPanel = document.getElementById("stats-panel");
const searchInput = document.getElementById("search-input");
const sortSelect = document.getElementById("sort-select");
const table = document.getElementById("card-table");
const tableHead = document.getElementById("table-head");
const tableBody = document.getElementById("table-body");
const emptyMessage = document.getElementById("empty-message");

const sellModal = document.getElementById("sell-modal");
const modalTitle = document.getElementById("modal-title");
const salePriceInput = document.getElementById("sale-price");
const platformSelect = document.getElementById("sale-platform");
const feesInput = document.getElementById("sale-fees");
const profitPreview = document.getElementById("profit-preview");
const saleMessage = document.getElementById("sale-message");

// ===================== Helper functions (these return values) =====================

// Turns a number into money text, e.g. -5 -> "-$5.00"
function formatMoney(amount) {
    const sign = amount < 0 ? "-" : "";
    return sign + "$" + Math.abs(amount).toFixed(2);
}

// Turns "2026-11-02" into "11/02/26"
function formatDate(isoDate) {
    if (!isoDate) {
        return "—";
    }
    const [year, month, day] = isoDate.split("-");
    return `${month}/${day}/${year.slice(2)}`;
}

// Today's date as "YYYY-MM-DD" (the format a date input uses)
function todayString() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
}

// Makes a unique id for a new card
function createId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// Profit for one sold card: sale price minus what we paid minus fees
function calculateProfit(card) {
    if (!card.sold) {
        return 0;
    }
    return card.salePrice - card.buyPrice - card.fees;
}

// Finds a card in the array by its id
function findCard(id) {
    return cards.find(card => card.id === id);
}

// Adds up the numbers shown in the header (uses a for loop)
function getTotals() {
    let totalSpent = 0;
    let totalSold = 0;
    let totalProfit = 0;
    let soldCount = 0;

    for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        totalSpent += card.buyPrice;
        if (card.sold) {
            totalSold += card.salePrice;
            totalProfit += calculateProfit(card);
            soldCount++;
        }
    }

    return {
        totalSpent: totalSpent,
        totalSold: totalSold,
        totalProfit: totalProfit,
        soldCount: soldCount,
        inventoryCount: cards.length - soldCount
    };
}

// Returns the cards for the current tab, after search and sorting
function getVisibleCards() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    const showSold = currentTab === "sold";

    // keep only inventory or only sold cards
    let list = cards.filter(card => card.sold === showSold);

    // search by card name or set
    if (searchTerm !== "") {
        list = list.filter(card =>
            card.name.toLowerCase().includes(searchTerm) ||
            card.set.toLowerCase().includes(searchTerm)
        );
    }

    // on the Sold tab, "price" means the sale price
    const priceOf = card => (card.sold ? card.salePrice : card.buyPrice);
    const sortBy = sortSelect.value;

    list.sort((a, b) => {
        if (sortBy === "oldest") {
            return a.dateBought.localeCompare(b.dateBought);
        } else if (sortBy === "price-high") {
            return priceOf(b) - priceOf(a);
        } else if (sortBy === "price-low") {
            return priceOf(a) - priceOf(b);
        } else if (sortBy === "name") {
            return a.name.localeCompare(b.name);
        }
        return b.dateBought.localeCompare(a.dateBought); // "newest"
    });

    return list;
}

// Example cards so the page isn't empty the first time
function getSampleCards() {
    return [
        { id: createId(), name: "Charizard ex", set: "151", condition: "PSA 10", buyPrice: 190, dateBought: "2026-11-02",
          sold: true, salePrice: 265, fees: 35, platform: "eBay", dateSold: "2026-11-21" },
        { id: createId(), name: "Mew ex", set: "151", condition: "PSA 9", buyPrice: 45, dateBought: "2026-11-05",
          sold: true, salePrice: 70, fees: 0, platform: "Card show", dateSold: "2026-11-18" },
        { id: createId(), name: "Umbreon VMAX", set: "Evolving Skies", condition: "Raw", buyPrice: 420, dateBought: "2026-11-10",
          sold: false, salePrice: 0, fees: 0, platform: "", dateSold: "" },
        { id: createId(), name: "Lugia V", set: "Silver Tempest", condition: "Raw", buyPrice: 160, dateBought: "2026-11-14",
          sold: false, salePrice: 0, fees: 0, platform: "", dateSold: "" },
        { id: createId(), name: "Gengar VMAX", set: "Fusion Strike", condition: "PSA 9", buyPrice: 150, dateBought: "2026-11-20",
          sold: false, salePrice: 0, fees: 0, platform: "", dateSold: "" }
    ];
}

// Loads saved cards from localStorage (JSON). Falls back to the samples.
function loadCards() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved !== null) {
            return JSON.parse(saved);
        }
    } catch (error) {
        console.warn("Could not load saved cards:", error);
    }
    return getSampleCards();
}

// ===================== Building table pieces (these return elements) =====================

// Makes one <td> with text in it
function makeCell(text, className) {
    const cell = document.createElement("td");
    cell.textContent = text;
    if (className) {
        cell.className = className;
    }
    return cell;
}

// Makes a small button with a data-action the table click handler reads
function makeButton(label, action, className, ariaLabel) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.className = className;
    button.dataset.action = action;
    if (ariaLabel) {
        button.setAttribute("aria-label", ariaLabel);
    }
    return button;
}

// Builds the main row for one card
function buildRow(card) {
    const row = document.createElement("tr");
    row.className = "card-row";
    if (card.id === expandedId) {
        row.classList.add("expanded");
    }
    row.dataset.id = card.id;
    row.tabIndex = 0;

    // name with the set underneath
    const nameCell = document.createElement("td");
    const nameText = document.createElement("span");
    nameText.className = "card-name";
    nameText.textContent = card.name;
    const setText = document.createElement("span");
    setText.className = "card-set";
    setText.textContent = card.set || "No set listed";
    nameCell.appendChild(nameText);
    nameCell.appendChild(setText);
    row.appendChild(nameCell);

    // condition badge (graded cards get a gold badge)
    const conditionCell = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = card.condition === "Raw" ? "badge" : "badge graded";
    badge.textContent = card.condition;
    conditionCell.appendChild(badge);
    row.appendChild(conditionCell);

    const actionsCell = document.createElement("td");
    actionsCell.className = "actions";

    if (card.sold) {
        const profit = calculateProfit(card);
        row.appendChild(makeCell(formatMoney(card.buyPrice)));
        row.appendChild(makeCell(formatMoney(card.salePrice)));
        row.appendChild(makeCell(formatMoney(profit), profit >= 0 ? "positive" : "negative"));
        actionsCell.appendChild(makeButton("Undo", "unsell", "btn btn-ghost btn-small"));
    } else {
        row.appendChild(makeCell(formatDate(card.dateBought)));
        row.appendChild(makeCell(formatMoney(card.buyPrice)));
        actionsCell.appendChild(makeButton("Mark Sold", "sell", "btn btn-primary btn-small"));
    }

    actionsCell.appendChild(makeButton("✕", "delete", "icon-btn", "Delete " + card.name));
    row.appendChild(actionsCell);
    return row;
}

// Builds the extra row that shows when a card row is clicked
function buildDetailRow(card, columnCount) {
    const row = document.createElement("tr");
    row.className = "detail-row";
    const cell = document.createElement("td");
    cell.colSpan = columnCount;

    const details = [
        ["Set", card.set || "—"],
        ["Bought on", formatDate(card.dateBought)]
    ];
    if (card.sold) {
        details.push(["Sold on", card.platform]);
        details.push(["Sale date", formatDate(card.dateSold)]);
        details.push(["Fees", formatMoney(card.fees)]);
    }

    details.forEach(([label, value]) => {
        const item = document.createElement("span");
        item.className = "detail-item";
        const strong = document.createElement("strong");
        strong.textContent = value;
        item.append(label + ": ", strong);
        cell.appendChild(item);
    });

    row.appendChild(cell);
    return row;
}

// ===================== Showing things on the page (no return value) =====================

// Saves the cards array to localStorage as JSON
function saveCards() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
    } catch (error) {
        console.warn("Could not save cards:", error);
    }
}

// Updates the totals in the header and the counts on the tabs
function renderSummary() {
    const totals = getTotals();
    totalSpentEl.textContent = formatMoney(totals.totalSpent);
    totalSoldEl.textContent = formatMoney(totals.totalSold);
    totalProfitEl.textContent = formatMoney(totals.totalProfit);
    inventoryCountEl.textContent = totals.inventoryCount;
    soldCountEl.textContent = totals.soldCount;
}

// Draws the Inventory or Sold table
function renderTable() {
    const visibleCards = getVisibleCards();
    const headers = currentTab === "sold"
        ? ["Card", "Condition", "Bought for", "Sold for", "Profit", ""]
        : ["Card", "Condition", "Bought", "Buy price", ""];

    // table header
    tableHead.innerHTML = "";
    const headRow = document.createElement("tr");
    headers.forEach(text => {
        const th = document.createElement("th");
        th.textContent = text;
        headRow.appendChild(th);
    });
    tableHead.appendChild(headRow);

    // table rows
    tableBody.innerHTML = "";

    if (visibleCards.length === 0) {
        table.hidden = true;
        emptyMessage.hidden = false;
        if (searchInput.value.trim() !== "") {
            emptyMessage.textContent = "No cards match your search.";
        } else if (currentTab === "sold") {
            emptyMessage.textContent = "No sold cards yet. Click \"Mark Sold\" on a card in your inventory.";
        } else {
            emptyMessage.textContent = "Your inventory is empty. Add a card above.";
        }
        return;
    }

    table.hidden = false;
    emptyMessage.hidden = true;

    visibleCards.forEach(card => {
        tableBody.appendChild(buildRow(card));
        if (card.id === expandedId) {
            tableBody.appendChild(buildDetailRow(card, headers.length));
        }
    });
}

// Fills in the Stats tab and draws the bar chart
function renderStats() {
    const soldCards = cards.filter(card => card.sold);
    const totals = getTotals();

    document.getElementById("stat-sold-count").textContent = soldCards.length;
    document.getElementById("stat-inventory-value").textContent =
        formatMoney(totals.totalSpent - soldCards.reduce((sum, card) => sum + card.buyPrice, 0));

    const avgEl = document.getElementById("stat-avg-profit");
    const bestEl = document.getElementById("stat-best-flip");
    const bestNameEl = document.getElementById("stat-best-name");

    if (soldCards.length === 0) {
        avgEl.textContent = "$0.00";
        bestEl.textContent = "—";
        bestNameEl.textContent = "Sell a card to see this";
    } else {
        avgEl.textContent = formatMoney(totals.totalProfit / soldCards.length);

        // find the card with the highest profit
        let best = soldCards[0];
        soldCards.forEach(card => {
            if (calculateProfit(card) > calculateProfit(best)) {
                best = card;
            }
        });
        bestEl.textContent = formatMoney(calculateProfit(best));
        bestNameEl.textContent = best.name;
    }

    // bar chart: total profit for each condition
    const chart = document.getElementById("profit-chart");
    chart.innerHTML = "";

    if (soldCards.length === 0) {
        const note = document.createElement("p");
        note.className = "chart-empty";
        note.textContent = "No sales yet.";
        chart.appendChild(note);
        return;
    }

    const profitByCondition = CONDITIONS.map(condition => {
        const total = soldCards
            .filter(card => card.condition === condition)
            .reduce((sum, card) => sum + calculateProfit(card), 0);
        return { condition: condition, total: total };
    });

    const biggest = Math.max(1, ...profitByCondition.map(item => Math.abs(item.total)));

    profitByCondition.forEach(item => {
        const column = document.createElement("div");
        column.className = "bar-col";

        const value = document.createElement("span");
        value.className = "bar-value";
        value.textContent = formatMoney(item.total);

        const bar = document.createElement("div");
        bar.className = item.total < 0 ? "bar negative-bar" : "bar";
        bar.style.height = (Math.abs(item.total) / biggest) * 75 + "%";

        const label = document.createElement("span");
        label.className = "bar-label";
        label.textContent = item.condition;

        column.append(value, bar, label);
        chart.appendChild(column);
    });
}

// Redraws everything after the data changes
function renderAll() {
    renderSummary();
    if (currentTab === "stats") {
        renderStats();
    } else {
        renderTable();
    }
}

// Shows a message under the Add a card form
function showFormMessage(text, type) {
    formMessage.textContent = text;
    formMessage.className = "form-message " + type;
}

// ===================== Actions =====================

// Runs when the Add Card form is submitted
function addCard(event) {
    event.preventDefault(); // stop the page from reloading

    const name = nameInput.value.trim();
    const price = parseFloat(buyPriceInput.value);

    // check the input before adding
    if (name === "") {
        showFormMessage("Please enter a card name.", "error");
        nameInput.focus();
        return;
    }
    if (isNaN(price) || price < 0) {
        showFormMessage("Please enter a valid buy price.", "error");
        buyPriceInput.focus();
        return;
    }

    const newCard = {
        id: createId(),
        name: name,
        set: setInput.value.trim(),
        condition: conditionSelect.value,
        buyPrice: price,
        dateBought: buyDateInput.value || todayString(),
        sold: false,
        salePrice: 0,
        fees: 0,
        platform: "",
        dateSold: ""
    };

    cards.push(newCard);
    saveCards();
    clearForm();
    showFormMessage(`Added ${newCard.name} to your inventory.`, "success");

    // jump to the inventory so you can see the new card
    if (currentTab !== "inventory") {
        switchTab("inventory");
    } else {
        renderAll();
    }
}

// Empties the Add a card form
function clearForm() {
    addForm.reset();
    buyDateInput.value = todayString();
    showFormMessage("", "");
}

// Deletes a card after asking first
function deleteCard(id) {
    const card = findCard(id);
    if (!card) {
        return;
    }
    if (!confirm(`Delete ${card.name}? This can't be undone.`)) {
        return;
    }
    cards = cards.filter(item => item.id !== id);
    if (expandedId === id) {
        expandedId = null;
    }
    saveCards();
    renderAll();
}

// Moves a sold card back into the inventory
function undoSale(id) {
    const card = findCard(id);
    if (!card) {
        return;
    }
    card.sold = false;
    card.salePrice = 0;
    card.fees = 0;
    card.platform = "";
    card.dateSold = "";
    saveCards();
    renderAll();
}

// Switches between the Inventory, Sold and Stats tabs
function switchTab(tabName) {
    currentTab = tabName;
    expandedId = null;

    tabButtons.forEach(button => {
        const isActive = button.dataset.tab === tabName;
        button.classList.toggle("active", isActive);
        button.setAttribute("aria-pressed", isActive);
    });

    listPanel.hidden = tabName === "stats";
    statsPanel.hidden = tabName !== "stats";
    renderAll();
}

// Opens or closes the extra details under a row
function toggleDetails(id) {
    expandedId = expandedId === id ? null : id;
    renderTable();
}

// ===================== "Mark Sold" popup =====================

function openSellModal(id) {
    const card = findCard(id);
    if (!card) {
        return;
    }
    sellingId = id;
    modalTitle.textContent = `Mark as sold: ${card.name}`;
    salePriceInput.value = "";
    feesInput.value = "";
    platformSelect.value = "eBay";
    saleMessage.textContent = "";
    updateProfitPreview();
    sellModal.hidden = false;
    salePriceInput.focus();
}

function closeSellModal() {
    sellModal.hidden = true;
    sellingId = null;
}

// Updates the profit preview while the user types
function updateProfitPreview() {
    const card = findCard(sellingId);
    if (!card) {
        return;
    }
    const sale = parseFloat(salePriceInput.value) || 0;
    const fees = parseFloat(feesInput.value) || 0;
    const profit = sale - card.buyPrice - fees;
    saleMessage.textContent = ""; // hide any old error once the user types
    profitPreview.textContent = formatMoney(profit);
    profitPreview.className = profit >= 0 ? "positive" : "negative";
}

// Saves the sale and moves the card to the Sold tab
function confirmSale() {
    const card = findCard(sellingId);
    if (!card) {
        return;
    }

    const sale = parseFloat(salePriceInput.value);
    const fees = feesInput.value === "" ? 0 : parseFloat(feesInput.value);

    if (isNaN(sale) || sale < 0) {
        saleMessage.textContent = "Please enter a valid sale price.";
        salePriceInput.focus();
        return;
    }
    if (isNaN(fees) || fees < 0) {
        saleMessage.textContent = "Fees can't be negative.";
        feesInput.focus();
        return;
    }

    card.sold = true;
    card.salePrice = sale;
    card.fees = fees;
    card.platform = platformSelect.value;
    card.dateSold = todayString();

    saveCards();
    closeSellModal();
    renderAll();
}

// ===================== Event listeners =====================

addForm.addEventListener("submit", addCard);
document.getElementById("clear-form").addEventListener("click", clearForm);

tabButtons.forEach(button => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
});

searchInput.addEventListener("input", renderTable);
sortSelect.addEventListener("change", renderTable);

// One click handler for the whole table: buttons do their action,
// clicking anywhere else on a row shows its details
tableBody.addEventListener("click", event => {
    const row = event.target.closest("tr.card-row");
    if (!row) {
        return;
    }
    const id = row.dataset.id;
    const button = event.target.closest("button");

    if (button) {
        const action = button.dataset.action;
        if (action === "sell") {
            openSellModal(id);
        } else if (action === "unsell") {
            undoSale(id);
        } else if (action === "delete") {
            deleteCard(id);
        }
    } else {
        toggleDetails(id);
    }
});

// Pressing Enter on a focused row also shows its details
tableBody.addEventListener("keydown", event => {
    const row = event.target.closest("tr.card-row");
    if (row && event.target === row && event.key === "Enter") {
        toggleDetails(row.dataset.id);
    }
});

// popup controls
salePriceInput.addEventListener("input", updateProfitPreview);
feesInput.addEventListener("input", updateProfitPreview);
document.getElementById("confirm-sale").addEventListener("click", confirmSale);
document.getElementById("cancel-sale").addEventListener("click", closeSellModal);
document.getElementById("modal-close").addEventListener("click", closeSellModal);

// clicking the dark background or pressing Escape closes the popup
sellModal.addEventListener("click", event => {
    if (event.target === sellModal) {
        closeSellModal();
    }
});
document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !sellModal.hidden) {
        closeSellModal();
    }
});

// footer buttons
document.getElementById("load-samples").addEventListener("click", () => {
    cards = cards.concat(getSampleCards());
    saveCards();
    renderAll();
});
document.getElementById("clear-all").addEventListener("click", () => {
    if (confirm("Delete every card? This can't be undone.")) {
        cards = [];
        expandedId = null;
        saveCards();
        renderAll();
    }
});

// ===================== Start the app =====================

cards = loadCards();
buyDateInput.value = todayString();
renderAll();
