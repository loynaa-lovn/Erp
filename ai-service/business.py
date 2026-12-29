"""
ERP 业务分析核心：
1. 识别用户问题意图
2. 执行预定义的安全 SQL 查询（不执行用户输入的任意 SQL，避免注入）
3. 结合大模型生成自然语言回答，未配置大模型时使用规则模板兜底
"""
import json
import re
from datetime import datetime

from db import fetch_all, fetch_one
from llm import LLMError, chat_completion
from config import llm_enabled

MONEY = lambda v: f"¥{float(v or 0):,.2f}"  # noqa: E731

# ---------------------------------------------------------------
# 一、基础数据查询（全部为只读、参数化 SQL）
# ---------------------------------------------------------------

def get_summary_counts() -> dict:
    return fetch_one(
        """SELECT
             (SELECT COUNT(*) FROM crm_customer) AS customer_count,
             (SELECT COUNT(*) FROM scm_supplier) AS supplier_count,
             (SELECT COUNT(*) FROM goods_product) AS product_count,
             (SELECT COUNT(*) FROM goods_product WHERE stock <= warn_stock AND status = 1) AS low_stock_count,
             (SELECT COUNT(*) FROM sales_order WHERE created_at >= CURDATE()) AS today_order_count
        """
    )


def get_order_total(period: str = "month") -> dict:
    """统计订单金额：today/week/month/year"""
    conditions = {
        "today": "created_at >= CURDATE()",
        "week": "created_at >= DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)",
        "month": "created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')",
        "year": "created_at >= DATE_FORMAT(CURDATE(), '%Y-01-01')",
    }
    label = {"today": "今日", "week": "本周", "month": "本月", "year": "今年"}.get(period, "本月")
    cond = conditions.get(period, conditions["month"])
    row = fetch_one(
        f"""SELECT COUNT(*) AS order_count, IFNULL(SUM(total_amount), 0) AS amount
              FROM sales_order
             WHERE status <> '已取消' AND {cond}"""
    )
    return {"period": label, **row}


def get_low_stock(limit: int = 10) -> list:
    return fetch_all(
        """SELECT p.name, p.spec, p.stock, p.warn_stock, c.name AS category_name
             FROM goods_product p JOIN goods_category c ON p.category_id = c.id
            WHERE p.stock <= p.warn_stock AND p.status = 1
            ORDER BY p.stock ASC LIMIT %s""",
        (limit,),
    )


def get_sales_rank(limit: int = 5) -> list:
    return fetch_all(
        """SELECT p.name, p.spec, SUM(it.quantity) AS total_qty, SUM(it.amount) AS total_amount
             FROM sales_order_item it
             JOIN sales_order o ON it.order_id = o.id
             JOIN goods_product p ON it.product_id = p.id
            WHERE o.status <> '已取消'
            GROUP BY p.id, p.name, p.spec
            ORDER BY total_qty DESC LIMIT %s""",
        (limit,),
    )


def get_pending_orders(limit: int = 5) -> list:
    return fetch_all(
        """SELECT o.order_no, o.total_amount, o.created_at, c.name AS customer_name
             FROM sales_order o JOIN crm_customer c ON o.customer_id = c.id
            WHERE o.status = '待审核' ORDER BY o.id DESC LIMIT %s""",
        (limit,),
    )


def get_inventory_summary() -> dict:
    return fetch_one(
        """SELECT COUNT(*) AS product_count,
                  IFNULL(SUM(stock), 0) AS total_stock,
                  IFNULL(SUM(stock * purchase_price), 0) AS stock_value
             FROM goods_product"""
    )


def get_customer_levels() -> list:
    return fetch_all(
        """SELECT level, COUNT(*) AS total FROM crm_customer GROUP BY level ORDER BY level"""
    )


