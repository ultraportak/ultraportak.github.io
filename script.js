const USER = "ultraportak";
const REPO = "ultraportak.github.io";
const EMAIL = "ultraportak@gmail.com";
const P_KEY = "up_pass_v2";
const T_KEY = "up_tok_v2";

let apps = [];
let cat = "All";
let q = "";
let unlocked = false;

const $ = (id) => document.getElementById(id);

$("secretAdminDot").onclick = () => {
  if (unlocked) return $("adminPanelModal").classList.add("open");
  $("authMsg").textContent = "";
  const hasSetup = localStorage.getItem(P_KEY) && localStorage.getItem(T_KEY);
  $("authModalTitle").textContent = hasSetup ? "Admin Login" : "Create Admin Password";
  $("setupForm").style.display = hasSetup ? "none" : "block";
  $("loginForm").style.display = hasSetup ? "block" : "none";
  $("authModal").classList.add("open");
};

$("closeAuthModal").onclick = () => $("authModal").classList.remove("open");
$("closeAdminPanel").onclick = () => $("adminPanelModal").classList.remove("open");

// Real verification against GitHub API: rejects fake tokens/passwords
$("setupForm").onsubmit = async (e) => {
  e.preventDefault();
  const pass = $("newPassword").value.trim();
  const tok = $("githubTokenInput").value.trim();
  if (!pass || !tok) return;

  $("verifySetupBtn").disabled = true;
  $("authMsg").textContent = "Verifying with GitHub...";

  try {
    const res = await fetch("https://github.com", {
      headers: { Authorization: "token " + tok }
    });
    if (!res.ok) throw new Error("Invalid Token! Only real ultraportak token works.");
    const data = await res.json();
    if (data.login.toLowerCase() !== USER) {
      throw new Error("Access Denied! Token does not belong to ultraportak.");
    }

    localStorage.setItem(P_KEY, pass);
    localStorage.setItem(T_KEY, tok);
    unlocked = true;
    $("authMsg").textContent = "";
    $("authModal").classList.remove("open");
    $("adminPanelModal").classList.add("open");
    render();
  } catch (err) {
    $("authMsg").textContent = err.message;
  } finally {
    $("verifySetupBtn").disabled = false;
  }
};

// Opens Gmail app directly with password & token to send to ultraportak@gmail.com
$("emailBackupBtn").onclick = () => {
  const p = $("newPassword").value.trim() || localStorage.getItem(P_KEY) || "Not set";
  const t = $("githubTokenInput").value.trim() || localStorage.getItem(T_KEY) || "Not set";
  const body = encodeURIComponent("Ultraportak Admin Credentials:\n\nPassword: " + p + "\nGitHub Token: " + t);
  window.location.href = "mailto:" + EMAIL + "?subject=Ultraportak%20Admin%20Password&body=" + body;
};

$("loginForm").onsubmit = (e) => {
  e.preventDefault();
  const savedPass = localStorage.getItem(P_KEY);
  const savedTok = localStorage.getItem(T_KEY);
  if (savedPass && savedTok && $("loginPassword").value === savedPass) {
    unlocked = true;
    $("loginPassword").value = "";
    $("authModal").classList.remove("open");
    $("adminPanelModal").classList.add("open");
    render();
  } else {
    $("authMsg").textContent = "Wrong password! Click Forgot Password below.";
  }
};

$("forgotPassBtn").onclick = () => {
  $("authModalTitle").textContent = "Reset Admin Password";
  $("setupForm").style.display = "block";
  $("loginForm").style.display = "none";
  $("authMsg").textContent = "Enter your GitHub Token (from ultraportak@gmail.com) to set a new password.";
};

$("logoutAdminBtn").onclick = () => {
  unlocked = false;
  $("adminPanelModal").classList.remove("open");
  render();
};

$("appFileInput").onchange = (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const mb = (f.size / 1048576).toFixed(1) + " MB";
  $("appSize").value = mb;
  $("fileLabel").textContent = f.name + " (" + mb + ")";
  const ext = f.name.split(".").pop().toUpperCase();
  $("appFormat").value = ["APK", "AAB", "XAPK", "ZIP"].includes(ext) ? ext : "OTHER";
};

