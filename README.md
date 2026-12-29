# 小微企业简易 ERP 管理系统

面向 Web 全栈课程设计的完整项目，采用前后端分离架构：

| 层级 | 技术 | 职责 |
| --- | --- | --- |
| 前端 | Vue 3 + uni-app（Vite） | H5 / 微信小程序 / Android App 一套代码 |
| 业务后端 | Node.js + Express | 用户权限、员工、客户、供应商、商品库存、销售订单、看板、日志 |
| AI 后端 | Python + FastAPI | LLM 对话、自然语言业务查询、智能文本生成、语音转文字 |
| 数据库 | MySQL 8.0 | 全部业务数据持久化 |

项目全部使用课程内技术：Express 直接编写 SQL（mysql2），JWT 鉴权，bcryptjs 密码加密，uni-app 原生组件与 `uni.request`，未引入复杂第三方框架。

---

## 一、目录结构

```
Erp-system/
├── database/                     # 数据库脚本
│   ├── schema.sql                # 建库建表、外键、索引
│   ├── seed.sql                  # 演示数据（用户/商品/订单等）
│   ├── setup-mysql.bat           # 一键重置密码并导入（需管理员）
│   └── reset-and-init-mysql.ps1  # 上述 bat 调用的 PowerShell 脚本
├── server/                       # Express 业务后端（端口 3000）
│   ├── app.js                    # 入口
│   ├── config/                   # 配置与 MySQL 连接池
│   ├── middleware/               # JWT 鉴权、权限、操作日志、异常处理
│   ├── routes/                   # 各业务模块 RESTful 接口
│   ├── constants/permissions.js  # 权限编码字典
│   ├── utils/                    # 统一返回、单号生成、校验
│   └── .env                      # 数据库 / JWT 配置
├── ai-service/                   # FastAPI AI 服务（端口 8000）
│   ├── main.py                   # 接口入口
│   ├── business.py               # 意图识别、业务查询、规则兜底
│   ├── llm.py                    # OpenAI 兼容大模型 / Whisper 调用
│   ├── db.py                     # 只读数据库查询
│   └── .env                      # LLM_API_KEY 等配置
├── frontend/                     # uni-app 前端
│   └── src/
│       ├── pages/                # 25 个页面（登录/看板/各模块/详情/AI）
│       ├── components/           # 弹窗、分页、空状态、语音按钮
│       ├── api/index.js          # 接口统一管理
│       ├── utils/                # 请求、权限、语音、格式化
│       └── pages.json            # 页面与 TabBar 配置
├── docs/API.md                   # 完整接口说明
└── README.md
```

---

## 二、功能清单

### 1. 用户与权限
- 登录 / 退出 / 登录状态校验（JWT）
- 密码 bcrypt 加密存储，支持个人修改密码
- 用户新增、编辑、删除、分页、条件搜索
- 角色管理：管理员、业务操作员、只读查看员，可新增自定义角色
- 细粒度权限：`模块:动作` 编码控制菜单、页面与按钮
- 全局操作日志：自动记录操作人、时间、模块、动作、参数、IP、结果

### 2. 员工管理
- 档案新增 / 编辑 / 删除 / 分页
- 按岗位、在职状态、入职时间范围、关键词筛选
- 员工详情页

### 3. 客户管理
- 档案新增 / 编辑 / 删除 / 分页
- 客户等级、关键词筛选
- 客户详情页（含最近订单）

### 4. 供应商管理（加分项）
- 档案新增 / 编辑 / 删除 / 分页 / 搜索

### 5. 商品与库存
- 商品档案 CRUD、分类 CRUD
- 入库单：新建 → 自动增加库存 → 流水；列表 / 详情 / 作废（自动冲回）
- 出库单：库存校验 → 自动扣减 → 流水；列表 / 详情 / 作废（自动回补）
- 库存流水：入库 / 出库 / 调整全程可追溯
- 库存预警：库存 ≤ 阈值时工作台提醒
- 库存调整与库存查询（名称、分类筛选）

### 6. 销售订单
- 新建订单自动读取销售单价并计算单品金额与总金额
- 编辑、状态流转（待审核 → 已确认 → 已完成；待审核/已确认 → 已取消）
- 列表、详情、时间/客户/状态筛选
- 单据预览与浏览器打印 / 另存 PDF（加分项）

### 7. 数据看板
- 客户、供应商、商品、今日订单、预警商品汇总卡片
- 近 7 天订单趋势柱状图（纯 CSS，无图表库）
- 商品销量排行 TOP5

