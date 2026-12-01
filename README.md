# 汽车行业法规检索桌面版

双击 `启动桌面版.cmd` 打开 Windows 桌面程序。可按国家、车型、主题、法规编号和名称筛选。阅读、线上文件、官方来源按钮打开官方原文；程序不预存法规全文。

客户端通过 `cloud-config.json` 中的 `catalogUrl` 从 GitHub Contents API 读取云端法规目录。当前配置指向 `w653268468-byte/automotive-regulations`。公开目录有 36 条已核对的起始条目，涉及 17 个国家/地区或国际法规体系。目录将持续扩充，不能代表全球汽车法规已全部收录。

目录记录的 `kind` 为 `pdf` 时，来源指向官方公开 PDF；`page` 指向官方网页。部分标准仅提供题录、购买或受限阅读入口，不能复制付费全文到公开仓库。法规现行状态和适用范围以官方页面为准。

云端目录：https://github.com/w653268468-byte/automotive-regulations