def build_snapshot() -> dict:
    """为通用问答提供实时业务快照，让大模型基于真实数据回答"""
    counts = get_summary_counts()
    month = get_order_total("month")
    return {
        **counts,
        "month_order_amount": float(month["amount"]),
        "month_order_count": month["order_count"],
        "low_stock_products": [
            {"name": r["name"], "stock": r["stock"], "warn": r["warn_stock"]}
            for r in get_low_stock(5)
        ],
        "top_products": [
            {"name": r["name"], "qty": int(r["total_qty"])}
            for r in get_sales_rank(3)
        ],
        "pending_order_count": len(get_pending_orders(50)),
    }


# ---------------------------------------------------------------
# 二、意图识别：关键词规则（无需大模型也能稳定工作）
# ---------------------------------------------------------------

def detect_intent(text: str):
    """返回 (意图, 子参数)"""
    t = re.sub(r"\s+", "", text or "")

    rules = [
        (r"库存不足|库存预警|缺货|低库存|库存低|库存紧张", "low_stock", None),
        (r"销量排行|销量排名|销售排行|卖得最好|热销|畅销", "sales_rank", None),
        (r"库存总价值|库存金额|库存价值|库存总量|库存汇总", "inventory_summary", None),
        (r"待审核|待处理订单|未审核", "pending_orders", None),
        (r"今日|今天", "order_total", "today"),
        (r"本周|这周", "order_total", "week"),
        (r"本年|今年", "order_total", "year"),
        (r"本月|这个月|当月|订单总额|销售额|营业额", "order_total", "month"),
        (r"客户等级|客户分布", "customer_levels", None),
        (r"客户.*(数量|多少|几个|总数)|多少.*客户", "customer_count", None),
        (r"供应商.*(数量|多少|几个|总数)|多少.*供应商", "supplier_count", None),
        (r"商品.*(数量|多少|几个|总数)|多少.*商品|商品种类", "product_count", None),
        (r"回访话术|话术", "customer_script", None),
        (r"库存分析|分析报告|库存报告", "inventory_report", None),
        (r"订单备注|写备注|备注内容", "order_remark", None),
        (r"建议|异常|风险|经营分析", "business_advice", None),
        (r"怎么|如何|流程|操作|步骤|权限|角色|状态|登录|密码|语音|使用", "knowledge", None),
    ]
    for pattern, intent, arg in rules:
        if re.search(pattern, t):
            return intent, arg
    return "general", None


# ---------------------------------------------------------------
# 三、规则模板回答（未配置大模型或大模型调用失败时使用）
# ---------------------------------------------------------------

