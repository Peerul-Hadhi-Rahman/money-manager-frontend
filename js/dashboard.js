function logout() {
  localStorage.removeItem("jwt");
  window.location.href = "index.html";
}

let allTransactions = [];
let editingTransactionId = null;
let accounts = { CASH: 0, BANK: 0, WALLET: 0 };

function addTransaction() {
  const type = typeEl.value;
  const amount = Number(amountEl.value);
  const category = categoryEl.value;
  const division = divisionEl.value;
  const account = accountEl.value;
  const description = descriptionEl.value;

  if (!type || !amount || !category || !division || !account) {
    alert("Fill all fields");
    return;
  }

  fetch("http://localhost:1311/transactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + localStorage.getItem("jwt")
    },
    body: JSON.stringify({
      type, amount, category, division, account, description
    })
  }).then(() => {
    showNotification("Transaction saved", "success");
    loadTransactions();
  });
}


function loadTransactions() {
  fetch("http://localhost:1311/transactions", {
    headers: {
      Authorization: "Bearer " + localStorage.getItem("jwt")
    }
  })
    .then(res => res.json())
    .then(data => {
      allTransactions = data;
      applyFilters();
      calculateAccounts();
    });
}


function renderTransactions(data) {
  const tbody = document.querySelector("#transactionsTable tbody");
  tbody.innerHTML = "";

  let income = 0, expense = 0;

  data.forEach(tx => {
    if (tx.type === "INCOME") income += tx.amount;
    if (tx.type === "EXPENSE") expense += tx.amount;

    tbody.innerHTML += `
      <tr>
        <td>${(tx.transactionTime || tx.createdAt).split("T")[0]}</td>
        <td>${tx.type}</td>
        <td>${tx.amount}</td>
        <td>${tx.category}</td>
        <td>${tx.division}</td>
        <td>${tx.description || ""}</td>
        <td><button onclick="editTransaction(${tx.id})">Edit</button></td>
      </tr>`;
  });

  totalIncome.innerText = "₹" + income;
  totalExpense.innerText = "₹" + expense;
  balance.innerText = "₹" + (income - expense);
}


function editTransaction(id) {
  const tx = allTransactions.find(t => t.id === id);
  const txTime = new Date(tx.transactionTime || tx.createdAt);
  const hours = (new Date() - txTime) / 36e5;

  if (hours > 12) {
    alert("Cannot edit after 12 hours");
    return;
  }

  typeEl.value = tx.type;
  amountEl.value = tx.amount;
  categoryEl.value = tx.category;
  divisionEl.value = tx.division;
  accountEl.value = tx.account;
  descriptionEl.value = tx.description;

  editingTransactionId = id;
}


function applyFilters() {
  let data = [...allTransactions];
  const view = viewType.value;
  const now = new Date();

  if (view !== "ALL") {
    data = data.filter(tx => {
      const d = new Date(tx.transactionTime || tx.createdAt);
      if (view === "WEEK") return (now - d) / 86400000 <= 7;
      if (view === "MONTH") return d.getMonth() === now.getMonth();
      if (view === "YEAR") return d.getFullYear() === now.getFullYear();
    });
  }

  if (filterCategory.value)
    data = data.filter(tx =>
      tx.category.toLowerCase().includes(filterCategory.value.toLowerCase())
    );

  if (filterDivision.value)
    data = data.filter(tx => tx.division === filterDivision.value);

  if (fromDate.value && toDate.value)
    data = data.filter(tx => {
      const d = (tx.transactionTime || tx.createdAt).split("T")[0];
      return d >= fromDate.value && d <= toDate.value;
    });

  renderTransactions(data);
}

function clearFilters() {
  fromDate.value = toDate.value = filterCategory.value = filterDivision.value = "";
  viewType.value = "ALL";
  setView("ALL");
}


function setView(v) {
  viewType.value = v;
  document.querySelectorAll(".view-toggle button")
    .forEach(b => b.classList.remove("active"));
  document.getElementById("view-" + v).classList.add("active");
  applyFilters();
}


function calculateAccounts() {
  accounts = { CASH: 0, BANK: 0, WALLET: 0 };

  allTransactions.forEach(tx => {
    if (tx.type === "INCOME") accounts[tx.account] += tx.amount;
    if (tx.type === "EXPENSE") accounts[tx.account] -= tx.amount;
  });

  renderAccounts();
}

function renderAccounts() {
  const tbody = document.querySelector("#accountsTable tbody");
  tbody.innerHTML = "";

  Object.keys(accounts).forEach(a => {
    tbody.innerHTML += `<tr><td>${a}</td><td>₹${accounts[a]}</td></tr>`;
  });

  populateAccountDropdowns();
}

function populateAccountDropdowns() {
  fromAccount.innerHTML = toAccount.innerHTML = "";
  Object.keys(accounts).forEach(a => {
    fromAccount.innerHTML += `<option value="${a}">${a}</option>`;
    toAccount.innerHTML += `<option value="${a}">${a}</option>`;
  });
}


async function transferAmount() {
  if (!fromAccount.value || !toAccount.value || fromAccount.value === toAccount.value)
    return alert("Invalid transfer");

  const amt = Number(transferAmountEl.value);

  await fetch("http://localhost:1311/transactions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + localStorage.getItem("jwt") },
    body: JSON.stringify({
      type: "EXPENSE", amount: amt, category: "Transfer",
      division: "PERSONAL", account: fromAccount.value
    })
  });

  await fetch("http://localhost:1311/transactions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + localStorage.getItem("jwt") },
    body: JSON.stringify({
      type: "INCOME", amount: amt, category: "Transfer",
      division: "PERSONAL", account: toAccount.value
    })
  });

  showNotification("Transfer successful", "success");
  loadTransactions();
}


function showNotification(msg) {
  notification.innerText = msg;
  notification.classList.remove("hidden");
  setTimeout(() => notification.classList.add("hidden"), 3000);
}


const typeEl = type;
const amountEl = amount;
const categoryEl = category;
const divisionEl = division;
const accountEl = account;
const descriptionEl = description;
const transferAmountEl = transferAmount;


loadTransactions();
