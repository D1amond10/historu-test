(function () {
  const $ = (id) => document.getElementById(id);

  const TYPES = [
    { v: "single", l: "Один правильный вариант" },
    { v: "multiple", l: "Несколько правильных" },
    { v: "text", l: "Короткий ответ" },
  ];

  let tests = loadTests();
  let draft = null;      // редактируемый тест
  let currentId = null;  // тест, открытый в разделе результатов

  const SECTIONS = ["listSec", "editorSec", "detailSec"];
  function showSection(id) {
    SECTIONS.forEach((s) => { $(s).hidden = s !== id; });
    window.scrollTo(0, 0);
  }

  function persist() { saveTests(tests); }

  // ===== Список тестов =====
  function renderList() {
    $("testList").innerHTML = tests.length
      ? tests.map((t) => `
        <div class="item">
          <div>
            <strong>${escapeHtml(t.title)}</strong>
            <div class="muted">${t.questions.length} вопр. · результатов: ${t.results.length}</div>
          </div>
          <div class="row">
            <button class="btn secondary small" type="button" data-act="open" data-id="${t.id}">Ссылка и результаты</button>
            <button class="btn secondary small" type="button" data-act="edit" data-id="${t.id}">Изменить</button>
            <button class="btn danger small" type="button" data-act="del" data-id="${t.id}">Удалить</button>
          </div>
        </div>`).join("")
      : `<p class="muted">Тестов пока нет. Нажми «Новый тест».</p>`;
    showSection("listSec");
  }

  $("testList").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-act]");
    if (!btn) return;
    const id = btn.dataset.id;
    if (btn.dataset.act === "open") openDetail(id);
    if (btn.dataset.act === "edit") openEditor(id);
    if (btn.dataset.act === "del") {
      if (!confirm("Удалить тест и все его результаты?")) return;
      tests = tests.filter((t) => t.id !== id);
      persist();
      renderList();
    }
  });

  $("newBtn").onclick = () => openEditor(null);
  $("backBtn").onclick = renderList;
  $("cancelBtn").onclick = renderList;

  // ===== Конструктор =====
  function newOption(correct = false) {
    return { id: uid(), text: "", correct };
  }

  function newQuestion() {
    return { id: uid(), type: "single", text: "", points: 1, options: [newOption(), newOption()] };
  }

  function openEditor(id) {
    const existing = id ? tests.find((t) => t.id === id) : null;
    draft = existing
      ? structuredClone(existing)
      : { id: uid(), title: "", description: "", timeLimit: null, shuffle: false,
          questions: [newQuestion()], results: [] };

    $("editorTitle").textContent = existing ? "Редактирование теста" : "Новый тест";
    $("tTitle").value = draft.title;
    $("tDesc").value = draft.description;
    $("tTime").value = draft.timeLimit || "";
    $("tShuffle").checked = !!draft.shuffle;
    $("editorMsg").hidden = true;
    renderQuestions();
    showSection("editorSec");
  }

  function renderQuestions() {
    $("questions").innerHTML = draft.questions.map((q, qi) => `
      <div class="q-card">
        <div class="row between">
          <strong>Вопрос ${qi + 1}</strong>
          <button class="btn danger small" type="button" data-action="del-q" data-qi="${qi}">Удалить вопрос</button>
        </div>
        <div class="row">
          <label style="flex:2">Тип вопроса
            <select data-field="type" data-qi="${qi}">
              ${TYPES.map((t) => `<option value="${t.v}"${t.v === q.type ? " selected" : ""}>${t.l}</option>`).join("")}
            </select>
          </label>
          <label style="flex:0 0 110px;min-width:0">Баллы
            <input type="number" min="1" value="${q.points}" data-field="points" data-qi="${qi}">
          </label>
        </div>
        <label>Текст вопроса
          <textarea rows="2" data-field="text" data-qi="${qi}">${escapeHtml(q.text)}</textarea>
        </label>
        <div>
          ${q.options.map((o, oi) => `
            <div class="opt-row">
              <input type="checkbox" data-field="correct" data-qi="${qi}" data-oi="${oi}"
                     title="Правильный" ${o.correct ? "checked" : ""}>
              <input type="text" data-field="optText" data-qi="${qi}" data-oi="${oi}"
                     value="${escapeHtml(o.text)}"
                     placeholder="${q.type === "text" ? "Допустимый ответ" : "Вариант ответа"}">
              <button class="btn danger small" type="button" data-action="del-opt" data-qi="${qi}" data-oi="${oi}">✕</button>
            </div>`).join("")}
          <button class="btn secondary small" type="button" data-action="add-opt" data-qi="${qi}">+ вариант</button>
        </div>
        <p class="hint">${q.type === "text"
          ? "Галочкой отметь допустимые ответы: ученик получит балл, если напишет любой из них (регистр не важен)."
          : "Галочкой отметь правильные варианты."}</p>
      </div>`).join("") || `<p class="muted">Вопросов нет.</p>`;
  }

  // Текст и числа обновляем сразу, без перерисовки, чтобы не терять фокус
  $("questions").addEventListener("input", (e) => {
    const el = e.target;
    const q = draft.questions[+el.dataset.qi];
    if (!q) return;
    if (el.dataset.field === "text") q.text = el.value;
    if (el.dataset.field === "points") q.points = Math.max(1, parseInt(el.value, 10) || 1);
    if (el.dataset.field === "optText") q.options[+el.dataset.oi].text = el.value;
  });

  // Тип и галочки правильности
  $("questions").addEventListener("change", (e) => {
    const el = e.target;
    const q = draft.questions[+el.dataset.qi];
    if (!q) return;
    if (el.dataset.field === "type") {
      q.type = el.value;
      renderQuestions();
    }
    if (el.dataset.field === "correct") q.options[+el.dataset.oi].correct = el.checked;
  });

  $("questions").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const qi = +btn.dataset.qi;
    const action = btn.dataset.action;
    if (action === "del-q") draft.questions.splice(qi, 1);
    if (action === "add-opt") draft.questions[qi].options.push(newOption());
    if (action === "del-opt") draft.questions[qi].options.splice(+btn.dataset.oi, 1);
    renderQuestions();
  });

  $("addQ").onclick = () => {
    draft.questions.push(newQuestion());
    renderQuestions();
  };

  function showEditorError(msg) {
    $("editorMsg").textContent = msg;
    $("editorMsg").hidden = false;
    window.scrollTo(0, 0);
  }

  function validateTest(test) {
    if (!test.title) return "Укажи название теста.";
    if (!test.questions.length) return "Добавь хотя бы один вопрос.";
    for (let i = 0; i < test.questions.length; i++) {
      const q = test.questions[i];
      const n = i + 1;
      const correct = q.options.filter((o) => o.correct).length;
      if (!q.text) return `Вопрос ${n}: напиши текст вопроса.`;
      if (q.type === "single") {
        if (q.options.length < 2) return `Вопрос ${n}: нужно минимум два варианта.`;
        if (correct !== 1) return `Вопрос ${n}: отметь ровно один правильный вариант.`;
      }
      if (q.type === "multiple") {
        if (q.options.length < 2) return `Вопрос ${n}: нужно минимум два варианта.`;
        if (!correct) return `Вопрос ${n}: отметь хотя бы один правильный вариант.`;
      }
      if (q.type === "text" && !correct) {
        return `Вопрос ${n}: добавь допустимый ответ и отметь его галочкой.`;
      }
    }
    return null;
  }

  $("saveBtn").onclick = () => {
    const test = {
      id: draft.id,
      title: $("tTitle").value.trim(),
      description: $("tDesc").value.trim(),
      timeLimit: parseInt($("tTime").value, 10) || null,
      shuffle: $("tShuffle").checked,
      questions: draft.questions.map((q) => ({
        ...q,
        text: q.text.trim(),
        options: q.options
          .map((o) => ({ ...o, text: o.text.trim() }))
          .filter((o) => o.text),
      })),
      results: draft.results,
    };

    const err = validateTest(test);
    if (err) return showEditorError(err);

    const i = tests.findIndex((t) => t.id === test.id);
    if (i === -1) tests.push(test);
    else tests[i] = test;
    persist();
    openDetail(test.id);
  };

  // ===== Ссылка и результаты =====
  function openDetail(id) {
    const t = tests.find((x) => x.id === id);
    if (!t) return renderList();
    currentId = id;

    const base = location.href.split("#")[0].replace(/[^/]*$/, "");
    $("detailTitle").textContent = t.title;
    $("shareLink").value = `${base}student.html#t=${encodeData(publicTest(t))}`;
    $("codes").value = "";
    $("resMsg").textContent = "";
    renderResults(t);
    showSection("detailSec");
  }

  $("copyLink").onclick = async () => {
    const ok = await copyText($("shareLink").value);
    $("resMsg").textContent = ok ? "Ссылка скопирована." : "Не получилось скопировать. Выдели ссылку вручную.";
  };

  function currentTest() {
    return tests.find((x) => x.id === currentId);
  }

  function sortedResults(t) {
    return t.results
      .map((r) => ({ r, g: gradeAttempt(t, r) }))
      .sort((a, b) => a.r.cls.localeCompare(b.r.cls, "ru") || a.r.name.localeCompare(b.r.name, "ru"));
  }

  function wrongNumbers(g) {
    const wrong = g.details.map((d, i) => (d.ok ? null : i + 1)).filter(Boolean);
    return wrong.length ? wrong.map((n) => `№${n}`).join(", ") : "нет";
  }

  function renderResults(t) {
    const rows = sortedResults(t);
    $("resTable").innerHTML = rows.length
      ? `<tr><th>Ученик</th><th>Класс</th><th>Баллы</th><th>%</th><th>Оценка</th><th>Ошибки</th><th>Отправлено</th></tr>` +
        rows.map(({ r, g }) => `
          <tr>
            <td>${escapeHtml(r.name)}${r.timedOut ? ' <span class="muted">(время вышло)</span>' : ""}</td>
            <td>${escapeHtml(r.cls)}</td>
            <td>${g.score} / ${g.max}</td>
            <td>${g.percent}</td>
            <td><strong>${g.grade}</strong></td>
            <td>${wrongNumbers(g)}</td>
            <td>${formatDate(r.finishedAt)}</td>
          </tr>`).join("")
      : `<tr><td class="muted">Результатов пока нет.</td></tr>`;
  }

  $("addResults").onclick = () => {
    const t = currentTest();
    if (!t) return;
    const parts = $("codes").value.split(/\s+/).filter(Boolean);
    let added = 0;
    let bad = 0;

    parts.forEach((code) => {
      try {
        const r = decodeData(code);
        if (r.v !== 1 || r.testId !== t.id || !r.answers) throw new Error("не тот тест");
        const duplicate = t.results.some((x) => x.startedAt === r.startedAt && x.name === r.name);
        if (!duplicate) {
          t.results.push(r);
          added++;
        }
      } catch {
        bad++;
      }
    });

    persist();
    $("codes").value = "";
    $("resMsg").textContent = `Добавлено: ${added}` + (bad ? `. Не удалось прочитать: ${bad} (проверь, что код от этого теста).` : ".");
    renderResults(t);
  };

  $("clearResults").onclick = () => {
    const t = currentTest();
    if (!t || !confirm("Удалить все результаты этого теста?")) return;
    t.results = [];
    persist();
    renderResults(t);
  };

  $("exportCsv").onclick = () => {
    const t = currentTest();
    if (!t) return;
    const header = ["Ученик", "Класс", "Баллы", "Максимум", "Процент", "Оценка", "Отправлено", "Время вышло"];
    const rows = sortedResults(t).map(({ r, g }) => [
      r.name, r.cls, g.score, g.max, g.percent, g.grade, formatDate(r.finishedAt), r.timedOut ? "да" : "нет",
    ]);
    // Точка с запятой и BOM: Excel на русской локали открывает такой файл без искажений
    const csv = [header, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";"))
      .join("\r\n");
    downloadFile(`results_${t.title.replace(/[^\wа-яА-ЯёЁ]+/g, "_")}.csv`,
      "\uFEFF" + csv, "text/csv;charset=utf-8");
  };

  renderList();
})();
