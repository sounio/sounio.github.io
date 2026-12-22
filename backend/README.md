# Sounio API

Python 3.12 + SQLite，生产环境由 Caddy 终止 TLS。接口位于 /api/sounio/v1/ 下。

- GET health 返回服务和数据库状态。
- GET album 返回公开预设和首次保存时间（北京时间）。POST album 接收 {"phase":"dusk","palette":"cobalt","raining":false}，仅允许 32 种组合。新增返回 201，重复返回 200。匿名公共画册没有个人账户，也不存照片或自由文本。
- POST iris 接收 {"length":4.9,"width":1.6,"k":5}，单位为厘米，精度 0.1。使用两个花瓣特征计算近邻，等距按 CSV 行序，平票选得票最多的类中最近者。留一法成绩按 k 在服务启动时计算。请求本身不入库。

本地运行 `python3 -B -m unittest -v` 和 `python3 -B app.py`。可设置 SITE_ORIGIN、SCENES_DB、BIND、PORT。CORS 允许指定站点，默认 https://sounio.github.io。接口为公开服务，CORS 不承担用户鉴权。进程最多同时处理 12 个连接，共用每 10 秒 80 次提交额度。

## 部署

在 VM 的 /srv/demos/sounio 目录放置本目录文件。

```sh
docker compose up -d --build --wait
curl -fsS http://127.0.0.1:18731/api/sounio/v1/health
curl -fsS https://35-212-223-44.sslip.io/api/echo | docker compose exec -T api python migrate.py
```

迁移只提取严格匹配的山海预设，可重复运行。原实验台只保留最近 20 条记录，之前已被挤出的记录无法从该接口恢复。切换网站后再运行一次以覆盖过渡期间的提交。SQLite 在 Docker 卷 sounio_scenes，更新时保留卷。卸载路由后用 `docker compose stop` 停止独立服务。

在对应 HTTPS 站点的默认代理前添加 `reverse_proxy /api/sounio/v1/* 127.0.0.1:18731`，如使用 handle 分组则在默认组前添加匹配路径的 handle。修改前备份，先验证 Caddyfile 再重载。检查原 /health 和新 /api/sounio/v1/health。回退时先还原网站版本，再恢复 Caddy 原配置并重载。

iris.csv 与 press/src/lib/iris.csv 相同。数据来源为 [scikit-learn Iris](https://github.com/scikit-learn/scikit-learn/blob/main/sklearn/datasets/data/iris.csv)，参阅 [UCI Iris](https://doi.org/10.24432/C56C76)。
