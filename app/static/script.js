// map API category values to German labels for the interface
const categoryLabels = {
    Food: "Lebensmittel",
    Transport: "Transport",
    Home: "Wohnen",
    Entertainment: "Unterhaltung",
    Shopping: "Einkaufen",
    Health: "Gesundheit",
    Insurance: "Versicherungen",
    Education: "Bildung",
    Travel: "Reisen",
    Subscriptions: "Abonnements",
    Savings: "Sparen",
    Car: "Auto",
    Other: "Sonstiges",
};

// keep each category's color consistent across all periods
const categoryColors = {
    Food: "#A8CF9C",
    Transport: "#8CCDE0",
    Home: "#A888B5",
    Entertainment: "#E9A6BE",
    Shopping: "#F5BE91",
    Health: "#F29F9F",
    Insurance: "#9EB9C2",
    Education: "#C4B2E0",
    Travel: "#82C9C3",
    Subscriptions: "#E8D985",
    Savings: "#9DD4B8",
    Car: "#91A9D1",
    Other: "#C8B8AE",
};

// keep the current chart instance for updates
let categoryChart = null;

// track the expense currently being edited
let editingExpenseId = null;

// reset the expense form after editing or cancellation
function resetExpenseForm() {
    document.getElementById("expense-form").reset();
    editingExpenseId = null;
    document.getElementById("expense-submit").textContent = "Ausgabe speichern";
    document.getElementById("cancel-edit").hidden = true;
}

document.getElementById("cancel-edit").addEventListener("click", () => {
    resetExpenseForm();
    document.getElementById("expense-form-message").textContent = "Bearbeiten abgebrochen.";
});

// format YYYY-MM-DD as a German date
function formatDate(dateString) {
    const [year, month, day] = dateString.split("-");
    return `${day}.${month}.${year}`;
}

// display category totals for the selected period
function renderCategoryChart(stats, period, totalAmount) {
    const message = document.getElementById("chart-message");
    const canvas = document.getElementById("category-chart");
    let categories = {};

    if (period.type === "all") {
        categories = stats.by_category;
    } else if (period.type === "year") {
        categories = stats.by_year[period.value]?.by_category ?? {};
    } else if (period.type === "month") {
        categories = stats.by_month[period.value]?.by_category ?? {};
    }

    // sort categories by amount, highest first
    const entries = Object.entries(categories).sort(([, first], [, second]) => {
        const firstAmount = typeof first === "object" ? first.total_amount : first;
        const secondAmount = typeof second === "object" ? second.total_amount : second;

        return Number(secondAmount) - Number(firstAmount);
    });

    // populate the category legend
    const legend = document.getElementById("category-legend");
    legend.replaceChildren();

    for (const [category, value] of entries) {
        const amount = typeof value === "object" ? value.total_amount : value;
        const percentage = Number(totalAmount) > 0
            ? (Number(amount) / Number(totalAmount)) * 100
            : 0;

        const item = document.createElement("li");
        item.className = "category-card";

        const dot = document.createElement("span");
        dot.className = `category-dot category-${category.toLowerCase()}`;
        dot.setAttribute("aria-hidden", "true");

        const name = document.createElement("span");
        name.className = "category-name";
        name.textContent = categoryLabels[category] ?? category;

        const details = document.createElement("span");
        details.className = "category-details";
        details.textContent = `${amount} € · ${percentage.toFixed(2)} %`;

        item.append(dot, name, details);
        legend.append(item);
    }

    // remove the previous chart before rendering a new one
    if (categoryChart) {
        categoryChart.destroy();
        categoryChart = null;
    }

    if (entries.length === 0) {
        canvas.hidden = true;
        message.textContent = "Keine Ausgaben für diesen Zeitraum vorhanden.";
        return;
    }

    canvas.hidden = false;
    message.textContent = "";

    categoryChart = new Chart(canvas, {
        type: "doughnut",
        // add a plugin to display the total amount in the center of the chart
        plugins: [{
            id: "centerTotal",
            afterDraw(chart) {
                const { ctx, chartArea } = chart;
                const x = (chartArea.left + chartArea.right) / 2;
                const y = (chartArea.top + chartArea.bottom) / 2;

                ctx.save();
                ctx.textAlign = "center";

                ctx.fillStyle = "#716b7d";
                ctx.font = "14px sans-serif";
                ctx.fillText("Gesamtausgaben", x, y - 10);

                ctx.fillStyle = "#302b3a";
                ctx.font = "bold 20px sans-serif";
                ctx.fillText(`${totalAmount} €`, x, y + 18);

                ctx.restore();
            },
        }],
        // configure the chart data and appearance
        data: {
            labels: entries.map(([category]) => categoryLabels[category] ?? category),
            datasets: [{
                label: "Ausgaben in €",
                data: entries.map(([, value]) =>
                    Number(typeof value === "object" ? value.total_amount : value)
                ),
                backgroundColor: entries.map(([category]) =>
                    categoryColors[category] ?? "#C8B8AE"
                ),
                borderWidth: 2,
                borderColor: "#ffffff",
            }],
        },
        options: {
            responsive: true,
            cutout: "65%",
            plugins: {
                legend: { display: false },
            },
        },
    });
}

