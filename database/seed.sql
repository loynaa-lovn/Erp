-- =============================================================
-- 小微企业简易 ERP 管理系统 - 初始化数据脚本
-- 所有用户初始密码均为：123456（bcrypt 加密存储）
-- 执行顺序：先执行 schema.sql，再执行本文件
-- =============================================================
USE erp_system;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE sys_operation_log;
TRUNCATE TABLE sales_order_item;
TRUNCATE TABLE sales_order;
TRUNCATE TABLE stock_flow;
TRUNCATE TABLE stock_out_item;
TRUNCATE TABLE stock_out_order;
TRUNCATE TABLE stock_in_item;
TRUNCATE TABLE stock_in_order;
TRUNCATE TABLE goods_product;
TRUNCATE TABLE goods_category;
TRUNCATE TABLE scm_supplier;
TRUNCATE TABLE crm_customer;
TRUNCATE TABLE hr_employee;
TRUNCATE TABLE sys_user;
TRUNCATE TABLE sys_role;
SET FOREIGN_KEY_CHECKS = 1;

-- 角色数据（permissions 为权限编码 JSON 数组，* 代表全部权限）
INSERT INTO sys_role (id, role_code, role_name, permissions, remark) VALUES
(1, 'admin', '管理员', '["*"]', '拥有系统全部权限'),
(2, 'operator', '业务操作员', '["dashboard:view","employee:view","customer:view","customer:add","customer:edit","supplier:view","supplier:add","supplier:edit","product:view","product:add","product:edit","category:manage","inbound:view","inbound:add","outbound:view","outbound:add","stock:view","order:view","order:add","order:edit","ai:use"]', '可录入和管理日常业务单据'),
(3, 'viewer', '只读查看员', '["dashboard:view","employee:view","customer:view","supplier:view","product:view","inbound:view","outbound:view","stock:view","order:view","ai:use"]', '只能查看数据，不能修改');

-- 用户数据（密码均为 123456）
INSERT INTO sys_user (id, username, password, real_name, phone, email, role_id, status) VALUES
(1, 'admin', '$2a$10$bh5yWD.nor.RQki8mfI49uQt1IMMglJ1p4V6CDZA1AAs93aI3.Ipa', '系统管理员', '13800000001', 'admin@erp.com', 1, 1),
(2, 'operator', '$2a$10$bh5yWD.nor.RQki8mfI49uQt1IMMglJ1p4V6CDZA1AAs93aI3.Ipa', '业务员-张三', '13800000002', 'zhangsan@erp.com', 2, 1),
(3, 'viewer', '$2a$10$bh5yWD.nor.RQki8mfI49uQt1IMMglJ1p4V6CDZA1AAs93aI3.Ipa', '查看员-李四', '13800000003', 'lisi@erp.com', 3, 1);

-- 员工数据
INSERT INTO hr_employee (name, position, phone, email, hire_date, status, remark) VALUES
('张伟', '销售经理', '13911110001', 'zhangwei@erp.com', '2021-03-01', '在职', '负责华东区域客户'),
('王芳', '销售专员', '13911110002', 'wangfang@erp.com', '2022-06-15', '在职', ''),
('李强', '仓库管理员', '13911110003', 'liqiang@erp.com', '2020-09-01', '在职', '负责出入库操作'),
('赵敏', '财务会计', '13911110004', 'zhaomin@erp.com', '2019-12-01', '在职', ''),
('陈杰', '采购专员', '13911110005', 'chenjie@erp.com', '2023-02-20', '在职', ''),
('刘洋', '销售专员', '13911110006', 'liuyang@erp.com', '2021-07-01', '离职', '已办理离职手续');

