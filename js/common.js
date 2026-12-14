// Общие функции: хранение, кодирование ссылок и результатов, проверка ответов.

const STORE_KEY = "school_tests_v1";

function uid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function loadTests() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE_KEY)) || [];
    return list.map((t) => ({ results: [], ...t }));
  } catch {
    return [];
  }
}

function saveTests(tests) {
  localStorage.setItem(STORE_KEY, JSON.stringify(tests));
}

// Объект -> строка, безопасная для ссылки (base64url с поддержкой кириллицы)
function encodeData(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeData(str) {
  let s = str.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bytes = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

// Версия теста для ученика: без правильных ответов и без допустимых ответов на короткие вопросы
function publicTest(t) {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    timeLimit: t.timeLimit,
    shuffle: t.shuffle,
    questions: t.questions.map((q) => ({
      id: q.id,
      type: q.type,
      text: q.text,
      points: q.points,
      options: q.type === "text" ? [] : q.options.map((o) => ({ id: o.id, text: o.text })),
    })),
  };
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function norm(s) {
  return String(s).trim().toLowerCase().split(/\s+/).join(" ");
}

function sameSet(a, b) {
  return a.length === b.length && a.every((x) => b.includes(x));
}

function gradeFor(percent) {
  if (percent >= 90) return 5;
  if (percent >= 70) return 4;
  if (percent >= 50) return 3;
  return 2;
}

// Проверка ответов учителем: возвращает баллы, процент, оценку и разбор по вопросам
function gradeAttempt(test, result) {
  let score = 0;
  let max = 0;
  const details = test.questions.map((q) => {
    max += q.points;
    const a = (result.answers && result.answers[q.id]) || {};
    const correctIds = q.options.filter((o) => o.correct).map((o) => o.id);
    let ok = false;

    if (q.type === "text") {
      const accepted = q.options.filter((o) => o.correct).map((o) => norm(o.text));
      ok = !!a.text && accepted.includes(norm(a.text));
    } else {
      const selected = a.selected || [];
      ok = correctIds.length > 0 && sameSet(selected, correctIds)
        && (q.type === "multiple" || correctIds.length === 1);
    }

    const earned = ok ? q.points : 0;
    score += earned;
    return { ok, earned };
  });

  const percent = max ? Math.round((score / max) * 100) : 0;
  return { score, max, percent, grade: gradeFor(percent), details };
}

function formatDate(ms) {
  return new Date(ms).toLocaleString("ru-RU", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
