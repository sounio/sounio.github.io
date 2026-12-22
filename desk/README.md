# Sounio 写作台

在 /studio/ 登录。文章、作品与近况存入 SQLite，后台会自动保存。发布动作单独复制当前版本，已发布内容在再次发布前保持不变。近况也出现在 /now/。旧的 MDX 交互文章由 press 继续维护。主页和搜索从 /studio/index.json 读取最新公开快照，搜索正文取前 1200 字。独立订阅路径为 /studio/feed.xml。静态站离线时仍可阅读原有文章。

## 配置

在私密位置生成 32 字节以上的随机登录密钥。将其 UTF-8 文本（不含末尾换行）的 SHA-256 十六进制校验值设为 DESK_DIGEST，仅在主机保存此值，切勿把登录密钥提交到仓库。更换校验值并重建服务会令旧会话失效。会话持续 12 小时。自定义域名时同步配置 DESK_ORIGIN、PUBLIC_SITE 和站点的 PUBLIC_SOUNIO_API，并检查 DNS 与 HTTPS。

在 VM 的 /srv/demos/sounio-desk/ 放置本目录和权限为 600 的 .env，执行 docker compose up -d --build --wait。只在 HTTPS 站点下使用以下 Caddy 配置，保留其余路由。登录地址末尾包含斜线。

    reverse_proxy /studio/* 127.0.0.1:8003

上线前运行 python -m unittest -v。检查 /studio/health 、/studio/index.json 和主站。备份可通过容器中的 sqlite3.Connection.backup 将 /data/desk.sqlite 一致地复制到另一个私有位置，勿公开数据库或加入 Git。服务使用名为 sounio-desk_writing 的 Docker 卷。

## 内容

支持 Markdown、插图和代码块。禁用原始 HTML 及外部图片。上传 JPEG、PNG 或 WebP，每次请求最多 8 MiB、1600 万像素，每稿最多上传 40 张。图片在服务器转为 WebP，最长边 1920 像素。导出 Markdown 中的图像仍指向原服务。撤回不能撤销他人已保存的公开副本。撤回后可单独确认删除草稿和关联图片。
