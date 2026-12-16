# towa-web

towa のマシンを人がブラウザから見て操作するための、簡易な Web UI です。
設計は [docs/design.md](docs/design.md) にあります。

- **web/**：React の SPA（chloe の Web UI と同じ構成）。
- **server/**：BFF（Rust）。画面のファイルを出し、towa のトークンをセッションの裏に持ち、towa-api と、マシンの端末（towa-node のデータプレーン）を中継します。

## 動かす

towa-api と towa-node のデータプレーンに届くホストで動かします（towa の Docker イメージなら、同じホストで `127.0.0.1:7400` と `127.0.0.1:7441`）。

```sh
(cd web && pnpm install && pnpm build)
cargo run -- --api http://127.0.0.1:7400 --web-root web/dist
# http://127.0.0.1:7900 を開き、towa のトークンでログインする
```

| 引数 | 環境変数 | 既定 | 中身 |
| --- | --- | --- | --- |
| `--listen` | `TOWA_WEB_LISTEN` | `127.0.0.1:7900` | 待ち受ける宛先 |
| `--api` | `TOWA_WEB_API` | `http://127.0.0.1:7400` | towa-api |
| `--web-root` | `TOWA_WEB_ROOT` | `web/dist` | ビルドした SPA |
| `--origin` | `TOWA_WEB_ORIGINS` | `http://<listen>` | ブラウザが開く origin（カンマ区切りで複数）。変更の要求と WebSocket は、ここからのものだけを受ける |

TLS は持ちません。
ループバックの外に出すときは、HTTPS のリバースプロキシを前に置き、`--origin https://...` にします（cookie に `Secure` が付きます）。

## 開発

```sh
cargo run -- --origin http://localhost:5173      # BFF
(cd web && pnpm dev)                              # Vite。/api を BFF へ中継する
```

API の型は、towa の `docs/openapi.yaml` と `web/bff.yaml` から作ります（`cd web && pnpm api`。towa は隣の `../towa`、`TOWA_REPO` で変えられます）。
変更を終える前に `scripts/lint.sh` を通します。