def rule_answer(intent: str, arg) -> dict:
    if intent == "low_stock":
        rows = get_low_stock(10)
        count = get_summary_counts()["low_stock_count"]
        if not rows:
            return {"answer": "当前所有商品库存都高于预警阈值，暂无库存预警。", "data": []}
        lines = [f"当前共有 {count} 个商品库存低于预警阈值："]
        for i, r in enumerate(rows, 1):
            lines.append(f"{i}. {r['name']}（{r['spec'] or '无规格'}）：库存 {r['stock']}，预警阈值 {r['warn_stock']}")
        lines.append("建议尽快安排采购入库，避免影响销售。")
        return {"answer": "\n".join(lines), "data": rows}

    if intent == "sales_rank":
        rows = get_sales_rank(5)
        if not rows:
            return {"answer": "暂无有效订单销量数据。", "data": []}
        lines = ["按有效订单统计，商品销量排行如下："]
        for i, r in enumerate(rows, 1):
            lines.append(f"{i}. {r['name']}：销量 {int(r['total_qty'])}，销售额 {MONEY(r['total_amount'])}")
        return {"answer": "\n".join(lines), "data": rows}

    if intent == "order_total":
        row = get_order_total(arg or "month")
        return {
            "answer": f"{row['period']}有效订单共 {row['order_count']} 笔，订单总额为 {MONEY(row['amount'])}（已排除已取消订单）。",
            "data": row,
        }

    if intent == "inventory_summary":
        row = get_inventory_summary()
        return {
            "answer": (
                f"当前共有 {row['product_count']} 个商品，库存总量 {int(row['total_stock'])} 件，"
                f"按采购单价估算库存总价值约 {MONEY(row['stock_value'])}。"
            ),
            "data": row,
        }

    if intent == "pending_orders":
        rows = get_pending_orders(5)
        if not rows:
            return {"answer": "当前没有待审核的订单。", "data": []}
        lines = [f"当前共有 {len(get_pending_orders(50))} 笔待审核订单，最近的订单为："]
        for r in rows:
            lines.append(f"- {r['order_no']}｜{r['customer_name']}｜{MONEY(r['total_amount'])}")
        lines.append("请及时在「销售订单」页面审核处理。")
        return {"answer": "\n".join(lines), "data": rows}

    if intent == "customer_count":
        row = get_summary_counts()
        return {"answer": f"系统当前共有 {row['customer_count']} 个客户。", "data": row}

    if intent == "supplier_count":
        row = get_summary_counts()
        return {"answer": f"系统当前共有 {row['supplier_count']} 个供应商。", "data": row}

    if intent == "product_count":
        row = get_summary_counts()
        return {"answer": f"系统当前共有 {row['product_count']} 个商品，其中 {row['low_stock_count']} 个库存低于预警阈值。", "data": row}

    if intent == "customer_levels":
        rows = get_customer_levels()
        text = "，".join([f"{r['level']} 级客户 {r['total']} 个" for r in rows])
        return {"answer": f"客户等级分布：{text}。", "data": rows}

    if intent == "inventory_report":
        return {"answer": build_inventory_report_text(), "data": get_low_stock(10)}

    if intent == "customer_script":
        return {"answer": build_customer_script_text(), "data": None}

    if intent == "order_remark":
        return {
            "answer": "订单备注建议：客户要求尽快安排发货，货物请仔细核对规格与数量，出库前电话确认收货时间。",
            "data": None,
        }

    if intent == "business_advice":
        return {"answer": build_business_advice_text(), "data": None}

    if intent == "knowledge":
        return {"answer": knowledge_faq(""), "data": None}

    return {"answer": knowledge_faq(""), "data": None}


def build_inventory_report_text() -> str:
    summary = get_inventory_summary()
    low = get_low_stock(10)
    lines = [
        "【库存分析报告】",
        f"商品总数：{summary['product_count']} 个；库存总量：{int(summary['total_stock'])} 件；"
        f"库存总价值（按采购价）：{MONEY(summary['stock_value'])}。",
    ]
    if low:
        lines.append(f"预警商品：{len(low)} 个，具体如下：")
        for r in low:
            lines.append(f"- {r['name']}：库存 {r['stock']}，预警阈值 {r['warn_stock']}")
        lines.append("建议：优先对库存低于阈值且销量较好的商品补货，避免断货损失订单。")
    else:
        lines.append("当前没有库存预警商品，库存结构较为健康。")
    return "\n".join(lines)


def build_customer_script_text() -> str:
    customer = fetch_one("SELECT name, contact, level FROM crm_customer ORDER BY id LIMIT 1")
    name = customer["name"] if customer else "贵公司"
    contact = (customer["contact"] if customer else "") or "您好"
    return (
        f"{contact}，您好！我是小微企业ERP系统的客户顾问。"
        f"想回访一下 {name} 最近的使用情况：近期采购的办公用品是否满足需求？"
        "如果有补货计划或对账问题，随时告诉我，我们会第一时间为您安排。"
    )


