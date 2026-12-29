# 接口说明文档

> Base URL（业务后端）：`http://127.0.0.1:3000/api`  
> Base URL（AI 服务）：`http://127.0.0.1:8000`  
> Swagger（AI）：`http://127.0.0.1:8000/docs`

---

## 一、通用约定

### 1. 统一返回格式

```json
{
  "code": 0,
  "message": "操作成功",
  "data": {}
}
```

| code | 含义 |
| --- | --- |
| 0 | 成功 |
| 400 | 参数错误 / 业务校验失败 |
| 401 | 未登录或登录失效 |
| 403 | 没有操作权限 |
| 404 | 资源不存在 / 接口不存在 |
| 500 | 服务器异常 |

### 2. 鉴权

除登录接口外，所有业务接口都需要请求头：

```
Authorization: Bearer <token>
```

### 3. 分页参数与返回

请求：`?page=1&pageSize=10`

返回 `data`：

```json
{
  "list": [],
  "total": 100,
  "page": 1,
  "pageSize": 10,
  "totalPages": 10
}
```

### 4. 权限编码

权限校验发生在后端，前端同时根据权限隐藏菜单/按钮。管理员权限为 `*`。

| 模块 | 权限编码 |
| --- | --- |
| 看板 | `dashboard:view` |
| 员工 | `employee:view/add/edit/delete` |
| 客户 | `customer:view/add/edit/delete` |
| 供应商 | `supplier:view/add/edit/delete` |
| 商品 | `product:view/add/edit/delete` |
| 分类 | `category:manage` |
| 库存 | `stock:view`、`stock:adjust` |
| 入库 | `inbound:view/add/void` |
| 出库 | `outbound:view/add/void` |
| 订单 | `order:view/add/edit/void` |
| 用户 | `user:view/add/edit/delete` |
| 日志 | `log:view` |
| AI | `ai:use` |

---

## 二、登录认证

### 2.1 登录

`POST /auth/login`

```json
{
  "username": "admin",
  "password": "123456"
}
```

返回：

```json
{
  "code": 0,
  "message": "登录成功",
  "data": {
    "token": "eyJhbGciOi...",
    "user": {
      "id": 1,
      "username": "admin",
      "real_name": "系统管理员",
      "role_code": "admin",
      "role_name": "管理员",
      "phone": "13800000001",
      "email": "admin@erp.com",
      "permissions": ["*"]
    }
  }
}
```

### 2.2 退出登录

`POST /auth/logout`（需登录，记录操作日志）

### 2.3 获取当前用户

`GET /auth/profile`

### 2.4 修改个人资料

`PUT /auth/profile`

```json
{ "real_name": "张三", "phone": "13800000000", "email": "a@b.com" }
```

### 2.5 修改密码

`PUT /auth/password`

```json
{ "oldPassword": "123456", "newPassword": "654321" }
```

---

## 三、用户管理

| 方法 | 地址 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/users` | `user:view` | 分页查询 |
| POST | `/users` | `user:add` | 新增 |
| PUT | `/users/:id` | `user:edit` | 编辑 / 重置密码 |
| DELETE | `/users/:id` | `user:delete` | 删除 |

查询参数：`page`、`pageSize`、`keyword`（账号/姓名/手机号）、`roleId`、`status`（1/0）。

新增 / 编辑请求体：

```json
{
  "username": "sales01",
  "password": "123456",
  "real_name": "销售一号",
  "phone": "13900000000",
  "email": "sales01@erp.com",
  "role_id": 2,
  "status": 1
}
```

> 编辑时 `password` 留空表示不修改密码；`username` 不允许修改；不能删除自己或最后一个管理员。

---

## 四、角色权限

| 方法 | 地址 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/roles` | 登录 | 角色列表（含用户数、权限） |
| GET | `/roles/permissions` | 登录 | 权限字典（分组） |
| POST | `/roles` | `user:edit` | 新增角色 |
| PUT | `/roles/:id` | `user:edit` | 修改角色与权限 |
| DELETE | `/roles/:id` | `user:edit` | 删除角色（内置及有用户的角色禁止删除） |

新增 / 修改请求体：

```json
{
  "role_code": "warehouse",
  "role_name": "仓库管理员",
  "permissions": ["dashboard:view", "product:view", "inbound:view", "inbound:add"],
  "remark": "负责出入库"
}
```

> 管理员角色（`role_code=admin`）后端强制拥有 `["*"]`。

---

## 五、员工管理