-- 客户数据
INSERT INTO crm_customer (name, contact, phone, address, level, source, remark) VALUES
('杭州创联科技有限公司', '周经理', '0571-88880001', '浙江省杭州市西湖区文三路100号', 'A', '展会', '长期合作客户'),
('上海恒达贸易有限公司', '吴总', '021-66660002', '上海市浦东新区张江路200号', 'A', '老客户推荐', ''),
('南京新程电子商行', '郑老板', '025-55550003', '江苏省南京市玄武区中山路300号', 'B', '网络推广', ''),
('苏州优品办公用品店', '孙店长', '0512-77770004', '江苏省苏州市工业园区星湖街400号', 'B', '电话拜访', ''),
('合肥诚信商贸有限公司', '钱经理', '0551-44440005', '安徽省合肥市蜀山区长江西路500号', 'C', '广告投放', '');
INSERT INTO crm_customer (name, contact, phone, address, level, source, remark) VALUES
('宁波海纳网络科技有限公司', '冯主管', '0574-33330006', '浙江省宁波市鄞州区学士路600号', 'C', '线上咨询', '');

-- 供应商数据
INSERT INTO scm_supplier (name, contact, phone, address, main_products, remark) VALUES
('得力文具有限公司', '马经理', '13100000001', '浙江省宁波市宁海县得力工业园', '办公文具、文件夹', '长期供应商'),
('晨光办公用品有限公司', '朱经理', '13100000002', '上海市奉贤区晨光工业园', '复印纸、书写工具', ''),
('深圳数码配件厂', '许经理', '13100000003', '广东省深圳市宝安区福永街道', '鼠标、键盘、移动电源', ''),
('安康劳保用品有限公司', '何经理', '13100000004', '江苏省无锡市新吴区安防路8号', '安全帽、劳保手套', '');

-- 商品分类
INSERT INTO goods_category (id, name, remark) VALUES
(1, '办公文具', '笔、纸、文件夹等'),
(2, '数码配件', '鼠标、键盘、移动电源等'),
(3, '劳保用品', '安全帽、手套等'),
(4, '清洁用品', '洗手液、垃圾袋等');

-- 商品数据（部分商品库存低于预警阈值，用于演示库存预警）
INSERT INTO goods_product (name, category_id, spec, unit, purchase_price, sale_price, stock, warn_stock, status, remark) VALUES
('中性笔', 1, '0.5mm 黑色 12支/盒', '盒', 1.50, 3.00, 500, 100, 1, ''),
('A4复印纸', 1, '70g 500张/包', '包', 18.00, 26.00, 120, 30, 1, ''),
('文件夹', 1, 'A4 双强力夹', '个', 4.00, 8.00, 80, 20, 1, ''),
('无线鼠标', 2, '2.4G 静音款', '个', 45.00, 79.00, 25, 20, 1, ''),
('机械键盘', 2, '87键 青轴', '个', 160.00, 289.00, 8, 15, 1, '库存偏低'),
('移动电源', 2, '10000mAh', '个', 55.00, 99.00, 12, 20, 1, '库存偏低'),
('安全帽', 3, 'ABS 黄色', '顶', 12.00, 25.00, 40, 10, 1, ''),
('劳保手套', 3, '涤纶 12双/包', '包', 3.00, 8.00, 200, 50, 1, ''),
('洗手液', 4, '500ml 瓶装', '瓶', 8.00, 15.00, 15, 30, 1, '库存偏低'),
('垃圾袋', 4, '45*50cm 100只/卷', '卷', 5.00, 12.00, 90, 30, 1, '');

-- 入库单（历史数据）
INSERT INTO stock_in_order (id, order_no, supplier_id, operator_id, total_amount, status, remark, created_at) VALUES
(1, 'RK20261130090001', 1, 1, 2550.00, '正常', '月初备货', DATE_SUB(NOW(), INTERVAL 6 DAY)),
(2, 'RK20261203090001', 2, 2, 1600.00, '正常', '键盘补货', DATE_SUB(NOW(), INTERVAL 3 DAY));

INSERT INTO stock_in_item (inbound_id, product_id, quantity, price, amount) VALUES
(1, 1, 500, 1.50, 750.00),
(1, 2, 100, 18.00, 1800.00),
(2, 5, 10, 160.00, 1600.00);

-- 出库单（历史数据）
INSERT INTO stock_out_order (id, order_no, customer_id, operator_id, total_amount, status, remark, created_at) VALUES
(1, 'CK20261202090001', 1, 2, 820.00, '正常', '客户日常采购', DATE_SUB(NOW(), INTERVAL 4 DAY)),
(2, 'CK20261204090001', 3, 2, 578.00, '正常', '展会样品出库', DATE_SUB(NOW(), INTERVAL 2 DAY));

