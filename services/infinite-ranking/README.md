# 無限奏廊 Webランキング

ゲームページは `ARSENE_WEB_RANKING_API` を指定して `node scripts/build-pages.mjs` を実行したときにランキングを読み込む。プレビューのゲームURLは `https://infinite-ranking-qa.arsene-rpg.pages.dev/play`。APIは `https://arsene-web-infinite-ranking-preview.youtamago0527.workers.dev`。

ランキング専用Workerを `wrangler deploy --config services/infinite-ranking/wrangler.jsonc` でデプロイする。SQLiteを使用するDurable Objectが順位・帰還記録・報酬台帳を保存する。初回アクセスでテーブルと日本時間0時5分の締め処理を設定する。公開時は別名の本番Workerと専用のストレージを作成し、許可するオリジンとゲームのAPI URLを本番用に設定する。

登録名と順位は参加者に公開する。本人識別用のランダムな鍵はブラウザのサイトデータに保存し、サーバーにはそのハッシュを記録する。ゲームのセーブコードに鍵は含まれない。記録は参加登録後にオンラインで開始したRUNの正常帰還を対象とする。サーバーは開始記録の所有者、経過時間と重複を検査する。到達階はクライアント申告。週の起点は月曜0時（日本時間）。

`node --test services/infinite-ranking/ranking.test.mjs` で登録・他の参加者との順位・期間境界・締め処理を検証する。