| 方法 | 地址 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/employees` | `employee:view` | 分页查询 |
| GET | `/employees/positions` | 登录 | 岗位下拉选项 |
| GET | `/employees/:id` | `employee:view` | 详情 |
| POST | `/employees` | `employee:add` | 新增 |
| PUT | `/employees/:id` | `employee:edit` | 编辑 |
| DELETE | `/employees/:id` | `employee:delete` | 删除 |

查询参数：`keyword`、`position`、`status`（在职/离职）、`hireStart`、`hireEnd`（yyyy-MM-dd）。

请求体：

```json
{
  "name": "张伟",
  "position": "销售经理",
  "phone": "13911110001",
  "email": "zhangwei@erp.com",
  "hire_date": "2021-03-01",
  "status": "在职",
  "remark": "负责华东区域"
}
```

---

## 六、客户管理

| 方法 | 地址 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/customers` | `customer:view` | 分页查询 |
| GET | `/customers/:id` | `customer:view` | 详情（含最近 5 条订单） |
| POST | `/customers` | `customer:add` | 新增 |
| PUT | `/customers/:id` | `customer:edit` | 编辑 |
| DELETE | `/customers/:id` | `customer:delete` | 删除（有订单/出库单时禁止） |

查询参数：`keyword`（名称/联系人/电话）、`level`（A/B/C）。

请求体：

```json
{
  "name": "杭州创联科技有限公司",
  "contact": "周经理",
  "phone": "0571-88880001",
  "address": "浙江省杭州市西湖区文三路100号",
  "level": "A",
  "source": "展会",
  "remark": "长期合作客户"
}
```

---

## 七、供应商管理

| 方法 | 地址 | 权限 |
| --- | --- | --- |
| GET | `/suppliers` | `supplier:view` |
| POST | `/suppliers` | `supplier:add` |
| PUT | `/suppliers/:id` | `supplier:edit` |
| DELETE | `/suppliers/:id` | `supplier:delete` |

查询参数：`keyword`（名称/联系人/电话/主营产品）。  
请求体字段：`name`、`contact`、`phone`、`address`、`main_products`、`remark`。

---

## 八、商品分类

| 方法 | 地址 | 权限 |
| --- | --- | --- |
| GET | `/categories` | 登录 |
| POST | `/categories` | `category:manage` |
| PUT | `/categories/:id` | `category:manage` |
| DELETE | `/categories/:id` | `category:manage` |

请求体：`{ "name": "办公文具", "remark": "笔、纸" }`  
> 分类下存在商品时禁止删除。

---

## 九、商品与库存

| 方法 | 地址 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/products` | `product:view` | 分页查询 |
| GET | `/products/:id` | `product:view` | 详情（含最近 10 条流水） |
| POST | `/products` | `product:add` | 新增 |
| PUT | `/products/:id` | `product:edit` | 编辑（库存变化自动写流水） |
| DELETE | `/products/:id` | `product:delete` | 删除（被单据引用时禁止） |
| POST | `/products/:id/adjust-stock` | `stock:adjust` | 库存调整 |

查询参数：`keyword`、`categoryId`、`status`（1/0）、`lowStock=1`（只看预警）。

新增 / 编辑：

```json
{
  "name": "无线鼠标",
  "category_id": 2,
  "spec": "2.4G 静音款",
  "unit": "个",
  "purchase_price": 45,
  "sale_price": 79,
  "stock": 25,
  "warn_stock": 20,
  "status": 1,
  "remark": ""
}
```

库存调整：

```json
{ "changeQty": 10, "remark": "盘点差异" }
```

`changeQty` 为正整数表示增加，负数表示减少，调整后库存不能小于 0。

### 库存流水

`GET /stock/flows`

查询参数：`keyword`（商品名/单号/备注）、`productId`、`flowType`（入库/出库/调整）、`startDate`、`endDate`。

### 库存预警

`GET /stock/warning` → 返回库存 ≤ 预警阈值的上架商品。

---

## 十、入库单

| 方法 | 地址 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/inbound` | `inbound:view` | 分页查询 |
| GET | `/inbound/:id` | `inbound:view` | 详情 |
| POST | `/inbound` | `inbound:add` | 新建（自动增加库存） |
| POST | `/inbound/:id/void` | `inbound:void` | 作废（自动冲回库存） |

查询参数：`keyword`（单号）、`supplierId`、`status`（正常/已作废）、`startDate`、`endDate`。

新建请求体：

```json
{
  "supplierId": 1,
  "remark": "月初备货",
  "items": [
    { "productId": 1, "quantity": 100, "price": 1.5 },
    { "productId": 2, "quantity": 20, "price": 18 }
  ]
}
```

> `price` 可不传，默认取商品采购单价；单号格式 `RK + 时间戳`。

---

## 十一、出库单

| 方法 | 地址 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/outbound` | `outbound:view` | 分页查询 |
| GET | `/outbound/:id` | `outbound:view` | 详情 |
| POST | `/outbound` | `outbound:add` | 新建（校验并扣减库存） |
| POST | `/outbound/:id/void` | `outbound:void` | 作废（自动回补库存） |

查询参数：`keyword`（单号/客户名）、`customerId`、`status`、`startDate`、`endDate`。

新建请求体：

```json
{
  "customerId": 1,
  "remark": "客户日常采购",
  "items": [
    { "productId": 2, "quantity": 5, "price": 26 }
  ]
}
```

库存不足时返回 400，例如：`商品「机械键盘」库存不足，当前库存 8`。

---

## 十二、销售订单

| 方法 | 地址 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/orders` | `order:view` | 分页查询 |
| GET | `/orders/:id` | `order:view` | 详情 |
| GET | `/orders/:id/preview` | `order:view` | 单据预览数据 |
| POST | `/orders` | `order:add` | 新建 |
| PUT | `/orders/:id` | `order:edit` | 编辑（仅待审核） |
| POST | `/orders/:id/status` | `order:edit` / 取消需 `order:void` | 状态流转 |