// load and display stats for the selected period
async function loadStats() {
    const response = await fetch("/api/expenses/stats");
    const stats = await response.json();

    document.getElementById("total-amount").textContent = stats.total_amount;
    document.getElementById("expense-count").textContent = stats.count;

    // update stats based on selected period
    const period = getSelectedPeriod();
    let selectedStats = stats;

    if (period.type === "year") {
        selectedStats = stats.by_year[period.value];
    } else if (period.type === "month") {
        selectedStats = stats.by_month[period.value];
    }

    document.getElementById("total-amount").textContent =
        selectedStats?.total_amount ?? "0.00";
    document.getElementById("expense-count").textContent =
        selectedStats?.count ?? 0;

    // render the category chart for the selected period
    renderCategoryChart(stats, period, selectedStats?.total_amount ?? "0.00");
}

// convert a decimal amount string to integer cents
function toCents(amount) {
    const [euros, cents = ""] = amount.split(".");
    return Number(euros) * 100 + Number(cents.padEnd(2, "0"));
}

// load the monthly budget and calculate the remaining amount
async function loadBudget() {
    const budgetElement = document.getElementById("monthly-budget");
    const remainingElement = document.getElementById("budget-remaining");
    const remainingLabel = document.getElementById("remaining-label");

    try {
        const [budgetResponse, statsResponse] = await Promise.all([
            fetch("/api/budget"),
            fetch("/api/expenses/stats"),
        ]);

        if (!budgetResponse.ok || !statsResponse.ok) {
            throw new Error("Budget konnte nicht geladen werden.");
        }

        const budget = await budgetResponse.json();
        const stats = await statsResponse.json();
        const period = getSelectedPeriod();

        remainingElement.classList.remove("budget-positive", "budget-negative");
        remainingLabel.textContent = "Restbetrag";

        if (budget.monthly_total === null) {
            budgetElement.textContent = "Kein Budget festgelegt";
            remainingElement.textContent = "";
            return;
        }

        budgetElement.textContent = `${budget.monthly_total} €`;

        if (period.type !== "month" || !period.value) {
            remainingElement.textContent = "Wähle einen Monat für den Restbetrag.";
            return;
        }

        const spent = stats.by_month[period.value]?.total_amount ?? "0.00";
        const remainingCents = toCents(budget.monthly_total) - toCents(spent);

        remainingLabel.textContent = "Restbetrag";
        remainingElement.textContent = `${(remainingCents / 100).toFixed(2)} €`;
        remainingElement.classList.add(
            remainingCents < 0 ? "budget-negative" : "budget-positive"
        );

    } catch (error) {
        budgetElement.textContent = "Budget nicht verfügbar";
        remainingElement.textContent = error.message;
    }
}

// budget form submission handler
document.getElementById("budget-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = document.getElementById("budget-message");
    const monthlyTotal = document.getElementById("budget-input").value;

    try {
        const response = await fetch("/api/budget", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                monthly_total: monthlyTotal,
            }),
        });

        if (!response.ok) {
            throw new Error("Budget konnte nicht gespeichert werden.");
        }

        message.textContent = "Budget gespeichert.";
        await loadBudget();
    } catch (error) {
        message.textContent = error.message;
    }
});

// remove the monthly budget
document.getElementById("delete-budget").addEventListener("click", async () => {
    if (!confirm("Monatliches Gesamtbudget wirklich löschen?")) return;

    const message = document.getElementById("budget-message");
    try {
        const response = await fetch("/api/budget", {
            method: "DELETE",
        });
        if (!response.ok) throw new Error("Budget konnte nicht gelöscht werden.");
        document.getElementById("budget-input").value = "";
        message.textContent = "Gesamtbudget gelöscht.";
        await loadBudget();
    } catch (error) {
        message.textContent = error.message;
    }
});

