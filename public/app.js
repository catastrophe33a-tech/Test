const form = document.querySelector("#recordForm");
const recordsList = document.querySelector("#recordsList");
const searchInput = document.querySelector("#searchInput");
const emptyState = document.querySelector("#emptyState");
const formMessage = document.querySelector("#formMessage");

async function fetchRecords(query = "") {
  const response = await fetch(
    `/api/records?q=${encodeURIComponent(query)}`
  );
  if (!response.ok) throw new Error("Could not load records");
  return response.json();
}

function renderRecords(records) {
  recordsList.innerHTML = "";
  emptyState.hidden = records.length > 0;

  for (const record of records) {
    const article = document.createElement("article");
    article.className = "record";

    const details = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = record.title;

    const meta = document.createElement("p");
    meta.textContent =
      `${record.category} · ${record.reference || "No reference"}`;

    const description = document.createElement("p");
    description.textContent = record.description || "No description";

    details.append(title, meta, description);

    if (record.fileName) {
      const link = document.createElement("a");
      link.href = `/files/${encodeURIComponent(record.fileName)}`;
      link.textContent = record.originalFileName || "Open attachment";
      link.target = "_blank";
      details.append(link);
    }

    const remove = document.createElement("button");
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteRecord(record.id));

    article.append(details, remove);
    recordsList.append(article);
  }

  updateStats(records);
}

function updateStats(records) {
  document.querySelector("#totalCount").textContent = records.length;

  document.querySelector("#categoryCount").textContent =
    new Set(records.map(item => item.category)).size;

  document.querySelector("#latestDate").textContent =
    records[0]
      ? new Date(records[0].createdAt).toLocaleDateString()
      : "—";
}

async function refreshRecords() {
  try {
    renderRecords(await fetchRecords(searchInput.value));
  } catch (error) {
    formMessage.textContent = error.message;
  }
}

async function deleteRecord(id) {
  if (!confirm("Delete this archive record?")) return;

  const response = await fetch(
    `/api/records/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );

  if (!response.ok) {
    formMessage.textContent = "Could not delete record.";
    return;
  }

  await refreshRecords();
}

form.addEventListener("submit", async event => {
  event.preventDefault();

  formMessage.textContent = "Saving...";

  const response = await fetch("/api/records", {
    method: "POST",
    body: new FormData(form)
  });

  const result = await response.json();

  if (!response.ok) {
    formMessage.textContent = result.error || "Save failed";
    return;
  }

  form.reset();
  formMessage.textContent = "Document saved.";
  await refreshRecords();
});

searchInput.addEventListener("input", refreshRecords);

refreshRecords();