def build_business_advice_text() -> str:
    low = get_low_stock(5)
    pending = get_pending_orders(50)
    lines = ["【经营异常分析与建议】"]
    if low:
        lines.append(f"1. 库存风险：{len(low)} 个商品低于预警阈值，建议优先补货：" +
                     "、".join([f"{r['name']}({r['stock']})" for r in low]))
    else:
        lines.append("1. 库存风险：当前无低库存商品。")
    if pending:
        lines.append(f"2. 订单处理：有 {len(pending)} 笔订单待审核，建议今日内完成审核，避免客户等待过久。")
    else:
        lines.append("2. 订单处理：暂无待审核订单。")
    lines.append("3. 销售建议：结合销量排行，对畅销商品保持安全库存，对滞销商品可考虑促销清理。")
    return "\n".join(lines)


# ---------------------------------------------------------------
# 四、业务知识库（无大模型时的 FAQ 兜底）
# ---------------------------------------------------------------

FAQ = [
    (r"入库", "入库流程：进入「库存管理 → 入库单」→ 点击新建入库单 → 选择供应商 → 添加商品与数量 → 提交。提交后系统会自动增加商品库存，并写入库存流水。作废入库单会自动冲回库存。"),
    (r"出库", "出库流程：进入「库存管理 → 出库单」→ 选择客户 → 添加商品与数量 → 提交。系统会先校验库存是否充足，再扣减库存并生成流水。作废出库单会自动回补库存。"),
    (r"订单|状态", "销售订单状态流转：新建后为「待审核」→ 审核通过变为「已确认」→ 完成发货后变为「已完成」；待审核或已确认的订单可以取消为「已取消」。已完成和已取消是最终状态。"),
    (r"权限|角色", "系统内置三种角色：管理员拥有全部权限；业务操作员可录入和维护日常业务数据；只读查看员只能查看，不能新增、修改、删除。菜单和按钮会根据角色权限自动显示或隐藏。"),
    (r"预警|阈值", "库存预警规则：当商品库存小于或等于预警阈值时，首页看板会提示预警数量，并可通过「库存查询」筛选低库存商品。"),
    (r"密码|登录", "修改密码：进入「我的 → 修改密码」，输入原密码和新密码即可。密码使用 bcrypt 加密存储，管理员重置密码后也需重新登录。"),
    (r"语音|麦克风", "语音输入：在智能助手对话页点击麦克风按钮，浏览器会请求麦克风权限。H5 端优先使用浏览器语音识别；小程序端会录音并上传到 FastAPI 服务进行识别。识别结果可自动填入问题或表单备注。"),
    (r"订单|金额", "新建销售订单时，系统会自动读取商品销售单价并计算单品金额与订单总金额，无需手工计算。"),
]

GENERAL_HELP = (
    "我是 ERP 智能业务助手，可以帮你：\n"
    "1. 查询业务数据，例如「本月订单总额」「哪些商品库存不足」「商品销量排行」；\n"
    "2. 生成客户回访话术、库存分析报告、订单备注；\n"
    "3. 分析库存与订单异常并给出建议；\n"
    "4. 解答 ERP 系统操作流程问题。\n"
    "你可以直接输入问题，也可以点击麦克风语音提问。"
)


def knowledge_faq(text: str) -> str:
    for pattern, answer in FAQ:
        if re.search(pattern, text or ""):
            return answer
    return GENERAL_HELP


# ---------------------------------------------------------------
# 五、大模型增强回答
# ---------------------------------------------------------------

SYSTEM_PROMPT = """你是「小微企业简易ERP管理系统」的智能业务助手，回答必须使用简体中文。
你可以基于系统提供的实时业务快照回答数据问题，但不要编造快照中不存在的数据。
如果用户询问具体单据明细，请引导其到对应页面查看。
回答要简洁、分点、可执行；涉及金额时保留两位小数。"""


def llm_answer(question: str, history: list | None = None) -> str:
    """通用问答：把实时业务快照注入系统提示词"""
    snapshot = build_snapshot()
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT + "\n当前业务数据快照（JSON）：\n" + json.dumps(snapshot, ensure_ascii=False, default=str)},
    ]
    for item in (history or [])[-6:]:
        role = item.get("role")
        content = item.get("content")
        if role in ("user", "assistant") and content:
            messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": question})
    return chat_completion(messages, temperature=0.3, max_tokens=800)