const toB64 = (f) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result.split(",")[1]);
  r.onerror = rej;
  r.readAsDataURL(f);
});

$("publishForm").onsubmit = async (e) => {
  e.preventDefault();
  const tok = localStorage.getItem(T_KEY);
  const f = $("appFileInput").files[0];
  if (!unlocked || !tok || !f) return;

  $("uploadSubmitBtn").disabled = true;
  $("uploadProgressMsg").textContent = "Uploading to Ultraportak server...";

  try {
    const path = "releases/" + Date.now() + "_" + f.name.replace(/\s+/g, "_");
    const api = "https://github.com" + USER + "/" + REPO + "/contents/" + path;
    const res = await fetch(api, {
      method: "PUT",
      headers: { Authorization: "token " + tok, "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Add " + f.name, content: await toB64(f) })
    });
    if (!res.ok) throw new Error("Upload failed! Check file size (max 25MB).");

    apps.unshift({
      id: Date.now(),
      name: $("appName").value.trim(),
      category: $("appCategory").value,
      format: $("appFormat").value,
      version: $("appVersion").value.trim(),
      size: $("appSize").value.trim(),
      description: $("appDesc").value.trim(),
      downloadUrl: "https://githubusercontent.com" + USER + "/" + REPO + "/main/" + path
    });

    await saveCatalog(tok);
    $("uploadProgressMsg").textContent = "Published! Live in 30 seconds.";
    $("publishForm").reset();
    $("fileLabel").textContent = "Tap to allow storage & select APK/AAB file";
    render();
    setTimeout(() => { $("uploadProgressMsg").textContent = ""; $("adminPanelModal").classList.remove("open"); }, 1200);
  } catch (err) {
    $("uploadProgressMsg").textContent = err.message;
  } finally {
    $("uploadSubmitBtn").disabled = false;
  }
};

async function saveCatalog(tok) {
  const url = "https://github.com" + USER + "/" + REPO + "/contents/apps.json";
  let sha;
  const chk = await fetch(url, { headers: { Authorization: "token " + tok } });
  if (chk.ok) sha = (await chk.json()).sha;
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(apps, null, 2))));
  await fetch(url, {
    method: "PUT",
    headers: { Authorization: "token " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Update apps", content: b64, sha })
  });
}

window.delApp = async (id) => {
  const tok = localStorage.getItem(T_KEY);
  if (!unlocked || !tok) return;
  apps = apps.filter((a) => a.id !== id);
  await saveCatalog(tok);
  render();
};

function render() {
  const list = apps.filter((a) =>
    (cat === "All" || a.category === cat) &&
    (a.name + a.format + a.description).toLowerCase().includes(q.toLowerCase())
  );
  $("appsGrid").innerHTML = list.length ? "" : '<div class="empty-state"><h3>No Apps or Games Published Yet</h3><p style="margin-top:6px; font-size:13.5px;">Official releases by Ultraportak will appear here soon.</p></div>';
  list.forEach((a) => {
    const del = unlocked ? `<button class="admin-del-btn" onclick="delApp(${a.id})">✕</button>` : "";
    $("appsGrid").innerHTML += `<div class="app-card"><div><div class="app-top"><div class="app-icon">${a.name[0].toUpperCase()}</div><div><div class="app-title">${a.name}</div><div class="meta-tags"><span class="tag format">${a.format}</span><span class="tag">${a.category}</span><span class="tag">${a.version}</span><span class="tag">${a.size}</span></div></div></div><p class="app-desc">${a.description}</p></div><div class="card-btns"><a href="${a.downloadUrl}" target="_blank" class="download-btn">Download ${a.format} (${a.size})</a>${del}</div></div>`;
  });
}

document.querySelectorAll(".chip").forEach((c) => {
  c.onclick = () => {
    document.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
    c.classList.add("active");
    cat = c.dataset.filter;
    render();
  };
});

$("searchInput").oninput = (e) => { q = e.target.value; render(); };

fetch("apps.json?t=" + Date.now()).then((r) => (r.ok ? r.json() : [])).then((d) => { apps = d; render(); }).catch(() => render());
