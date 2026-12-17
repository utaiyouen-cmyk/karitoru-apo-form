// ===== 送信先の差し替えポイント =====
// フォームの入力内容は、この1つの関数に渡される。保存先（DB・スプシなど）をつなぐときは、ここだけ直せばよい。
//
// - ENDPOINT に URL を入れると、その URL に JSON を POST する。
//   相手は { "ok": true } を返せば「受け付けました」になる。{ "ok": false, "error": "…" } ならエラー表示。
// - ENDPOINT が空のあいだは、どこにも送らず、送るはずだった内容を完了画面に表示する（確認用）。
//
// 送る JSON の形は README.md の「送信データの形」を参照。

var ENDPOINT = "";

window.submitApoReport = function (data) {
  if (!ENDPOINT) {
    return Promise.resolve({ ok: true, preview: true });
  }
  return fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }).then(function (res) {
    return res.json().catch(function () {
      return { ok: res.ok, error: res.ok ? "" : "HTTP " + res.status };
    });
  });
};
