# 汽车行业法规检索桌面版

双击 `汽车法规检索.exe` 打开 Windows 桌面程序；EXE、`法规检索桌面版.ps1`、`cloud-config.json` 、`sources.json` 和 `catalog-snapshot.json.gz` 必须放在同一文件夹。可按国家、车型、主题、法规编号和名称筛选。“阅读原文”与双击行会在桌面软件内打开原文。eCFR 条目由官方 XML 原文生成可滚动的文字阅读视图；其他官方网页与 PDF 使用内嵌 WebView2 阅读窗。“下载/导出”可将公开 PDF 或 eCFR 原文保存到用户指定的位置。启动时先载入约 347 KB 的压缩目录索引，主界面立即可用；云端目录在后台更新，失败时继续使用内置索引。程序不预存法规全文；WebView2 组件首次使用时从微软 NuGet 下载并校验。

本地重建 EXE：`powershell -NoProfile -ExecutionPolicy Bypass -File .\构建EXE.ps1`。GitHub Actions 的 **Build Windows desktop application** 工作流也会生成可下载的 Windows 压缩包。

客户端通过 `cloud-config.json` 中的 `catalogUrls` 分批读取 GitHub 云端分片。当前云端目录有 8209 条按国家、编号和原文地址去重的云端原文链接，共 39 个分片；本地快照实测 8151 条可阅读原文、46 条官方在线预览。桌面端遇网络波动时可能只加载部分分片，状态栏会提示并可刷新。新增 19 份美国交通及环保机构最终规则 PDF 已逐条核验文件签名。新补充的美国 NHTSA 第 49 篇第 V 章 914 条均已核验官方 XML 正文；其中大部分与原目录重叠，去重后净增 123 条。欧亚经济委员会的 55 份轮式车辆、电子车辆护照及汽车燃料相关 PDF 经过文件签名核验；这些是联盟共同文件，不能当作俄罗斯本国法规。联合国官方文件系统的 29 份较新增编、68 份旧版增编车辆技术法规 PDF 和 71 份正式修订 PDF 经过文件签名核验，修订文件单独分类。中国现已加入 33 条经官方网页正文核验的交通安全、生产准入、燃料经济性、道路运输、车辆维修等法规，以及 1 份新能源汽车动力性技术要求 PDF 和 29 份生态环境部公开的汽车、混动、商用车、摩托车排放标准 PDF 和 4 份车辆噪声标准 PDF；另列 46 项已核验或已标注的国家标准官方在线预览入口，其中新核验了 33 项汽车相关标准的阅读页，未计入核验全文；原有 8 条 GB 标准只有目录详情，因此不计为可阅读全文。其他主要来源包括美国《联邦公报》历史最终规则 PDF、巴西 CONTRAN 官方决议 PDF、澳大利亚 ADR 全文及联邦机动车法规 PDF、日本 e-Gov 的 203 条已核验 XML 法令全文、德国联邦机动车法规 PDF、加拿大司法部法规全文、西班牙 BOE 的 285 条已核验整合法规全文、欧盟 Cellar 法规英文全文、印度 ARAI 已发布 AIS 标准 PDF、越南车辆登记局 PDF 与南非道路交通法规 PDF。桌面默认不显示标准题录、搜索页和已识别的官方目录页。历史规则及旧版 ADR 可能已修订，不能直接当作现行条款。俄罗斯本国、非洲和其他国家覆盖仍远不完整，也远未达到 5 万条目标。

目录记录的 `kind` 为 `pdf` 时，来源指向官方公开 PDF；`page` 指向官方网页。旧版标准题录分片仍在仓库供来源追溯，但桌面配置不加载。付费标准全文不能复制到公开仓库。法规现行状态和适用范围以官方页面为准。

云端目录：https://github.com/w653268468-byte/automotive-regulations
## 更新官方目录

运行 `node sync_ecfr.mjs` 更新美国《联邦法规汇编》第 49 篇第 V 章的汽车相关条款；运行 `node sync_epa.mjs` 更新第 40 篇的排放、燃油经济性条款。两个脚本都从 eCFR 官方 API 获取目录并按编号去重。车型字段用于检索，不构成具体车型适用性判断；阅读原文时须核对适用范围与生效日期。