INSERT INTO stock_out_item (outbound_id, product_id, quantity, price, amount) VALUES
(1, 2, 20, 26.00, 520.00),
(1, 1, 100, 3.00, 300.00),
(2, 5, 2, 289.00, 578.00);

-- 库存流水（演示可追溯）
INSERT INTO stock_flow (product_id, flow_type, change_qty, before_qty, after_qty, biz_no, remark, operator_id, created_at) VALUES
(1, '入库', 500, 0, 500, 'RK20261130090001', '采购入库', 1, DATE_SUB(NOW(), INTERVAL 6 DAY)),
(2, '入库', 100, 20, 120, 'RK20261130090001', '采购入库', 1, DATE_SUB(NOW(), INTERVAL 6 DAY)),
(5, '入库', 10, 0, 10, 'RK20261203090001', '采购入库', 2, DATE_SUB(NOW(), INTERVAL 3 DAY)),
(2, '出库', -20, 140, 120, 'CK20261202090001', '销售出库', 2, DATE_SUB(NOW(), INTERVAL 4 DAY)),
(1, '出库', -100, 600, 500, 'CK20261202090001', '销售出库', 2, DATE_SUB(NOW(), INTERVAL 4 DAY)),
(5, '出库', -2, 10, 8, 'CK20261204090001', '销售出库', 2, DATE_SUB(NOW(), INTERVAL 2 DAY));

-- 销售订单（覆盖最近 7 天，用于看板趋势图）
INSERT INTO sales_order (id, order_no, customer_id, total_amount, status, remark, operator_id, created_at) VALUES
(1, 'SO20261130090001', 1, 560.00, '已确认', '月底补货', 2, DATE_SUB(NOW(), INTERVAL 6 DAY)),
(2, 'SO20261201090001', 2, 487.00, '待审核', '新客户首单', 2, DATE_SUB(NOW(), INTERVAL 5 DAY)),
(3, 'SO20261202090001', 1, 1120.00, '已完成', '', 2, DATE_SUB(NOW(), INTERVAL 4 DAY)),
(4, 'SO20261203090001', 3, 677.00, '已完成', '展会订单', 2, DATE_SUB(NOW(), INTERVAL 3 DAY)),
(5, 'SO20261204090001', 4, 150.00, '已取消', '客户临时取消', 1, DATE_SUB(NOW(), INTERVAL 2 DAY)),
(6, 'SO20261205090001', 5, 447.00, '待审核', '', 2, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(7, 'SO20261206090001', 2, 640.00, '待审核', '今日新增', 2, NOW());

INSERT INTO sales_order_item (order_id, product_id, quantity, price, amount) VALUES
(1, 1, 100, 3.00, 300.00),
(1, 2, 10, 26.00, 260.00),
(2, 4, 3, 79.00, 237.00),
(2, 7, 10, 25.00, 250.00),
(3, 2, 20, 26.00, 520.00),
(3, 1, 200, 3.00, 600.00),
(4, 5, 2, 289.00, 578.00),
(4, 6, 1, 99.00, 99.00),
(5, 9, 10, 15.00, 150.00),
(6, 5, 1, 289.00, 289.00),
(6, 4, 2, 79.00, 158.00),
(7, 8, 50, 8.00, 400.00),
(7, 10, 20, 12.00, 240.00);

-- 操作日志示例
INSERT INTO sys_operation_log (user_id, username, real_name, module, action, method, url, params, ip, status, created_at) VALUES
(2, 'operator', '业务员-张三', '销售订单', '新增', 'POST', '/api/orders', '{"customerId":2,"items":[...]}', '127.0.0.1', 1, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, 'operator', '业务员-张三', '入库单', '新增', 'POST', '/api/inbound', '{"supplierId":2,"items":[...]}', '127.0.0.1', 1, DATE_SUB(NOW(), INTERVAL 3 DAY)),
(1, 'admin', '系统管理员', '商品', '新增', 'POST', '/api/products', '{"name":"垃圾袋"}', '127.0.0.1', 1, DATE_SUB(NOW(), INTERVAL 5 DAY));