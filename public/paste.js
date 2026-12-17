// ===== 報告文の貼り付け → 項目への振り分け =====
// Chatwork などに貼っている各案件のアポ報告文から、見出しと値を読み取ってフォームの項目に入れる。
//
// 読み取れる書き方の例
//   会社名：株式会社〇〇 / 【会社名】株式会社〇〇 / ■会社名 株式会社〇〇 / 会社名=〇〇 / 会社名→〇〇
//   会社名：〇〇　担当：山田様　TEL：03-…（1行に複数）
//   会社名：            ← 見出しの次の行に値
//   株式会社〇〇
//   見出しのない文から「株式会社〇〇」「〇〇様」「電話番号」「メール」「URL」「12/23 14時」
//
// 見出しの言い換えは ALIASES に足せば読めるようになる。
// 一番長く一致した言い換えが勝つので、「会社電話」は会社名ではなく電話番号になる。
// 項目にない見出し（商材・形式など）は「見出し：値」のままヒアリング内容/所感に入れる。
(function (root) {
  var ALIASES = {
    client: ["クライアント名", "クライアント様", "クライアント", "案件名", "案件", "依頼主", "PJ名", "プロジェクト"],
    company: ["アポ先会社名", "アポ先企業名", "アポ先", "会社名", "企業名", "法人名", "社名", "会社", "企業", "法人",
      "店舗名", "店名", "屋号", "施設名", "医院名", "病院名", "クリニック名", "団体名", "先方企業", "先方会社", "先方名", "先方"],
    contact: ["担当者名", "担当者様", "担当者", "ご担当者様", "ご担当者", "ご担当", "先方担当者", "先方担当", "担当", "氏名",
      "お名前", "名前", "決裁者", "代表者", "対応者", "キーマン", "商談相手", "面談者", "相手"],
    contactTitle: ["部署・役職", "部署/役職", "部署役職", "役職", "部署", "肩書き", "肩書", "ポジション", "所属"],
    phone: ["電話番号", "代表電話", "代表番号", "会社電話", "固定電話", "電話", "TEL", "連絡先", "番号", "☎"],
    mobile: ["担当者携帯", "携帯電話", "携帯番号", "携帯", "直通携帯", "スマホ"],
    email: ["メールアドレス", "メアド", "メール", "E-mail", "Email", "Mail", "アドレス"],
    website: ["ホームページ", "HP", "URL", "WEBサイト", "Webサイト", "サイト", "WEB", "コーポレートサイト"],
    meetingDate: ["商談日時", "商談日", "商談予定日", "商談予定", "アポ日時", "アポ日", "面談日時", "面談日", "訪問日時", "訪問日",
      "打ち合わせ日時", "打ち合わせ日", "打合せ日時", "打合せ日", "MTG日時", "MTG日", "実施日時", "実施日", "日程", "日時", "日付", "日にち", "商談"],
    meetingTime: ["開始時間", "開始時刻", "時間帯", "時間", "時刻"],
    appointer: ["アポ取得者", "アポ獲得者", "アポ担当者", "アポ担当", "アポインター名", "アポインター", "獲得者", "取得者",
      "獲得担当", "取得担当", "架電者", "架電担当", "架電", "IS担当", "インサイドセールス"],
    hearing: ["ヒアリング内容/所感", "ヒアリング内容", "ヒアリング", "所感", "感触", "温度感", "課題", "ニーズ", "状況", "現状",
      "内容", "詳細", "概要", "備考", "メモ", "補足", "特記事項", "コメント", "興味", "関心", "話した内容", "アポ内容"]
  };
  // 項目は無いが残しておきたい見出し。「見出し：値」のままヒアリング内容/所感に入れる
  var KEEP_AS_NOTE = ["商材", "提案商材", "提案内容", "形式", "商談形式", "場所", "訪問先", "住所", "所在地", "参加者", "同席者",
    "業種", "業界", "従業員数", "規模", "予算", "導入時期", "競合", "検討状況"];

  var WORDS = [];
  Object.keys(ALIASES).forEach(function (k) { ALIASES[k].forEach(function (w) { WORDS.push([norm(w), k]); }); });
  KEEP_AS_NOTE.forEach(function (w) { WORDS.push([norm(w), "note"]); });
  WORDS.sort(function (a, b) { return b[0].length - a[0].length; });

  function toHalf(s) {
    return String(s).replace(/[０-９Ａ-Ｚａ-ｚ＠．：／－＝（）＋]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
    }).replace(/[ー―‐−]/g, function (c, i, str) {
      return /\d/.test(str[i - 1] || "") && /\d/.test(str[i + 1] || "") ? "-" : c;
    }).replace(/\u3000/g, " ");
  }
  function norm(s) { return toHalf(s).replace(/[\s・／\/]/g, "").toLowerCase(); }

  // 見出しの文字列から項目を決める（いちばん長く一致した言い換え）
  function keyOf(label) {
    var l = norm(label);
    if (!l || l.length > 20) return null;
    for (var i = 0; i < WORDS.length; i++) if (l.indexOf(WORDS[i][0]) !== -1) return WORDS[i][1];
    return null;
  }

  var BULLET = "[\\s・■□●○◆◇▼▽▶►★☆※\\-*>＞→⇒◎〇✓✔①-⑳]*(?:\\d{1,2}[.)）]\\s*)?";
  var SEP = "\\s*[:：=＝]\\s*|\\s*[⇒→]\\s*";
  // 「見出し：値」「【見出し】値」「見出し 値」
  var RE_COLON = new RegExp("^" + BULLET + "[【\\[［(（<〈]?([^：:=＝【】\\[\\]［］<>〈〉]{1,20}?)[】\\]］)）>〉]?(?:" + SEP + ")(.*)$");
  var RE_BRACKET = new RegExp("^" + BULLET + "[【\\[［〈<]([^】\\]］〉>]{1,20})[】\\]］〉>]\\s*(.*)$");
  var RE_SPACE = new RegExp("^" + BULLET + "(\\S{1,12})[\\s\\u3000]+(.+)$");

  // 言い換えとぴったり同じときだけ項目を返す（スペース区切りや見出しだけの行に使う）
  function exactKey(label) {
    var l = norm(label).replace(/^[■□●◆◇▼▽▶►★☆※\-*・]+/, "");
    for (var i = 0; i < WORDS.length; i++) if (l === WORDS[i][0]) return WORDS[i][1];
    return null;
  }

  function splitPair(line) {
    var m = line.match(RE_BRACKET) || line.match(RE_COLON);
    if (m) { var k = keyOf(m[1]); if (k) return [k, m[1], m[2]]; }
    m = line.match(RE_SPACE);
    if (m) { var k2 = exactKey(m[1]); if (k2) return [k2, m[1], m[2]]; }
    var k3 = exactKey(line);  // 「ヒアリング」だけの行 → 次の行から値
    if (k3) return [k3, line, ""];
    return null;
  }

  // 1行に「会社名：A　担当：B　TEL：C」と並んでいたら分ける
  function splitMulti(line) {
    var parts = line.split(/\s*[|｜]\s*|\s+[\/／]\s+|\u3000+|\s{2,}|\s*、\s*(?=[^、]{1,10}[:：])/);
    if (parts.length < 2) return [line];
    var pairs = parts.filter(function (p) { return splitPair(p.trim()); });
    return pairs.length >= 2 ? parts.map(function (p) { return p.trim(); }).filter(Boolean) : [line];
  }

  function pad(n) { return String(n).padStart(2, "0"); }

  function parseDate(s, today) {
    s = toHalf(s);
    var y, m, d, mt;
    if ((mt = s.match(/(20\d{2})\s*[\/\-年.]\s*(\d{1,2})\s*[\/\-月.]\s*(\d{1,2})/))) { y = +mt[1]; m = +mt[2]; d = +mt[3]; }
    else if ((mt = s.match(/(?:^|[^\d:])(\d{1,2})\s*月\s*(\d{1,2})\s*日?/)) || (mt = s.match(/(?:^|[^\d:])(\d{1,2})\s*[\/.]\s*(\d{1,2})(?![\d:時])/))) {
      m = +mt[1]; d = +mt[2]; y = today.getFullYear();
      // 年が書かれていなければ、1か月以上前になる日付は来年とみなす
      if (new Date(y, m - 1, d) < new Date(today.getFullYear(), today.getMonth() - 1, today.getDate())) y++;
    } else {
      var rel = s.match(/(今日|本日|明日|明後日|あさって)/);
      if (rel) {
        var add = { "今日": 0, "本日": 0, "明日": 1, "明後日": 2, "あさって": 2 }[rel[1]];
        var t = new Date(today.getFullYear(), today.getMonth(), today.getDate() + add);
        return t.getFullYear() + "-" + pad(t.getMonth() + 1) + "-" + pad(t.getDate());
      }
    }
    if (!y || m < 1 || m > 12 || d < 1 || d > 31) return "";
    return y + "-" + pad(m) + "-" + pad(d);
  }

  function parseTime(s) {
    s = toHalf(s).replace(/(20\d{2})\s*[\/\-年.]\s*\d{1,2}\s*[\/\-月.]\s*\d{1,2}\s*日?/, " ")
      .replace(/\d{1,2}\s*月\s*\d{1,2}\s*日?/, " ").replace(/(^|[^\d:])\d{1,2}\s*\/\s*\d{1,2}(?![\d:時])/, "$1 ");
    var mt = s.match(/(\d{1,2})\s*(?::|時)\s*(\d{1,2}|半)?/);
    if (!mt) return "";
    var h = +mt[1], mi = mt[2] === "半" ? 30 : mt[2] ? +mt[2] : 0;
    if (/午後|PM|pm|夕方|夜/.test(s) && h < 12) h += 12;
    if (h > 23 || mi > 59) return "";
    return pad(h) + ":" + pad(mi);
  }

  var TITLE = "(?:代表取締役社長|代表取締役|取締役|執行役員|社長|副社長|会長|専務|常務|部長代理|部長|次長|課長代理|課長|係長|主任|室長|所長|支店長|店長|院長|理事長|事務長|園長|校長|マネージャー|マネジャー|リーダー|責任者|オーナー|代表|担当)";
  var TITLE_RE = new RegExp(TITLE + "|部|課|室");

  // 「営業部 部長 山田様」「山田様（営業部長）」「山田 太郎様 / 部長」を名前と役職に分ける
  function splitContact(v) {
    v = toHalf(v).trim();
    var title = "";
    var p = v.match(/^(.*?)\s*(?:様|さま|さん)?\s*\(([^)]+)\)\s*(様|さま|さん)?$/);
    if (p && TITLE_RE.test(p[2])) { v = p[1]; title = p[2]; }
    var s = !title && v.match(/^(.*?)\s*[\/,、]\s*(.+)$/);
    if (s) {
      if (TITLE_RE.test(s[2])) { v = s[1]; title = s[2]; }
      else if (TITLE_RE.test(s[1])) { v = s[2]; title = s[1]; }
    }
    var t = !title && v.match(new RegExp("^(.*" + TITLE + "\\S*)\\s+(.+)$"));
    if (t) { title = t[1]; v = t[2]; }
    v = v.replace(/\s*(様|さま|さん|氏)\s*$/, "").trim();
    return { name: v, title: title.trim() };
  }

  var COMPANY = /(?:株式会社|有限会社|合同会社|合資会社|一般社団法人|一般財団法人|公益社団法人|医療法人(?:社団|財団)?|社会福祉法人|学校法人|宗教法人|NPO法人|特定非営利活動法人)\s*[^\s様、,。]+|[^\s、,。:：]+?\s*(?:株式会社|有限会社|合同会社|\(株\)|（株）|㈱|\(有\)|（有）|㈲)/;
  var GREETING = /(よろしくお願い|宜しくお願い|お疲れ様|お疲れさま|おつかれ|お世話になって|取れました|とれました|獲得しました|ご報告|報告です|報告します|以上です|以上となります|アポ獲得|アポ取得報告|アポ報告|お願いいたします)/;

  function isNoise(line) {
    var t = line.trim();
    if (!t) return false;
    var h = t.match(/^[【\[［<〈]([^】\]］>〉]*)[】\]］>〉]$/);
    if (h) return !keyOf(h[1]);
    if (/^[■□●◆◇▼▽★☆※=＝\-ー─━_~〜*＊]+$/.test(t)) return true;
    if (/^(@|To:|\[To:|\[toall\]|TO\s)/i.test(t)) return true;
    return t.length <= 30 && GREETING.test(t);
  }

  function parseApoReport(text, today) {
    today = today || new Date();
    var data = {};
    var notes = [];   // ヒアリング内容/所感に入れる行（元の順番のまま）
    var rest = [];    // 見出しのない行
    var current = null;

    function add(key, label, value) {
      value = String(value || "").trim();
      if (key === "note") { if (value) notes.push(label.trim() + "：" + value); return; }
      if (key === "hearing") { if (value) notes.push(value); return; }
      if (key === "meetingDate") {
        if (/未定|未確定|調整|後日|改めて|追って|別途|TBD/i.test(value)) {
          if (!data.meetingStatus) data.meetingStatus = /メール|mail/i.test(value) ? "メール後日調整" : "未確定";
          return;
        }
        var d = parseDate(value, today), t = parseTime(value);
        if (d && !data.meetingDate) data.meetingDate = d;
        if (t && !data.meetingTime) data.meetingTime = t;
        return;
      }
      if (key === "meetingTime") { var tt = parseTime(value); if (tt && !data.meetingTime) data.meetingTime = tt; return; }
      if (!value) return;
      var h = toHalf(value);
      if (key === "phone" || key === "mobile") {
        (h.match(/0\d{1,4}[\s\-()]*\d{1,4}[\s\-()]*\d{3,4}/g) || []).forEach(function (n) {
          n = n.replace(/[\s()]+/g, "-").replace(/-+/g, "-");
          var k = /^0[789]0/.test(n.replace(/-/g, "")) ? "mobile" : key;
          if (!data[k]) data[k] = n;
        });
        return;
      }
      if (key === "email") { var e = h.match(/[^\s@:：<>]+@[^\s@<>]+\.[a-z]{2,}/i); if (e && !data.email) data.email = e[0]; return; }
      if (key === "website") { var u = h.match(/https?:\/\/[^\s]+|(?:www\.)?[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}[^\s]*/i); if (u && !data.website) data.website = u[0]; return; }
      if (key === "contact") {
        var c = splitContact(value);
        if (c.title && !data.contactTitle) data.contactTitle = c.title;
        if (c.name && !data.contact) data.contact = c.name;
        return;
      }
      if (key === "company") {
        // 「株式会社〇〇 山田様」のように一緒に書かれていたら分ける
        var sm = value.match(/^(.+?)\s+(\S+(?:\s\S+)?)\s*(様|さま)$/);
        if (sm) { value = sm[1]; if (!data.contact) add("contact", "", sm[2] + "様"); }
        value = value.replace(/\s*(様|御中)$/, "");
      }
      if (!data[key]) data[key] = value;
    }

    String(text || "").replace(/\r\n?/g, "\n").split("\n").forEach(function (raw) {
      var line = raw.replace(/\s+$/, "");
      if (isNoise(line)) return;
      if (!line.trim()) { if (current === "hearing" || current === "note") notes.push(""); current = current === "hearing" ? current : null; return; }
      var parts = splitMulti(line.trim());
      var matched = false;
      parts.forEach(function (part) {
        var pair = splitPair(part);
        if (pair) { matched = true; current = pair[0]; add(pair[0], pair[1], pair[2]); }
        else if (matched) add("hearing", "", part);
      });
      if (matched) return;
      // 見出しの次の行に値が続く書き方。ヒアリング類はずっと続け、それ以外はまだ値が無いときだけ
      if (current === "hearing" || current === "note") { notes.push(line.trim()); return; }
      if (current && current !== "meetingTime" && !data[current] && !(current === "meetingDate" && data.meetingDate)) { add(current, "", line.trim()); current = null; return; }
      current = null;
      rest.push(line.trim());
    });

    // 見出しのない行から、形で分かるものを拾う
    rest = rest.map(function (l) {
      var t = l, h = toHalf(l);
      if (!data.company) { var c = t.match(COMPANY); if (c) { data.company = c[0].trim(); t = t.replace(c[0], " ").trim(); } }
      if (!data.contact) {
        var n = t.match(/^(?:(.*?)\s+)?([^\s、。！!？?]{1,10}(?:\s[^\s、。！!？?]{1,6})?)\s*(?:様|さま)(?:\s*[（(]([^）)]+)[）)])?/);
        if (n && n[2]) {
          var title = n[3] || (n[1] && TITLE_RE.test(n[1]) ? n[1] : "");
          data.contact = n[2].trim();
          if (title && !data.contactTitle) data.contactTitle = title.trim();
          t = t.replace(n[0], " ").trim();
        }
      }
      if (!data.meetingDate && /(\d{1,2}\s*[\/月]\s*\d{1,2}|20\d{2}[\/\-年.])/.test(h) && /(\d{1,2}\s*(:|時)|商談|アポ|訪問|MTG|面談|打ち?合わ?せ)/.test(h)) {
        add("meetingDate", "", t);
        // 「オンライン商談」など日時以外の情報が残る行はヒアリング内容/所感にも残す
        return /[ぁ-んァ-ン一-龥A-Za-z]{2,}/.test(t.replace(/(商談|アポ|午前|午後|から|より|[月火水木金土日])/g, "")) ? t : "";
      }
      return t;
    });

    var all = toHalf(text || "");
    if (!data.email) { var e = all.match(/[^\s@：:<>]+@[^\s@<>]+\.[a-z]{2,}/i); if (e) data.email = e[0]; }
    if (!data.website) { var u = all.match(/https?:\/\/[^\s]+/); if (u) data.website = u[0]; }
    (all.match(/0\d{1,4}-\d{1,4}-\d{3,4}|0\d{9,10}/g) || []).forEach(function (p) {
      if (/^0[789]0/.test(p.replace(/-/g, ""))) { if (!data.mobile) data.mobile = p; }
      else if (!data.phone) data.phone = p;
    });

    // どこにも当たらない行はヒアリング内容/所感へ（電話・メール・URLだけの行と、拾い終わった行は除く）
    rest.forEach(function (l) {
      var h = toHalf(l).trim();
      if (!h || /^[\d\-+()\s]+$/.test(h) || /^\S+@\S+$/.test(h) || /^https?:\/\/\S+$/.test(h) || /^[、。,.\s()（）]+$/.test(h)) return;
      notes.push(l);
    });
    var hearing = notes.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if (hearing) data.hearing = hearing;

    Object.keys(data).forEach(function (k) { if (!String(data[k]).trim()) delete data[k]; });
    return data;
  }

  root.parseApoReport = parseApoReport;
  if (typeof module !== "undefined") module.exports = parseApoReport;
})(typeof window !== "undefined" ? window : globalThis);