def llm_polish(question: str, data: dict, draft: str) -> str:
    """让大模型把规则查询结果整理成更自然的回答，数据以查询结果为准"""
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT + "\n下面给你的是数据库真实查询结果，请严格基于它回答，不要修改数字。"},
        {"role": "user", "content": f"用户问题：{question}\n数据库查询结果：{json.dumps(data, ensure_ascii=False, default=str)}\n请用简洁中文回答，必要时分点。"},
    ]
    return chat_completion(messages, temperature=0.2, max_tokens=500)


def chat(question: str, history: list | None = None) -> dict:
    """智能对话主入口：规则识别意图 → 查询数据库 → （可选）大模型润色"""
    question = (question or "").strip()
    intent, arg = detect_intent(question)
    source = "rule"

    if intent in ("general", "knowledge") and llm_enabled():
        try:
            return {"answer": llm_answer(question, history), "intent": intent, "source": "llm", "data": None}
        except LLMError:
            return {"answer": knowledge_faq(question), "intent": intent, "source": "rule", "data": None}

    if intent == "knowledge":
        # 知识库问答直接使用原问题匹配 FAQ
        return {"answer": knowledge_faq(question), "intent": intent, "source": "rule", "data": None}

    result = rule_answer(intent, arg)
    answer = result["answer"]

    # 数据类问题：用大模型做自然语言润色（失败则保留模板答案）
    if intent not in ("general", "knowledge", "customer_script", "order_remark", "inventory_report", "business_advice") and llm_enabled():
        try:
            draft = {"查询意图": intent, "查询结果": result.get("data")}
            answer = llm_polish(question, draft, answer)
            source = "rule+llm"
        except LLMError:
            source = "rule"

    return {"answer": answer, "intent": intent, "source": source, "data": result.get("data")}


# ---------------------------------------------------------------
# 六、智能文本生成
# ---------------------------------------------------------------

GENERATE_TYPES = {
    "customer_script": "客户回访话术",
    "inventory_report": "库存分析报告",
    "order_remark": "订单备注",
    "business_advice": "业务异常分析与建议",
}


def generate_text(gen_type: str, context: str = "", customer_name: str = "") -> dict:
    """智能文本生成：优先大模型，失败时使用规则模板"""
    if gen_type not in GENERATE_TYPES:
        raise ValueError("不支持的生成类型")

    title = GENERATE_TYPES[gen_type]
    snapshot = build_snapshot()
    prompt_map = {
        "customer_script": f"请为客户「{customer_name or '系统客户'}」生成一段自然、礼貌的电话回访话术，"
                           f"结合客户等级和近期采购情况，控制在150字以内。补充信息：{context}",
        "inventory_report": f"请根据以下实时库存数据生成一份简洁的库存分析文字报告，指出风险并给出补货建议："
                            f"{json.dumps(snapshot, ensure_ascii=False, default=str)}",
        "order_remark": f"请为一张销售订单生成一条专业、简洁的订单备注，包含发货与核对要求。补充信息：{context}",
        "business_advice": f"请基于以下业务快照做异常分析，输出3条可执行建议："
                           f"{json.dumps(snapshot, ensure_ascii=False, default=str)}",
    }

    if llm_enabled():
        try:
            text = chat_completion(
                [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": prompt_map[gen_type]},
                ],
                temperature=0.7,
                max_tokens=800,
            )
            return {"type": gen_type, "title": title, "content": text, "source": "llm"}
        except LLMError:
            pass  # 降级到规则模板

    if gen_type == "inventory_report":
        content = build_inventory_report_text()
    elif gen_type == "customer_script":
        content = build_customer_script_text()
    elif gen_type == "order_remark":
        content = rule_answer("order_remark", None)["answer"]
    else:
        content = build_business_advice_text()

    return {"type": gen_type, "title": title, "content": content, "source": "rule"} 


def now_text() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")