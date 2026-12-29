(() => {
  const $ = (id) => document.getElementById(id);
  const loginTab = $("loginTab");
  const signupTab = $("signupTab");
  const nameWrap = $("nameWrap");
  const submitBtn = $("submitBtn");
  const message = $("message");
  const logoutBtn = $("logoutBtn");
  let mode = "login";
  let supabase = null;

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

  loginTab.addEventListener("click", () => setMode("login"));
  signupTab.addEventListener("click", () => setMode("signup"));

  if (!window.supabase || !window.SUPABASE_URL || !window.SUPABASE_ANON_KEY ||
      window.SUPABASE_URL.includes("YOUR-PROJECT") ||
      window.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE")) {
    say("اتصال هنوز تنظیم نشده است. ابتدا فایل config.example.js را طبق راهنمای README به config.js تبدیل و مقادیر پروژه را وارد کنید.", "warning");
    $("authForm").addEventListener("submit", (e) => {
      e.preventDefault();
      say("برای فعال شدن ورود و ثبت‌نام، تنظیمات Supabase لازم است.", "warning");
    });
    return;
  }

  supabase = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY,
    { auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true } }
  );

  $("authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    say("در حال انجام...");
    const email = $("email").value.trim();
    const password = $("password").value;
    try {
      if (mode === "signup") {
        const displayName = $("displayName").value.trim();
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName } }
        });
        if (error) throw error;
        if (data.session) {
          say("حساب ساخته شد و وارد شدید.", "success");
        } else {
          say("حساب ساخته شد. ایمیل خود را برای تأیید باز کنید؛ سپس وارد شوید.", "success");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        say("با موفقیت وارد شدید.", "success");
      }
      await refreshSession();
    } catch (err) {
      say(humanError(err), "error");
    } finally {
      submitBtn.disabled = false;
    }
  });

  logoutBtn.addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) say(humanError(error), "error");
    else {
      say("از حساب خارج شدید.");
      logoutBtn.classList.add("hidden");
    }
  });

  async function refreshSession() {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      const user = data.session.user;
      say(`وارد شده‌اید: ${user.email}`, "success");
      logoutBtn.classList.remove("hidden");
    } else {
      logoutBtn.classList.add("hidden");
    }
  }

  function humanError(err) {
    const msg = (err && err.message) || "خطای ناشناخته";
    if (msg.toLowerCase().includes("invalid login")) return "ایمیل یا رمز عبور درست نیست.";
    if (msg.toLowerCase().includes("already registered")) return "این ایمیل قبلاً ثبت‌نام کرده است.";
    if (msg.toLowerCase().includes("password")) return "رمز عبور باید حداقل ۸ نویسه داشته باشد.";
    return msg;
  }

  supabase.auth.onAuthStateChange(() => refreshSession());
  refreshSession();
})();
