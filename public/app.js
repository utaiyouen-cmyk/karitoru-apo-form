(function () {
  var form = document.getElementById("apo-form");
  var submitBtn = document.getElementById("submit");
  var done = document.getElementById("done");
  var confirmView = document.getElementById("confirm");
  var sendBtn = document.getElementById("send");
  var confirmError = document.getElementById("confirm-error");
  var pending = null; // 確認画面で待っている送信データ
  var progress = document.getElementById("progress");
  var meterFill = document.getElementById("meter-fill");
  var settings = window.APO_FIELDS || {};
  var DRAFT_KEY = "apoFormDraft";
  var KEEP_AFTER_SEND = ["client", "appointer", "reporter"]; // 続けて報告するときに残す項目

  var fields = Array.prototype.filter.call(form.elements, function (el) { return el.name; });
  var touched = {};

  function labelText(el) {
    var label = form.querySelector('label[for="' + el.id + '"]');
    return label ? label.firstChild.textContent.trim() : el.name;
  }
  function box(el) { return el.closest(".field"); }

  // ---- 必須／任意の表示（fields.js の設定に従う） ----
  fields.forEach(function (el) {
    el.required = !!(settings[el.name] && settings[el.name].required);
    el.dataset.req = el.required ? "1" : "";
    if (el.type === "hidden") return;
    var label = form.querySelector('label[for="' + el.id + '"]');
    if (!label) return;
    var tag = document.createElement("span");
    tag.className = "tag " + (el.required ? "req" : "opt");
    tag.textContent = el.required ? "必須" : "任意";
    label.appendChild(tag);
  });
  function reqs() { return fields.filter(function (el) { return el.required; }); }

  // ---- 入力の整え ----
  function toHalfWidth(s) {
    return s.replace(/[０-９Ａ-Ｚａ-ｚ＠．－ー―‐]/g, function (c) {
      if ("－ー―‐".indexOf(c) !== -1) return "-";
      return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
    });
  }
  function tidy(el) {
    var v = el.value.trim();
    if (el.type === "email") v = toHalfWidth(v).replace(/\s+/g, ""); // 電話番号は書いたまま残す（内線・複数番号もOK）
    if (el.type === "url" && v && !/^https?:\/\//i.test(v)) v = "https://" + v;
    if (v !== el.value) el.value = v;
  }

  // ---- 入力チェック ----
  function problem(el) {
    var v = el.value.trim();
    if (!v) return el.required ? labelText(el) + "を入力してください" : "";
    if (el.type === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return "メールアドレスの形式を確認してください";
    if (el.type === "url" && !/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v)) return "URLの形式を確認してください";
    return "";
  }
  function check(el) {
    var msg = problem(el);
    var f = box(el);
    if (!f) return !msg;
    f.classList.toggle("bad", !!msg);
    f.classList.toggle("ok", !msg && !!el.value.trim());
    f.querySelector(".msg").textContent = msg;
    el.setAttribute("aria-invalid", msg ? "true" : "false");
    return !msg;
  }

  // ---- 進み具合 ----
  function updateProgress() {
    var filled = reqs().filter(function (el) { return el.value.trim() && !problem(el); }).length;
    progress.innerHTML = "必須 <b>" + filled + "</b> / " + reqs().length;
    meterFill.style.width = (reqs().length ? (filled / reqs().length) * 100 : 100) + "%";
  }

  // ---- 下書きの一時保存（この端末のみ） ----
  function saveDraft() {
    try {
      var d = {};
      fields.forEach(function (el) { d[el.name] = el.value; });
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch (e) {}
  }
  function loadDraft() {
    try {
      var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
      fields.forEach(function (el) { if (d[el.name]) el.value = d[el.name]; });
    } catch (e) {}
  }

  // ---- ヒアリング欄：高さを中身に合わせる＋文字数 ----
  var hearing = form.elements.hearing;
  var hearingCount = document.getElementById("hearing-count");
  function grow() {
    hearing.style.height = "auto";
    hearing.style.height = hearing.scrollHeight + 2 + "px";
    hearingCount.textContent = hearing.value.length;
  }

  // ---- 商談日のクイック選択 ----
  function ymd(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  var dateInput = form.elements.meetingDate;
  var quickBtns = form.querySelectorAll(".quick button");
  function markQuick() {
    quickBtns.forEach(function (b) {
      var d = new Date(); d.setDate(d.getDate() + Number(b.dataset.days));
      b.setAttribute("aria-pressed", dateInput.value === ymd(d) ? "true" : "false");
    });
  }
  quickBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      var d = new Date(); d.setDate(d.getDate() + Number(b.dataset.days));
      dateInput.value = ymd(d);
      dateInput.dispatchEvent(new Event("input", { bubbles: true }));
      touched.meetingDate = true;
      check(dateInput);
    });
  });

  // ---- 商談日程：確定／未確定／メール後日調整 ----
  var statusInput = form.elements.meetingStatus;
  var dateRow = document.getElementById("date-row");
  var segBtns = form.querySelectorAll(".seg button");
  function setStatus(s) {
    statusInput.value = s || "確定";
    var fixed = statusInput.value === "確定";
    segBtns.forEach(function (b) { b.setAttribute("aria-checked", b.dataset.status === statusInput.value ? "true" : "false"); });
    dateRow.hidden = !fixed;
    // 日程が決まっていないときは商談日を必須にしない
    dateInput.required = fixed && !!dateInput.dataset.req;
    form.elements.meetingTime.required = fixed && !!form.elements.meetingTime.dataset.req;
    if (!fixed) [dateInput, form.elements.meetingTime].forEach(function (el) {
      var f = box(el); f.classList.remove("bad", "ok"); f.querySelector(".msg").textContent = "";
    });
    updateProgress();
  }
  segBtns.forEach(function (b) {
    b.addEventListener("click", function () { setStatus(b.dataset.status); saveDraft(); });
  });

  // ---- イベント ----
  form.addEventListener("input", function (e) {
    var el = e.target;
    if (!el.name) return;
    if (box(el)) box(el).classList.remove("auto");
    if (touched[el.name] || box(el) && box(el).classList.contains("bad")) check(el);
    if (el === hearing) grow();
    if (el === dateInput) markQuick();
    updateProgress();
    saveDraft();
  });
  form.addEventListener("focusout", function (e) {
    var el = e.target;
    if (!el.name) return;
    tidy(el);
    if (el.value.trim()) touched[el.name] = true;
    if (touched[el.name]) check(el);
    updateProgress();
    saveDraft();
  });
  // Enter で次の欄へ（ヒアリング欄では改行）
  form.addEventListener("keydown", function (e) {
    var el = e.target;
    if (e.key !== "Enter" || e.isComposing || el.tagName === "TEXTAREA" || el.tagName === "BUTTON" || !el.name) return;
    e.preventDefault();
    var i = fields.indexOf(el);
    if (fields[i + 1]) fields[i + 1].focus();
    else submitBtn.focus();
  });

  function collect() {
    var data = {};
    fields.forEach(function (el) { data[el.name] = el.value.trim(); });
    if (!data.reporter) data.reporter = data.appointer;
    if (data.meetingStatus !== "確定") { data.meetingDate = ""; data.meetingTime = ""; }
    data.reportedAt = new Date().toISOString();
    return data;
  }

  function fillList(dl, data, showEmpty) {
    dl.innerHTML = "";
    fields.forEach(function (el) {
      var v = data[el.name];
      if (data.meetingStatus !== "確定" && (el.name === "meetingDate" || el.name === "meetingTime")) return;
      if (!v && !showEmpty) return;
      if (el.name === "reporter" && data.reporter === data.appointer && !form.elements.reporter.value.trim()) v = v + "（アポ取得者と同じ）";
      var row = document.createElement("div");
      var dt = document.createElement("dt");
      var dd = document.createElement("dd");
      dt.textContent = labelText(el);
      dd.textContent = v || "未入力";
      if (!v) dd.className = "empty";
      row.appendChild(dt); row.appendChild(dd);
      dl.appendChild(row);
    });
  }

  function show(view) {
    form.hidden = view !== form;
    confirmView.hidden = view !== confirmView;
    done.hidden = view !== done;
    var lead = document.querySelector("main > .lead");
    if (lead) lead.hidden = view !== form;
    window.scrollTo(0, 0);
  }

  // 「報告する」→ 入力チェック → 確認画面
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    fields.forEach(function (el) { tidy(el); touched[el.name] = true; });
    var bad = fields.filter(function (el) { return !check(el); });
    updateProgress();
    saveDraft();
    if (bad.length) {
      bad[0].focus();
      box(bad[0]).scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    pending = collect();
    fillList(document.getElementById("confirm-list"), pending, true);
    confirmError.textContent = "";
    show(confirmView);
    sendBtn.focus({ preventScroll: true });
  });

  // 確認画面 →「修正する」で入力画面へ戻る（入力内容はそのまま）
  document.getElementById("back").addEventListener("click", function () {
    pending = null;
    show(form);
    submitBtn.focus({ preventScroll: true });
  });

  // 確認画面 →「この内容で報告する」で送信
  sendBtn.addEventListener("click", function () {
    if (!pending) return;
    var data = pending;
    data.reportedAt = new Date().toISOString();
    sendBtn.disabled = true;
    sendBtn.textContent = "送信中…";
    confirmError.textContent = "";

    window.submitApoReport(data)
      .then(function (result) {
        if (!result || !result.ok) throw new Error((result && result.error) || "保存に失敗しました");
        fillList(document.getElementById("summary"), data, false);
        document.getElementById("preview-note").hidden = !result.preview;
        var raw = document.getElementById("raw");
        raw.hidden = !result.preview;
        raw.querySelector("pre").textContent = JSON.stringify(data, null, 2);

        var keep = {};
        KEEP_AFTER_SEND.forEach(function (k) { keep[k] = form.elements[k].value; });
        form.reset();
        KEEP_AFTER_SEND.forEach(function (k) { form.elements[k].value = keep[k]; });
        touched = {};
        fields.forEach(function (el) { var f = box(el); if (f) { f.classList.remove("ok", "bad", "auto"); f.querySelector(".msg").textContent = ""; } });
        pasteText.value = ""; pasteResult.textContent = ""; pasteBox.open = false;
        setStatus("確定");
        saveDraft();
        grow(); markQuick(); updateProgress();
        pending = null;
        show(done);
      })
      .catch(function (err) {
        confirmError.textContent = "送信できませんでした。通信状況を確かめて、もう一度押してください。";
        console.error(err);
      })
      .finally(function () {
        sendBtn.disabled = false;
        sendBtn.textContent = "この内容で報告する";
      });
  });

  document.getElementById("again").addEventListener("click", function () {
    show(form);
    form.elements.company.focus({ preventScroll: true });
  });

  // 「閉じる」: タブを閉じる。ブラウザが閉じさせない場合は入力画面に戻す
  document.getElementById("close").addEventListener("click", function () {
    window.close();
    setTimeout(function () { if (!window.closed) show(form); }, 200);
  });

  // ---- 報告文の貼り付け → 自動入力 ----
  var pasteBox = document.getElementById("paste-box");
  var pasteText = document.getElementById("paste-text");
  var pasteResult = document.getElementById("paste-result");
  document.getElementById("paste-run").addEventListener("click", function () {
    if (!pasteText.value.trim()) { pasteResult.textContent = "報告文を貼り付けてください。"; pasteText.focus(); return; }
    var parsed = window.parseApoReport ? window.parseApoReport(pasteText.value) : {};
    setStatus(parsed.meetingStatus || (parsed.meetingDate ? "確定" : statusInput.value));
    var filled = [];
    fields.forEach(function (el) {
      var v = parsed[el.name];
      if (el.type === "hidden") return;
      var f = box(el);
      if (f) f.classList.remove("auto");
      if (!v) return;
      el.value = v;
      tidy(el);
      touched[el.name] = true;
      check(el);
      if (f) f.classList.add("auto");
      filled.push(labelText(el));
    });
    grow(); markQuick(); updateProgress(); saveDraft();
    var missing = reqs().filter(function (el) { return !el.value.trim(); }).map(labelText);
    pasteResult.textContent = filled.length
      ? filled.length + "項目を入れました（" + filled.join("、") + "）。" + (missing.length ? "まだ空いている必須項目：" + missing.join("、") : "必須項目はそろっています。内容を確認してください。")
      : "項目を読み取れませんでした。「会社名：〇〇」のように見出しを付けると読み取りやすくなります。";
    var first = missing.length ? form.elements[reqs().filter(function (el) { return !el.value.trim(); })[0].name] : null;
    if (first) { box(first).scrollIntoView({ block: "center", behavior: "smooth" }); first.focus({ preventScroll: true }); }
  });
  document.getElementById("paste-clear").addEventListener("click", function () {
    pasteText.value = ""; pasteResult.textContent = ""; pasteText.focus();
  });

  // ---- 起動 ----
  loadDraft();
  setStatus(statusInput.value);
  fields.forEach(function (el) { if (el.value.trim()) { touched[el.name] = true; check(el); } });
  grow(); markQuick(); updateProgress();
})();
