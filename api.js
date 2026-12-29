(() => {
  const $ = id => document.getElementById(id);

  const client = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY
  );

  let mode = "login";

  $("loginTab").onclick = () => {
    mode = "login";
    $("loginTab").classList.add("active");
    $("signupTab").classList.remove("active");
    $("nameWrap").classList.add("hidden");
    $("submitBtn").textContent = "ورود";
  };

  $("signupTab").onclick = () => {
    mode = "signup";
    $("signupTab").classList.add("active");
    $("loginTab").classList.remove("active");
    $("nameWrap").classList.remove("hidden");
    $("submitBtn").textContent = "ساخت حساب";
  };

  $("authForm").onsubmit = async e => {
    e.preventDefault();

    const email = $("email").value.trim();
    const password = $("password").value;
    const message = $("message");

    message.textContent = "لطفاً صبر کنید...";

    try {
      if (mode === "signup") {
        const { error } = await client.auth.signUp({
          email,
          password,
          options: {
            data: {
              display_name: $("displayName").value.trim()
            }
          }
        });

        if (error) throw error;

        message.textContent =
          "ثبت‌نام انجام شد. ایمیل خود را بررسی کنید.";
      } else {
        const { error } =
          await client.auth.signInWithPassword({
            email,
            password
          });

        if (error) throw error;

        message.textContent = "با موفقیت وارد شدید!";
      }
    } catch (error) {
      message.textContent = "خطا: " + error.message;
    }
  };

  $("logoutBtn").onclick = async () => {
    await client.auth.signOut();
    $("message").textContent = "از حساب خارج شدید.";
  };
})();