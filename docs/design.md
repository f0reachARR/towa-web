# towa-web の設計

towa-web は、towa の資源を人がブラウザから見て操作するための、簡易な Web UI である。
上位層のアプリ（依頼の受け口、エージェントの管理）ではなく、towa の CLI でできることを画面にしたものにとどめる。
画面の構成と規約は chloe の Web UI（`chloe/docs/web.md`）に倣う。

## 部品

```text
ブラウザ ──HTTP / SSE / WebSocket──▶ towa-web（BFF） ──HTTP──▶ towa-api
                                         └──gRPC──▶ towa-node のデータプレーン
```

- **web/**：React の SPA。chloe と同じ構成（React、Mantine、TanStack Router と Query、openapi-fetch、Vite、pnpm、oxlint、oxfmt、Vitest）にする。PWA と Service Worker は持たない。
- **server/**：BFF（Rust、axum と tonic）。画面のファイルを出し、towa-api への要求を中継し、端末をデータプレーンへ中継する。

BFF を挟む理由は二つある。

- towa-api には、人のログインも CORS もない。認証は `Authorization: Bearer` のトークンだけである。
- ブラウザはデータプレーン（gRPC）に直接つなげない。towa はブラウザ向けの gRPC-Web や WebSocket を作らず、上位層が中継すると決めている（towa の `docs/design/machine-ops.md`）。

## ログインとセッション

利用者は、ログインの画面で自分の towa のトークンを一度入力する。
BFF はトークンで `GET /v1/whoami` を呼んで確かめ、セッションを作る。

- トークンは BFF のメモリにだけ置き、ブラウザには渡さない。ブラウザが持つのは、セッションの ID を入れた cookie（`HttpOnly`、`SameSite=Strict`、`Path=/`、HTTPS なら `Secure`）だけである。
- 中継する要求には、そのセッションのトークンを付ける。スコープ、Project の役割、マシンの共有の一覧は、towa-api がそのまま判定する。BFF は権限を足さない。
- セッションは、最後に使ってから 12 時間で切れる。要求と、開いている端末が「使う」に数える。cookie の期限は、画面を開くたびに（`GET /api/session`）延ばす。BFF を再起動すると、すべてのセッションが消える（ログインし直す）。
- 同じブラウザでログインし直すと、前のセッションを消す。
- ログアウトでセッションを消し、そのセッションで開いている端末も閉じる。

## 中継

`/api/v1/*` を towa-api の `/v1/*` へ中継する。
メソッド、クエリ、本文と、towa-api が読むヘッダー（`Content-Type`、`Accept`、`If-Match`、`Idempotency-Key`、`Last-Event-ID`）を渡し、cookie は渡さない。
応答は溜めずに流す（`/v1/events/stream` の SSE がそのまま届く）。

cookie のセッションから中継する変更の要求は、画面が使う次の四つだけにし、ほかは断る（`403`）。
読む要求（GET と HEAD）はすべて中継する。

- `POST /v1/projects/{project}/machines`
- `PATCH /v1/machines/{id}`、`DELETE /v1/machines/{id}`
- `PUT /v1/machines/{id}/shared-with`

断るものを並べるのではなく、許すものを並べる。
画面に XSS があっても、一つの要求でセッションを長く残る入口に変えられないようにするためである（chloe と同じ線引き）。
トークン、Principal、Credential、Project のメンバー、Webhook、egress の許可と資源の変更は、CLI で行う。
判定は、`.` と `..` を畳んだあとの、towa-api に送るパスで行う。
XSS そのものへの備えは、CSP と、マシンからの文字列を文字列として描くことである（「守ること」）。

中継した応答は、セッションが終わると（ログアウト、期限）止める。
ログアウトしたタブが、イベントの流れを開いたままにしないためである。

## 端末

`GET /api/machines/{id}/terminal` を WebSocket にする。
BFF は、セッションのトークンで `POST /v1/machines/{id}/connect`（`ops: ["exec"]`）を呼び、返った `endpoint` に gRPC でつなぎ、`Data.Exec` を中継する。
データプレーンのトークンは 60 秒で切れ、流れを開くときだけ使うので、接続のたびにもらう。

- **クエリ**：`cols`、`rows`。新しいシェルなら `shell`（既定は `/bin/sh`）。既にある exec に戻るなら `exec`（exec の ID）と `offset`（stdout の位置）。
- **フレーム**：バイナリのフレームは端末の入力と出力である。テキストのフレームは JSON で、ブラウザからは `{"type":"resize","cols":..,"rows":..}` と `{"type":"ping"}`、BFF からは `{"type":"started","exec_id":..,"offset":..}`、`{"type":"offset","offset":..}`（続く出力の位置が、数えた位置と違う。ノードがもう持たない出力を飛ばしたときなど）、`{"type":"exit","code":..}` か `{"type":"exit","signal":..}`、`{"type":"error","message":..}`、`{"type":"pong"}` を送る。
- **戻る**：exec は接続が切れても、BFF とノードのあいだで失敗しても動き続ける。画面は受け取った出力の位置を数え、切れたら同じ exec に `offset` つきで戻れる。マシンの exec の一覧（`GET /api/machines/{id}/execs`、データプレーンの `ListExecs`）から、動いている PTY セッションを選んで戻ることもできる。

## イベント

枠は `/api/v1/events/stream`（SSE）を一本だけ開き、出来事の種類の接頭辞（`machine.` など）ごとに、機能が申告した処理へ配る。
処理は中身を溜めず、問い合わせを読み直させるだけにする（chloe と同じ）。
towa は種類を SSE の event の名前にして送るので、スペックの `EventKind` の値すべてに受け口を置く。

イベントの一覧の画面は、新しいものから並べる。
towa の一覧は古いものから `after` の続きを返し、最新から読む方法がないので、ページをたどって末尾を残す（50 ページ、5 万件まで）。

## 守ること

- **Origin の確認**：cookie つきの要求のうち、GET と HEAD 以外と、WebSocket の upgrade は、`Origin` が BFF の公開の origin と一致しなければ断る。`SameSite=Strict` だけに頼らない。
- **マシンからの文字列は文字列として描く**：マシンの名前、exec の argv、イベントの中身は、React の文字列として描く。`dangerouslySetInnerHTML` を使わない。
- **外の資源を読まない**：スクリプト、フォント、画像は画面のファイルだけから読む。BFF は `script-src 'self'` の CSP を返す。

## 置き場所の制限

towa の段階 1d のデータプレーンは、towa-node と同じホストからつなぐ前提である（ホストをまたぐ TLS は段階 4）。
したがって BFF は、`/connect` が返す `endpoint` に届くホストで動かす。
towa の Docker イメージなら、データプレーンが `127.0.0.1:7441` に出ているので、同じホストで BFF を動かせばよい。

## API の型

API の型は、towa の `docs/openapi.yaml` から openapi-typescript で作る（`pnpm api`）。
画面の側で API の型を手で書かない。
BFF が自分で答えるパス（`/api/session`、`/api/machines/{id}/execs`）の型は、`web/bff.yaml` に書く。

## 段階

1. towa の OpenAPI（`docs/openapi.yaml`）。
2. BFF：セッション、中継、SSE、画面のファイル。
3. 画面：ログイン、Project、Machine（一覧、詳細、作成、削除、suspend と resume、共有）、Operation、イベント。
4. 画面：Image、Template、タグ、egress、ノード（読むだけ）。
5. 端末：BFF の中継と xterm。

## 今は扱わないこと

- 端末を閉じても、そのシェルは終わらない（戻れるようにするため）。開いたまま去ったシェルを片付ける仕組みはない。終わらせるには、シェルで `exit` する。

- 依頼の受け口、エージェントの状態の表示（上位層が持つ）。
- PWA、プッシュ通知。
- トークンと Principal の作成。
- ファイルの読み書き、ポートの転送。
