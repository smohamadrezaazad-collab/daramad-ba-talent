(() => {
  const $ = id => document.getElementById(id);
  const loginTab = $("loginTab");
  const signupTab = $("signupTab");
  const nameWrap = $("nameWrap");
  const submitBtn = $("submitBtn");
  const message = $("message");
  const logoutBtn = $("logoutBtn");
  let mode = "login";

  function say(text, kind = "") {
    message.textContent = text;
    message.className = "message " + kind;
  }

  function setMode(next) {
    mode = next;
    const signup = mode === "signup";
    loginTab.classList.toggle("active", !signup);
    signupTab.classList.toggle("active", signup);
    nameWrap.classList.toggle("hidden", !signup);
    submitBtn.textContent = signup ? "ساخت حساب" : "ورود";
    $("password").autocomplete = signup ? "new-password" : "current-password";
    say("");
  }

  loginTab.onclick = () => setMode("login");
  signupTab.onclick = () => setMode("signup");

  $("authForm").onsubmit = async e => {
    e.preventDefault();
    submitBtn.disabled = true;
    say("در حال اتصال به سرور...");

    const username = $("username").value.trim();
    const password = $("password").value;

    try {
      const response = await fetch("/api/" + (mode === "signup" ? "register" : "login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "خطا در ورود");

      say(
        mode === "signup"
          ? "حساب ساخته شد و وارد شدید."
          : "با موفقیت وارد شدید.",
        "success"
      );
      logoutBtn.classList.remove("hidden");
    } catch (err) {
      say(err.message || "اتصال به سرور برقرار نشد.", "error");
    } finally {
      submitBtn.disabled = false;
    }
  };

  logoutBtn.onclick = async () => {
    try {
      const response = await fetch("/api/logout", {
        method: "POST",
        credentials: "same-origin"
      });
      if (!response.ok) throw new Error();
      logoutBtn.classList.add("hidden");
      say("از حساب خارج شدید.");
    } catch {
      say("خروج انجام نشد.", "error");
    }
  };

  fetch("/api/me", { credentials: "same-origin" })
    .then(async response => {
      if (!response.ok) return;
      const data = await response.json();
      say("وارد شده‌اید: " + data.user.username, "success");
      logoutBtn.classList.remove("hidden");
    })
    .catch(() => {});
})();
