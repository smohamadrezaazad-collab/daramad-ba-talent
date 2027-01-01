

async function loadUsers() {
  const message = document.getElementById("message");
  const tbody = document.getElementById("users");
  const count = document.getElementById("count");

  message.textContent = "در حال دریافت کاربران...";
  tbody.replaceChildren();

  try {
    const check = await fetch("/api/admin/check");

    if (check.status === 401) {
      location.href = "/";
      return;
    }

    if (!check.ok) {
      throw new Error("دسترسی مدیریت تأیید نشد.");
    }

    const response = await fetch("/api/admin/users");

    if (!response.ok) {
      throw new Error("دریافت کاربران ناموفق بود.");
    }

    const data = await response.json();
    const users = data.users || [];

    count.textContent = users.length;

    users.forEach(user => {
      const tr = document.createElement("tr");

      [
        user.id,
        user.username,
        new Date(user.created_at).toLocaleString("fa-IR")
      ].forEach(value => {
        const td = document.createElement("td");
        td.textContent = value;
        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });

    message.textContent = "فهرست کاربران با موفقیت دریافت شد.";

  } catch (error) {
    message.textContent = error.message;
    count.textContent = "خطا";
  }
}

async function logout() {
  await fetch("/api/logout", {
    method: "POST"
  });

  location.href = "/";
}

document.getElementById("logoutBtn")
  .addEventListener("click", logout);

document.getElementById("refreshBtn")
  .addEventListener("click", loadUsers);

loadUsers();

