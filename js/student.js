(function () {
  const $ = (id) => document.getElementById(id);

  let test = null;       // тест без правильных ответов
  let order = null;      // порядок вопросов и вариантов для этой попытки
  let attempt = null;    // { name, cls, startedAt }
  let timerId = null;
  let deadline = null;
  let submitted = false;

  function show(id) {
    ["enter", "intro", "test", "done"].forEach((s) => { $(s).hidden = s !== id; });
  }

  function setError(el, msg) {
    el.textContent = msg;
    el.hidden = !msg;
  }

  // ===== Загрузка теста из ссылки =====
  function loadFromHash() {
    const m = location.hash.match(/^#t=(.+)$/);
    if (!m) return show("enter");

    try {
      const t = decodeData(m[1]);
      if (!t || !Array.isArray(t.questions) || !t.questions.length) throw new Error("пусто");
      test = t;
      const points = t.questions.reduce((s, q) => s + q.points, 0);
      $("introTitle").textContent = t.title;
      $("introDesc").textContent = t.description || "";
      $("introMeta").textContent = `Вопросов: ${t.questions.length} · Баллов: ${points}` +
        (t.timeLimit ? ` · Время: ${t.timeLimit} мин` : "");
      setError($("introError"), "");
      show("intro");
    } catch {
      setError($("linkError"), "Ссылка повреждена или неполная. Попроси учителя прислать её заново.");
      show("enter");
    }
  }

  $("openBtn").onclick = () => {
    const raw = $("linkInput").value.trim();
    const i = raw.indexOf("#t=");
    if (i === -1) {
      return setError($("linkError"), "Это не похоже на ссылку теста. В ней должно быть «#t=».");
    }
    location.hash = raw.slice(i);
    loadFromHash();
  };

  window.addEventListener("hashchange", loadFromHash);

  // ===== Прохождение =====
  function renderQuestions() {
    $("questions").innerHTML = order.questions.map((q, i) => {
      let inputs;
      if (q.type === "text") {
        inputs = `<input type="text" name="${q.id}" maxlength="500" autocomplete="off" placeholder="Твой ответ">`;
      } else {
        const kind = q.type === "single" ? "radio" : "checkbox";
        inputs = q.options.map((o) => `
          <label class="opt">
            <input type="${kind}" name="${q.id}" value="${o.id}"> ${escapeHtml(o.text)}
          </label>`).join("");
      }
      return `
        <div class="card">
          <p><strong>${i + 1}. ${escapeHtml(q.text)}</strong>
            <span class="muted">(${q.points} б.)</span></p>
          ${inputs}
        </div>`;
    }).join("");
  }

  function collectAnswers() {
    const answers = {};
    order.questions.forEach((q) => {
      if (q.type === "text") {
        const el = document.querySelector(`input[name="${q.id}"]`);
        answers[q.id] = { text: el ? el.value.trim().slice(0, 500) : "" };
      } else {
        const checked = [...document.querySelectorAll(`input[name="${q.id}"]:checked`)].map((i) => i.value);
        answers[q.id] = { selected: checked };
      }
    });
    return answers;
  }

  function isEmpty(a) {
    return a.text !== undefined ? !a.text : !(a.selected && a.selected.length);
  }

  function startTimer(minutes) {
    clearInterval(timerId);
    if (!minutes) {
      $("timer").textContent = "Без ограничения по времени";
      return;
    }
    deadline = Date.now() + minutes * 60000;
    tick();
    timerId = setInterval(tick, 1000);
  }

  function tick() {
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    const m = Math.floor(left / 60);
    const s = String(left % 60).padStart(2, "0");
    $("timer").textContent = `Осталось: ${m}:${s}`;
    if (left === 0) submit(true);
  }

  function submit(timedOut) {
    if (submitted) return;
    submitted = true;
    clearInterval(timerId);

    const result = {
      v: 1,
      testId: test.id,
      name: attempt.name,
      cls: attempt.cls,
      startedAt: attempt.startedAt,
      finishedAt: Date.now(),
      timedOut: !!timedOut,
      answers: collectAnswers(),
    };
    $("resultCode").value = encodeData(result);
    $("copyMsg").textContent = "";
    show("done");
    window.scrollTo(0, 0);
  }

  $("startBtn").onclick = () => {
    const name = $("sName").value.trim().replace(/\s+/g, " ");
    const cls = $("sClass").value.trim();
    if (name.length < 2) return setError($("introError"), "Введи имя и фамилию.");
    if (!cls) return setError($("introError"), "Укажи класс.");
    setError($("introError"), "");

    attempt = { name, cls, startedAt: Date.now() };
    submitted = false;
    order = test.shuffle
      ? { questions: shuffle(test.questions).map((q) => ({ ...q, options: shuffle(q.options) })) }
      : { questions: test.questions };

    renderQuestions();
    show("test");
    startTimer(test.timeLimit);
    window.scrollTo(0, 0);
  };

  $("quizForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const answers = collectAnswers();
    const skipped = order.questions.filter((q) => isEmpty(answers[q.id])).length;
    if (skipped && !confirm(`Без ответа вопросов: ${skipped}. Всё равно отправить?`)) return;
    submit(false);
  });

  $("copyBtn").onclick = async () => {
    const ok = await copyText($("resultCode").value);
    $("copyMsg").textContent = ok
      ? "Код скопирован. Отправь его учителю."
      : "Не получилось скопировать. Выдели код вручную.";
  };

  loadFromHash();
})();