运行 `node sync_fmcsa.mjs`、`node sync_ecfr_extended.mjs` 和 `node sync_federal_register.mjs` 可更新美国商用车、道路危险品、排放与能耗以及历史最终规则的云端分片。上传新分片并更新 `cloud-config.json` 后，客户端刷新即可读取。

运行 `node sync_brazil_contran.mjs`、`node sync_australia_adr.mjs` 和 `node sync_saudi_technical.mjs` 可更新相应官方公开原文链接。

运行 `node sync_japan_elaws.mjs` 和 `node sync_canada_laws.mjs` 可从两国官方全文目录更新对应分片。

运行 `node sync_spain_boe.mjs` 可从西班牙 BOE 官方整合法规接口更新目录。日本 e-Gov 的 203 条 XML 原文已用 `pwsh -File verify_japan_elaws.ps1` 逐条验证通过。
运行 `node verify_spain_boe.mjs` 可逐条核验西班牙 BOE 整合全文页面。

运行 `node sync_eu_cellar.mjs` 可从欧盟委员会汽车法规清单解析法规，并逐条向欧盟出版局 Cellar 核验 XHTML 全文；无法获取全文的候选文件不会收录。
运行 `node sync_eu_eurovoc.mjs` 可检索欧盟出版局 EuroVoc“机动车”主题，并逐条验证法规或指令的 XHTML 正文及标题相关性。
运行 `node sync_south_africa_traffic.mjs` 可从南非政府检索道路交通法规，核验公报 PDF，并将同一法规页面的多个附件合并为一条记录；桌面阅读器可切换附件。
运行 `pwsh -NoProfile -File sync_india_ais.ps1` 可从印度 ARAI 已发布 AIS 标准目录读取官方 PDF，按标准编号和部分选择一个版本，排除目录与附表，并逐条验证 PDF。
运行 `node sync_eu_transport.mjs` 可检索欧盟出版局的轮胎、道路安全、道路运输和车辆登记主题，并逐条核验英文 XHTML 正文与标题相关性。
运行 `node sync_vietnam_register.mjs` 可从越南车辆登记局官方法规列表筛选机动车文件，逐条核验其 PDF；无可验证 PDF 的条目不会加入桌面目录。
运行 `node sync_ecfr_fuels.mjs` 可从美国 eCFR 获取车辆燃料、燃料添加剂及清洁燃料车辆相关章节，并以官方整章 XML 核验每条编纂条款的正文存在。
运行 `node sync_australia_federal.mjs` 可从澳大利亚联邦法规登记册公开 API 检索机动车法规，排除已有 ADR，并逐条验证法规 PDF 的文件签名。澳大利亚 API 的下载响应使用附件方式，桌面阅读器仅在阅读期间使用临时 PDF，关闭后删除；法规库本身仍存于云端。
运行 `node sync_germany_laws.mjs` 可从德国联邦司法部的每日 XML 目录筛选机动车法规，并逐条核验官方整合 PDF。德国目录页使用 ISO-8859-1 编码，下载文件名需按该编码解析。
运行 `node sync_nhtsa.mjs` 可更新美国 NHTSA 第 49 篇第 V 章的官方法规条款；`node verify_nhtsa.mjs` 按整章 XML 核验每条正文。`node verify_cloud_catalog.mjs` 与 `powershell -ExecutionPolicy Bypass -STA -File verify_desktop_catalog.ps1` 分别核对云端去重数和桌面实际显示数。
运行 `node sync_eaeu_vehicles.mjs` 可从欧亚经济委员会官方检索轮式车辆、电子车辆护照及汽车燃料相关决定，逐条核验俄文 PDF 文件签名。
运行 `node sync_un_ods.mjs` 可从联合国官方文件系统核验 1958 协定车辆技术法规增编的 PDF 文件签名；题名维护在 `un-regulation-titles.json`。
运行 `node sync_un_amendments.mjs` 可核验上述车辆技术法规的正式修订 PDF。修订文件只包含变更内容，阅读时需结合原法规与后续修订。







