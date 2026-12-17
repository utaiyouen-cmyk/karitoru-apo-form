// ===== 項目の設定 =====
// required: true にした項目が必須になる。画面の「必須／任意」の表示も自動で切り替わる。
// 項目を並べ替えたり足したりするときは index.html の該当欄と合わせて直す。
window.APO_FIELDS = {
  client:       { required: true  },  // クライアント名（案件名）
  company:      { required: true  },  // アポ先 会社名
  contact:      { required: true  },  // アポ先 担当者名
  contactTitle: { required: false },  // アポ先 部署・役職
  phone:        { required: true  },  // 電話番号
  mobile:       { required: false },  // 担当者携帯
  email:        { required: false },  // メールアドレス
  website:      { required: false },  // アポ先 HP
  meetingStatus: { required: false }, // 確定／未確定／メール後日調整（未確定のときは商談日を必須にしない）
  meetingDate:  { required: true  },  // 商談日
  meetingTime:  { required: false },  // 開始時間
  hearing:      { required: true  },  // ヒアリング内容
  appointer:    { required: true  },  // アポ取得者
  reporter:     { required: false }   // 報告者（空ならアポ取得者と同じ）
};
