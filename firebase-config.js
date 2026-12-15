// Firebase Console の「プロジェクトの設定」→「マイアプリ」から値を転記してください。
// ADMIN_UID は Authentication で作成した管理者ユーザーの UID を設定します。
// このファイルにパスワードや秘密鍵を記載しないでください。
export const firebaseConfig = {
  apiKey: "ここにapiKey",
  authDomain: "ここにproject-id.firebaseapp.com",
  projectId: "ここにproject-id",
  storageBucket: "ここにproject-id.firebasestorage.app",
  messagingSenderId: "ここにmessagingSenderId",
  appId: "ここにappId"
};

export const ADMIN_UID = "ここに管理者UID";
