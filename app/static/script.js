async function loadStats() {
    const response = await fetch("/api/expenses/stats");
    const stats = await response.json();

    document.getElementById("total-amount").textContent = stats.total_amount;
    document.getElementById("expense-count").textContent = stats.count;
}

loadStats();