查询参数：`keyword`（单号/客户名）、`customerId`、`status`、`startDate`、`endDate`。

新建请求体：

```json
{
  "customerId": 1,
  "remark": "月底补货",
  "items": [
    { "productId": 1, "quantity": 100 },
    { "productId": 2, "quantity": 10 }
  ]
}
```

> 单价自动读取商品当前 `sale_price`，前端传价格无效，防止篡改；总金额由后端计算。

状态变更：

```json
{ "status": "已确认" }
```

合法流转：

- 待审核 → 已确认 / 已取消
- 已确认 → 已完成 / 已取消
- 已完成、已取消：最终状态

---

## 十三、数据看板

| 方法 | 地址 | 说明 |
| --- | --- | --- |
| GET | `/dashboard/summary` | 汇总卡片 + 预警列表 + 最近订单 |
| GET | `/dashboard/order-trend?days=7` | 近 N 天订单数量与有效金额（默认 7，最大 30） |
| GET | `/dashboard/sales-rank?limit=5` | 商品销量排行（排除已取消订单） |

`summary` 返回示例：

```json
{
  "customerCount": 6,
  "supplierCount": 4,
  "productCount": 10,
  "todayOrderCount": 2,
  "lowStockCount": 3,
  "monthOrderAmount": 2881,
  "lowStockList": [],
  "recentOrders": []
}
```

---

## 十四、操作日志

`GET /logs`，权限 `log:view`。

查询参数：`keyword`（操作人/动作/URL）、`module`、`startDate`、`endDate`。

日志字段：

| 字段 | 说明 |
| --- | --- |
| username / real_name | 操作人 |
| module | 业务模块 |
| action | 新增 / 修改 / 删除 / 作废 / 状态变更 / 登录 |
| method / url | 请求方法与地址 |
| params | 请求参数（密码已脱敏） |
| ip | 客户端 IP |
| status | 1 成功 / 0 失败 |
| created_at | 操作时间 |

---

## 十五、AI 服务接口

### 15.1 健康检查

`GET /api/ai/health`

```json
{
  "code": 0,
  "data": {
    "database": "ok",
    "llm_enabled": false,
    "llm_model": null
  }
}
```

### 15.2 快捷问题

`GET /api/ai/suggestions`

### 15.3 智能对话

`POST /api/ai/chat`

```json
{
  "message": "本月订单总额是多少？",
  "history": [
    { "role": "user", "content": "你好" },
    { "role": "assistant", "content": "你好，我是 ERP 智能助手" }
  ]
}
```

返回：

```json
{
  "code": 0,
  "data": {
    "answer": "本月有效订单共 7 笔，订单总额为 ¥3,881.00（已排除已取消订单）。",
    "intent": "order_total",
    "source": "rule",
    "data": { "period": "本月", "order_count": 7, "amount": 3881 }
  }
}
```

`source`：`rule`（规则引擎）、`llm`（大模型）、`rule+llm`（规则查询 + 大模型润色）。

### 15.4 智能文本生成

`POST /api/ai/generate`

```json
{
  "type": "customer_script",
  "context": "客户刚采购了办公用品",
  "customerName": "杭州创联科技有限公司"
}
```

`type` 可选：

| type | 含义 |
| --- | --- |
| `customer_script` | 客户回访话术 |
| `inventory_report` | 库存分析报告 |
| `order_remark` | 订单备注 |
| `business_advice` | 业务异常分析与建议 |

返回：

```json
{
  "code": 0,
  "data": {
    "type": "customer_script",
    "title": "客户回访话术",
    "content": "……",
    "source": "llm"
  }
}
```

### 15.5 语音转文字

`POST /api/ai/speech/recognize`（`multipart/form-data`）

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| file | File | 录音文件（mp3/wav 等，≤10MB） |
| language | string | 语言，默认 `zh` |

成功：

```json
{ "code": 0, "data": { "text": "本月订单总额是多少" } }
```

未配置大模型密钥时返回 `501`，前端会提示改用浏览器语音识别。

---

## 十六、cURL 调试示例

```bash
# 登录
curl -X POST http://127.0.0.1:3000/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"username\":\"admin\",\"password\":\"123456\"}"

# 查询商品（Windows CMD 中换行用 ^）
curl "http://127.0.0.1:3000/api/products?page=1&pageSize=10&lowStock=1" ^
  -H "Authorization: Bearer <token>"

# AI 问句
curl -X POST http://127.0.0.1:8000/api/ai/chat ^
  -H "Content-Type: application/json" ^
  -d "{\"message\":\"哪些商品库存不足？\"}"
```