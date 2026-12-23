/**
 * «Между» → Google Календарь. Выгрузка в одну сторону, каждые 10 минут.
 * Один раз: Настройки проекта → Свойства скрипта → ROBOT_PASSWORD = пароль робота.
 * Потом выбрать функцию setup и нажать «Выполнить».
 * Мгновенная выгрузка: Начать развертывание → Веб-приложение (выполнять как я, доступ: все).
 * Приложение дёргает этот адрес после каждого сохранения, раз в 10 минут — запасная проверка.
 */
const PROJECT_ID = "mezhdu-app";
const API_KEY = "AIzaSyBqk0Xy3UCRhpcAei0627AtTi5dodsKxA8";
const ROBOT_EMAIL = "kristkniazeva+robot@gmail.com";
const CALS = { mezhdu: "Между", coffee: "Кофейный бизнес", terra: "Терра", family: "Семья" };
const WHO = { k: "Кристина", y: "Ярослав", both: "оба" };
const DAYS_BACK = 30, DAYS_AHEAD = 90;

function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("syncNow").timeBased().everyMinutes(10).create();
  sync();
}

// приложение вызывает это сразу после сохранения дела
function doPost() { syncNow(); return ContentService.createTextOutput("ok"); }
function doGet() { syncNow(); return ContentService.createTextOutput("ok"); }
function syncNow() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) return;
  try { sync(); } finally { lock.releaseLock(); }
}

function sync() {
  const token = signIn_();
  const tasks = list_("tasks", token), items = list_("items", token);
  const from = new Date(Date.now() - DAYS_BACK * 864e5), to = new Date(Date.now() + DAYS_AHEAD * 864e5);
  const fromIso = iso_(from), toIso = iso_(to);

  // что должно быть в календарях: ключ → событие
  const want = {};
  tasks.forEach(t => {
    if (t.done || !t.date || !t.title || t.date < fromIso || t.date > toIso) return;
    const who = WHO[t.who] ? " · " + WHO[t.who] : "";
    want["t:" + t._id] = { cal: CALS[t.project] ? t.project : "mezhdu", title: (t.urgent ? "❗ " : "") + t.title + who,
      date: t.date, time: t.time || "", tz: t.tz || "Asia/Ho_Chi_Minh", desc: t.note || "" };
  });
  items.forEach(x => {
    if (x.reserve || !x.title) return;
    const d = itemIso_(x.date); if (!d || d < fromIso || d > toIso) return;
    want["i:" + x._id] = { cal: "mezhdu", title: (x.kind === "post" ? "Пост: " : "Рилс: ") + x.title, date: d, time: "", desc: x.caption || "" };
  });
  Object.keys(want).forEach(k => want[k].hash = hash_(want[k]));

  const log = { created: 0, updated: 0, deleted: 0 };
  Object.keys(CALS).forEach(pid => {
    const cal = CalendarApp.getCalendarsByName(CALS[pid])[0];
    if (!cal) throw new Error("Нет календаря «" + CALS[pid] + "»");
    const have = {};
    cal.getEvents(new Date(from.getTime() - 864e5), new Date(to.getTime() + 2 * 864e5)).forEach(ev => {
      const key = ev.getTag("mz"); if (!key) return;          // события, созданные руками, не трогаем
      const w = want[key];
      if (!w || w.cal !== pid || have[key] || ev.getTag("mzh") !== w.hash) { ev.deleteEvent(); if (w && w.cal === pid && !have[key]) log.updated++; else log.deleted++; Utilities.sleep(100); return; }
      have[key] = true;
    });
    Object.keys(want).forEach(key => {
      const w = want[key]; if (w.cal !== pid || have[key]) return;
      let ev;
      if (w.time) {
        const start = Utilities.parseDate(w.date + " " + w.time, w.tz, "yyyy-MM-dd HH:mm");
        ev = cal.createEvent(w.title, start, new Date(start.getTime() + 3600e3), { description: w.desc });
      } else {
        ev = cal.createAllDayEvent(w.title, Utilities.parseDate(w.date, cal.getTimeZone(), "yyyy-MM-dd"), { description: w.desc });
      }
      ev.setTag("mz", key); ev.setTag("mzh", w.hash);
      log.created++; Utilities.sleep(150);
    });
  });
  console.log(JSON.stringify(log));
}

function signIn_() {
  const pass = PropertiesService.getScriptProperties().getProperty("ROBOT_PASSWORD");
  if (!pass) throw new Error("Добавьте ROBOT_PASSWORD в свойства скрипта");
  const r = UrlFetchApp.fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + API_KEY, {
    method: "post", contentType: "application/json", muteHttpExceptions: true,
    headers: { Referer: "https://kristkniazeva.github.io/" },
    payload: JSON.stringify({ email: ROBOT_EMAIL, password: pass, returnSecureToken: true })
  });
  const j = JSON.parse(r.getContentText());
  if (!j.idToken) throw new Error("Робот не вошёл: " + (j.error && j.error.message));
  return j.idToken;
}

function list_(col, token) {
  const out = []; let page = "";
  do {
    const url = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/" + col + "?pageSize=300" + (page ? "&pageToken=" + page : "");
    const r = UrlFetchApp.fetch(url, { headers: { Authorization: "Bearer " + token }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error("База: " + r.getResponseCode() + " " + r.getContentText().slice(0, 200));
    const j = JSON.parse(r.getContentText());
    (j.documents || []).forEach(d => {
      const o = { _id: d.name.split("/").pop() };
      Object.keys(d.fields || {}).forEach(k => { const v = d.fields[k]; o[k] = "stringValue" in v ? v.stringValue : "booleanValue" in v ? v.booleanValue : "integerValue" in v ? +v.integerValue : null; });
      out.push(o);
    });
    page = j.nextPageToken || "";
  } while (page);
  return out;
}

function itemIso_(s) {
  const m = String(s || "").match(/(\d{1,2})\.(\d{1,2})/); if (!m) return "";
  const day = +m[1], mon = +m[2], now = new Date(); let best = null;
  [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].forEach(y => {
    const diff = Math.abs(new Date(y, mon - 1, day) - now); if (!best || diff < best.diff) best = { y: y, diff: diff };
  });
  return best.y + "-" + ("0" + mon).slice(-2) + "-" + ("0" + day).slice(-2);
}
function iso_(d) { return Utilities.formatDate(d, "Asia/Ho_Chi_Minh", "yyyy-MM-dd"); }
function hash_(w) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, [w.cal, w.title, w.date, w.time, w.tz || "", w.desc].join("|"), Utilities.Charset.UTF_8));
}