### 8. LLM 智能辅助
- FastAPI 提供对话、业务查询、文本生成、语音识别接口
- 前端对话面板、快捷问题、四种文本生成
- 语音转文字：H5 浏览器语音识别 + 小程序录音上传 Whisper 兜底
- 自然语言业务查询：意图识别 → 安全参数化 SQL → 结果回答
- 智能生成：客户回访话术、库存分析报告、订单备注、异常建议
- 未配置 `LLM_API_KEY` 时自动使用内置规则引擎，答辩演示不受影响

---

## 三、权限矩阵

| 功能 | 管理员 | 业务操作员 | 只读查看员 |
| --- | :---: | :---: | :---: |
| 看板 / 查询类页面 | ✅ | ✅ | ✅ |
| 员工新增/编辑/删除 | ✅ | ❌ | ❌ |
| 客户/供应商新增/编辑 | ✅ | ✅ | ❌ |
| 客户/供应商删除 | ✅ | ❌ | ❌ |
| 商品新增/编辑 | ✅ | ✅ | ❌ |
| 商品删除、库存调整 | ✅ | ❌ | ❌ |
| 商品分类管理 | ✅ | ✅ | ❌ |
| 新建入库/出库单 | ✅ | ✅ | ❌ |
| 作废入库/出库单 | ✅ | ❌ | ❌ |
| 新建/编辑销售订单、审核、完成 | ✅ | ✅ | ❌ |
| 取消销售订单 | ✅ | ❌ | ❌ |
| 用户/角色管理、操作日志 | ✅ | ❌ | ❌ |
| 智能助手 | ✅ | ✅ | ✅ |

> 权限编码保存在 `sys_role.permissions`（JSON 数组），登录后下发到前端；后端每个接口再次校验，前后端双重控制。

---

## 四、快速启动

### 1. 初始化 MySQL（首次运行）

项目已提供一键脚本，**会重置 root 密码为 `123456` 并导入数据库**，不会删除你已有的其他数据库：

1. 打开 `database/` 目录；
2. **双击 `setup-mysql.bat`**；
3. 在 Windows UAC 弹窗中点击“是”；
4. 等待窗口提示 `SUCCESS`，按回车关闭。

日志会在 `database/mysql-setup.log`。

> 如果你不想重置密码：手动在 Navicat / MySQL 中执行 `database/schema.sql` 和 `database/seed.sql`，然后修改 `server/.env`、`ai-service/.env` 中的 `DB_PASSWORD`。

### 2. 启动 Express 业务后端

```bash
cd server
npm install
npm start
```

- 地址：http://127.0.0.1:3000
- 健康检查：http://127.0.0.1:3000/api/health

### 3. 启动 FastAPI AI 服务

```bash
cd ai-service
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```

- 健康检查：http://127.0.0.1:8000/api/ai/health
- Swagger 文档：http://127.0.0.1:8000/docs
- 未填 `LLM_API_KEY` 时自动使用规则引擎。

### 4. 启动前端 H5

```bash
cd frontend
npm install
npm run dev:h5
```

浏览器打开终端提示的地址（默认 http://localhost:5173）。

### 5. 微信小程序 / App

```bash
# 微信小程序：编译后用微信开发者工具导入 dist/dev/mp-weixin
npm run dev:mp-weixin

# App：使用 HBuilderX 导入 frontend 目录后运行到手机/模拟器
npm run dev:app
```

多端注意事项：
- 小程序需在【详情 → 本地设置】勾选“不校验合法域名”，否则 `127.0.0.1` 请求会被拦截；
- 真机调试时，把 `frontend/src/utils/config.js` 中的地址改为电脑局域网 IP，或新增 `frontend/.env.development`：
  ```
  VITE_API_BASE=http://192.168.1.100:3000/api
  VITE_AI_BASE=http://192.168.1.100:8000
  ```
- 麦克风权限：小程序已在 `manifest.json` 声明 `scope.record`；App 已声明 `RECORD_AUDIO`；H5 首次使用需在浏览器允许麦克风。

---

## 五、演示账号

| 账号 | 密码 | 角色 | 说明 |
| --- | --- | --- | --- |
| `admin` | `123456` | 管理员 | 全部权限 |
| `operator` | `123456` | 业务操作员 | 日常业务录入 |
| `viewer` | `123456` | 只读查看员 | 只能查看 |

> 登录页提供演示账号卡片，点击可自动填充。