// load expenses and display them in the list
async function loadExpenses() {
    const list = document.getElementById("expense-list");
    const message = document.getElementById("expense-message");

    try {
        const response = await fetch("/api/expenses");
        if (!response.ok) {
            throw new Error("Ausgaben konnten nicht geladen werden.");
        }

        // filter expenses based on the selected period
        const allExpenses = await response.json();
        const period = getSelectedPeriod();

        const expenses = allExpenses.filter((expense) => {
            if (period.type === "all") {
                return true;
            }

            return expense.date.startsWith(period.value);
        });

        // show newest dates first; for the same date, show higher IDs first
        expenses.sort((first, second) => {
            const dateOrder = second.date.localeCompare(first.date);
            return dateOrder || second.id - first.id;
        });

        list.replaceChildren();

        if (expenses.length === 0) {
            message.textContent = "Keine Ausgaben für diesen Zeitraum vorhanden.";
            return;
        }

        message.textContent = "";

        for (const expense of expenses) {
            const item = document.createElement("li");
            item.className = "expense-item";

            const details = document.createElement("div");
            const title = document.createElement("strong");
            const meta = document.createElement("span");

            title.textContent = expense.title;
            meta.textContent = `${formatDate(expense.date)} · ${categoryLabels[expense.category] ?? expense.category}`;
            details.append(title, meta);

            const amount = document.createElement("strong");
            amount.textContent = `${expense.amount} €`;

            const actions = document.createElement("div");
            actions.className = "expense-actions";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "action-button action-edit";
            editButton.setAttribute("aria-label", `Ausgabe ${expense.title} bearbeiten`);
            editButton.title = "Bearbeiten";
            const editIcon = document.createElement("i");
            editIcon.className = "bi bi-pencil";
            editIcon.setAttribute("aria-hidden", "true");
            editButton.append(editIcon);
            editButton.addEventListener("click", () => {
                const form = document.getElementById("expense-form");
                editingExpenseId = expense.id;
                form.elements.title.value = expense.title;
                form.elements.amount.value = expense.amount;
                form.elements.date.value = expense.date;
                form.elements.category.value = expense.category;
                form.elements.description.value = expense.description || "";
                document.getElementById("expense-submit").textContent = "Änderungen speichern";
                document.getElementById("cancel-edit").hidden = false;
                document.getElementById("expense-form-message").textContent = "Ausgabe bearbeiten";
                form.scrollIntoView({ behavior: "smooth", block: "start" });
                form.elements.title.focus({ preventScroll: true });
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "action-button action-delete";
            deleteButton.setAttribute("aria-label", `Ausgabe ${expense.title} löschen`);
            deleteButton.title = "Löschen";
            const deleteIcon = document.createElement("i");
            deleteIcon.className = "bi bi-trash";
            deleteIcon.setAttribute("aria-hidden", "true");
            deleteButton.append(deleteIcon);
            deleteButton.addEventListener("click", async () => {
                if (!confirm(`Ausgabe „${expense.title}“ wirklich löschen?`)) return;
                try {
                    const response = await fetch(`/api/expenses/${expense.id}`, { method: "DELETE" });
                    if (!response.ok) throw new Error("Ausgabe konnte nicht gelöscht werden.");
                    if (editingExpenseId === expense.id) resetExpenseForm();
                    await Promise.all([loadExpenses(), loadStats(), loadBudget()]);
                } catch (error) {
                    message.textContent = error.message;
                }
            });

            actions.append(amount, editButton, deleteButton);
            item.append(details, actions);
            list.append(item);
        }
    } catch (error) {
        message.textContent = error.message;
    }
}

// handle expense form submission
document.getElementById("expense-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const message = document.getElementById("expense-form-message");

    const expense = {
        title: form.elements.title.value.trim(),
        amount: form.elements.amount.value,
        date: form.elements.date.value,
        category: form.elements.category.value,
        description: form.elements.description.value.trim(),
    };

    try {
        const wasEditing = editingExpenseId !== null;
        const url = wasEditing ? `/api/expenses/${editingExpenseId}` : "/api/expenses";
        const response = await fetch(url, {
            method: wasEditing ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(expense),
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Ausgabe konnte nicht gespeichert werden.");
        }

        resetExpenseForm();
        message.textContent = wasEditing ? "Änderungen gespeichert." : "Ausgabe gespeichert.";
        // reload expenses, stats, and budget after adding a new expense
        await Promise.all([loadExpenses(), loadStats(), loadBudget()]);
    } catch (error) {
        message.textContent = error.message;
    }
});

// configure the period input for the selected filter
const periodType = document.getElementById("period-type");
const periodValue = document.getElementById("period-value");

periodType.addEventListener("change", () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");

    if (periodType.value === "all") {
        periodValue.disabled = true;
        periodValue.value = "";
    } else if (periodType.value === "year") {
        periodValue.disabled = false;
        periodValue.type = "number";
        periodValue.min = "1";
        periodValue.max = "9999";
        periodValue.value = year;
    } else {
        periodValue.disabled = false;
        periodValue.type = "month";
        periodValue.value = `${year}-${month}`;
    }
    loadStats();
    loadExpenses();
    loadBudget();
});

// reload the dashboard when the period value changes
periodValue.addEventListener("change", () => {
    loadStats();
    loadExpenses();
    loadBudget();
});

// get the currently selected period
function getSelectedPeriod() {
    return {
        type: document.getElementById("period-type").value,
        value: document.getElementById("period-value").value,
    };
}

// initial load
loadStats();
loadBudget();
loadExpenses();