---

## 六、AI 模块配置

`ai-service/.env`：

```ini
# DeepSeek（OpenAI 兼容接口）；也可换成通义千问、OpenAI 等兼容服务
LLM_API_KEY=你的密钥
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_MODEL=deepseek-chat

# 语音识别模型（OpenAI Whisper 兼容接口）
STT_MODEL=whisper-1
```

- **对话 / 业务查询**：识别意图后执行预定义安全 SQL，不会执行用户输入的任意 SQL，避免注入；
- **大模型增强**：配置密钥后，数据结果交给 LLM 润色；调用失败自动回退到规则模板；
- **语音方案**：
  - H5：优先使用浏览器 Web Speech API（Chrome / Edge，本地或 HTTPS 环境）；
  - 微信小程序 / App / 不支持的浏览器：录音上传到 FastAPI，由 Whisper 识别；
  - 未配置密钥时，语音上传接口返回明确提示，不影响文字提问。

---

## 七、核心业务规则

1. **入库**：创建入库单时在事务中写主表、明细、增加库存、写流水；作废时反向冲回，库存不足则拒绝作废。
2. **出库**：先校验库存再扣减，库存不足直接返回错误；作废时回补库存。
3. **库存调整**：只能通过“调整”入口或编辑商品修改，系统自动写库存流水。
4. **销售订单**：价格以数据库中的商品销售价为准，防止前端篡改；订单本身不直接扣库存，出库单才扣库存。
5. **状态机**：待审核 → 已确认 → 已完成；待审核/已确认 → 已取消；已完成、已取消不可再变更。
6. **删除保护**：客户有订单、供应商有入库单、商品被单据引用、分类下有商品、角色下有用户时均禁止删除，保证历史数据可追溯。
7. **操作日志**：所有 POST/PUT/DELETE 写操作自动记录，密码字段脱敏。

---

## 八、统一接口约定

所有接口返回统一结构：

```json
{ "code": 0, "message": "操作成功", "data": {} }
```

- `code = 0` 表示成功；`400/401/403/404/500` 表示失败；
- 分页数据：`{ list, total, page, pageSize, totalPages }`；
- 请求头：`Authorization: Bearer <token>`。

完整接口说明见 [docs/API.md](docs/API.md)。

---

## 九、分阶段交付对应关系

| 阶段 | 交付内容 | 代码位置 |
| --- | --- | --- |
| 1. 数据库设计 | 15 张表、外键、索引、演示数据 | `database/` |
| 2. 基础 CRUD + 页面 | 员工/客户/供应商/用户/商品/分类 | `server/routes/`、`frontend/src/pages/` |
| 3. 权限模块 | JWT、角色、按钮级权限、操作日志 | `server/middleware/`、`pages/system/` |
| 4. 库存订单业务 | 入库/出库/流水/预警/订单状态机 | `routes/inbound|outbound|orders.js` |
| 5. 看板统计 | 汇总卡片、趋势图、销量排行 | `routes/dashboard.js`、`pages/index/` |
| 6. LLM + 语音 | 对话、业务查询、文本生成、语音识别 | `ai-service/`、`pages/ai/chat.vue` |

---

## 十、常见问题

**Q1：后端启动报 MySQL 连接失败？**
检查 MySQL 服务是否启动、`server/.env` 密码是否正确、是否执行过 `schema.sql`。

**Q2：前端提示“网络异常”？**
确认 Express 已启动且端口为 3000；小程序真机需改用局域网 IP。

**Q3：AI 页面提示不可用？**
FastAPI 未启动或端口不是 8000；先访问 http://127.0.0.1:8000/api/ai/health。

**Q4：语音识别不可用？**
H5 请使用 Chrome/Edge 并允许麦克风；小程序/App 需要配置 `LLM_API_KEY` 使用 Whisper；无网络时请使用文字输入。

**Q5：忘记数据库密码？**
重新双击 `database/setup-mysql.bat` 即可重置为 `123456` 并重新导入演示数据（会覆盖 `erp_system` 数据，不影响其他库）。

---

## 十一、说明

- 本项目为课程设计用途，JWT 密钥、数据库密码均放在 `.env`，提交前可按需修改；
- 密码使用 bcrypt 加盐哈希，数据库中不保存明文；
- 所有 SQL 使用参数化查询，避免 SQL 注入；
- 库存、订单关键操作使用数据库事务与行锁（`FOR UPDATE`），保证并发下数据一致。