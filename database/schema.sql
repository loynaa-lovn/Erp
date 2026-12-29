-- =============================================================
-- 小微企业简易 ERP 管理系统 - 数据库建表脚本
-- 数据库：MySQL 8.0
-- 说明：包含用户权限、员工、客户、供应商、商品库存、出入库、
--       销售订单、操作日志等全部模块的数据表、外键与索引
-- =============================================================

CREATE DATABASE IF NOT EXISTS erp_system DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE erp_system;

-- 先删除旧表（注意外键顺序），方便反复初始化
DROP TABLE IF EXISTS sys_operation_log;
DROP TABLE IF EXISTS sales_order_item;
DROP TABLE IF EXISTS sales_order;
DROP TABLE IF EXISTS stock_flow;
DROP TABLE IF EXISTS stock_out_item;
DROP TABLE IF EXISTS stock_out_order;
DROP TABLE IF EXISTS stock_in_item;
DROP TABLE IF EXISTS stock_in_order;
DROP TABLE IF EXISTS goods_product;
DROP TABLE IF EXISTS goods_category;
DROP TABLE IF EXISTS scm_supplier;
DROP TABLE IF EXISTS crm_customer;
DROP TABLE IF EXISTS hr_employee;
DROP TABLE IF EXISTS sys_user;
DROP TABLE IF EXISTS sys_role;

-- -------------------------------------------------------------
-- 1. 角色表：管理员 / 业务操作员 / 只读查看员
-- permissions 保存权限编码 JSON 数组，实现细粒度按钮级权限
-- -------------------------------------------------------------
CREATE TABLE sys_role (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '角色ID',
  role_code   VARCHAR(32)  NOT NULL COMMENT '角色编码：admin/operator/viewer',
  role_name   VARCHAR(32)  NOT NULL COMMENT '角色名称',
  permissions TEXT         NOT NULL COMMENT '权限编码JSON数组，如 ["employee:view"]',
  remark      VARCHAR(255) DEFAULT '' COMMENT '备注',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_role_code (role_code)
) ENGINE=InnoDB COMMENT='系统角色表';

-- -------------------------------------------------------------
-- 2. 用户表：登录账号，密码使用 bcrypt 加密存储
-- -------------------------------------------------------------
CREATE TABLE sys_user (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户ID',
  username   VARCHAR(50)  NOT NULL COMMENT '登录账号',
  password   VARCHAR(100) NOT NULL COMMENT 'bcrypt加密后的密码',
  real_name  VARCHAR(50)  NOT NULL COMMENT '姓名',
  phone      VARCHAR(20)  DEFAULT '' COMMENT '手机号',
  email      VARCHAR(100) DEFAULT '' COMMENT '邮箱',
  role_id    INT UNSIGNED NOT NULL COMMENT '角色ID',
  status     TINYINT      NOT NULL DEFAULT 1 COMMENT '状态：1启用 0禁用',
  last_login DATETIME     DEFAULT NULL COMMENT '最后登录时间',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_username (username),
  KEY idx_user_role (role_id),
  CONSTRAINT fk_user_role FOREIGN KEY (role_id) REFERENCES sys_role (id)
) ENGINE=InnoDB COMMENT='系统用户表';

-- -------------------------------------------------------------
-- 3. 操作日志表：记录谁在什么时间做了什么操作
-- -------------------------------------------------------------
CREATE TABLE sys_operation_log (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '日志ID',
  user_id    INT UNSIGNED DEFAULT NULL COMMENT '操作人ID',
  username   VARCHAR(50)  DEFAULT '' COMMENT '操作人账号',
  real_name  VARCHAR(50)  DEFAULT '' COMMENT '操作人姓名',
  module     VARCHAR(50)  DEFAULT '' COMMENT '业务模块',
  action     VARCHAR(50)  DEFAULT '' COMMENT '操作动作：新增/修改/删除/作废等',
  method     VARCHAR(10)  DEFAULT '' COMMENT '请求方法',
  url        VARCHAR(255) DEFAULT '' COMMENT '请求地址',
  params     TEXT         COMMENT '请求参数摘要',
  ip         VARCHAR(50)  DEFAULT '' COMMENT '客户端IP',
  status     TINYINT      NOT NULL DEFAULT 1 COMMENT '1成功 0失败',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '操作时间',
  PRIMARY KEY (id),
  KEY idx_log_created (created_at),
  KEY idx_log_user (user_id)
) ENGINE=InnoDB COMMENT='全局操作日志表';

-- -------------------------------------------------------------
-- 4. 员工表
-- -------------------------------------------------------------
CREATE TABLE hr_employee (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '员工ID',
  name       VARCHAR(50)  NOT NULL COMMENT '姓名',
  position   VARCHAR(50)  NOT NULL COMMENT '岗位',
  phone      VARCHAR(20)  DEFAULT '' COMMENT '手机号',
  email      VARCHAR(100) DEFAULT '' COMMENT '邮箱',
  hire_date  DATE         NOT NULL COMMENT '入职时间',
  status     VARCHAR(10)  NOT NULL DEFAULT '在职' COMMENT '员工状态：在职/离职',
  remark     VARCHAR(500) DEFAULT '' COMMENT '备注',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  KEY idx_emp_position (position),
  KEY idx_emp_status (status),
  KEY idx_emp_hire (hire_date)
) ENGINE=InnoDB COMMENT='员工档案表';

-- -------------------------------------------------------------
-- 5. 客户表
-- -------------------------------------------------------------
CREATE TABLE crm_customer (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '客户ID',
  name       VARCHAR(100) NOT NULL COMMENT '客户名称',
  contact    VARCHAR(50)  DEFAULT '' COMMENT '对接联系人',
  phone      VARCHAR(20)  DEFAULT '' COMMENT '联系电话',
  address    VARCHAR(255) DEFAULT '' COMMENT '地址',
  level      VARCHAR(10)  NOT NULL DEFAULT 'B' COMMENT '客户等级：A/B/C',
  source     VARCHAR(50)  DEFAULT '' COMMENT '客户来源',
  remark     VARCHAR(500) DEFAULT '' COMMENT '备注',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  KEY idx_customer_name (name),
  KEY idx_customer_level (level)
) ENGINE=InnoDB COMMENT='客户档案表';

-- -------------------------------------------------------------
-- 6. 供应商表（加分项）
-- -------------------------------------------------------------
CREATE TABLE scm_supplier (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '供应商ID',
  name          VARCHAR(100) NOT NULL COMMENT '供应商名称',
  contact       VARCHAR(50)  DEFAULT '' COMMENT '联系人',
  phone         VARCHAR(20)  DEFAULT '' COMMENT '电话',
  address       VARCHAR(255) DEFAULT '' COMMENT '地址',
  main_products VARCHAR(255) DEFAULT '' COMMENT '主营产品',
  remark        VARCHAR(500) DEFAULT '' COMMENT '备注',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  KEY idx_supplier_name (name)
) ENGINE=InnoDB COMMENT='供应商档案表';

-- -------------------------------------------------------------
-- 7. 商品分类表
-- -------------------------------------------------------------
CREATE TABLE goods_category (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '分类ID',
  name       VARCHAR(50)  NOT NULL COMMENT '分类名称',
  remark     VARCHAR(255) DEFAULT '' COMMENT '备注',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_category_name (name)
) ENGINE=InnoDB COMMENT='商品分类表';

-- -------------------------------------------------------------
-- 8. 商品表（库存核心）
-- -------------------------------------------------------------
CREATE TABLE goods_product (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '商品ID',
  name           VARCHAR(100) NOT NULL COMMENT '商品名称',
  category_id    INT UNSIGNED NOT NULL COMMENT '商品分类ID',
  spec           VARCHAR(100) DEFAULT '' COMMENT '规格',
  unit           VARCHAR(20)  DEFAULT '件' COMMENT '单位',
  purchase_price DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '采购单价',
  sale_price     DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '销售单价',
  stock          INT NOT NULL DEFAULT 0 COMMENT '当前库存数量',
  warn_stock     INT NOT NULL DEFAULT 10 COMMENT '库存预警阈值',
  status         TINYINT NOT NULL DEFAULT 1 COMMENT '状态：1上架 0下架',
  remark         VARCHAR(500) DEFAULT '' COMMENT '备注',
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  KEY idx_product_name (name),
  KEY idx_product_category (category_id),
  CONSTRAINT fk_product_category FOREIGN KEY (category_id) REFERENCES goods_category (id)
) ENGINE=InnoDB COMMENT='商品档案表';

-- -------------------------------------------------------------
-- 9. 入库单主表
-- -------------------------------------------------------------
CREATE TABLE stock_in_order (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '入库单ID',
  order_no     VARCHAR(32) NOT NULL COMMENT '入库单号',
  supplier_id  INT UNSIGNED NOT NULL COMMENT '供应商ID',
  operator_id  INT UNSIGNED NOT NULL COMMENT '操作人（用户ID）',
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT '入库总金额',
  status       VARCHAR(10) NOT NULL DEFAULT '正常' COMMENT '单据状态：正常/已作废',
  remark       VARCHAR(500) DEFAULT '' COMMENT '备注',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_in_no (order_no),
  KEY idx_in_supplier (supplier_id),
  KEY idx_in_created (created_at),
  CONSTRAINT fk_in_supplier FOREIGN KEY (supplier_id) REFERENCES scm_supplier (id)
) ENGINE=InnoDB COMMENT='入库单主表';

-- -------------------------------------------------------------
-- 10. 入库单明细表
-- -------------------------------------------------------------
CREATE TABLE stock_in_item (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '明细ID',
  inbound_id  INT UNSIGNED NOT NULL COMMENT '入库单ID',
  product_id  INT UNSIGNED NOT NULL COMMENT '商品ID',
  quantity    INT NOT NULL COMMENT '入库数量',
  price       DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '入库单价',
  amount      DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT '小计金额',
  PRIMARY KEY (id),
  KEY idx_in_item_order (inbound_id),
  KEY idx_in_item_product (product_id),
  CONSTRAINT fk_in_item_order FOREIGN KEY (inbound_id) REFERENCES stock_in_order (id) ON DELETE CASCADE,
  CONSTRAINT fk_in_item_product FOREIGN KEY (product_id) REFERENCES goods_product (id)
) ENGINE=InnoDB COMMENT='入库单明细表';

-- -------------------------------------------------------------
-- 11. 出库单主表（销售出库）
-- -------------------------------------------------------------
CREATE TABLE stock_out_order (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '出库单ID',
  order_no     VARCHAR(32) NOT NULL COMMENT '出库单号',
  customer_id  INT UNSIGNED NOT NULL COMMENT '客户ID',
  operator_id  INT UNSIGNED NOT NULL COMMENT '操作人（用户ID）',
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT '出库总金额',
  status       VARCHAR(10) NOT NULL DEFAULT '正常' COMMENT '单据状态：正常/已作废',
  remark       VARCHAR(500) DEFAULT '' COMMENT '备注',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_out_no (order_no),
  KEY idx_out_customer (customer_id),
  KEY idx_out_created (created_at),
  CONSTRAINT fk_out_customer FOREIGN KEY (customer_id) REFERENCES crm_customer (id)
) ENGINE=InnoDB COMMENT='出库单主表';

-- -------------------------------------------------------------
-- 12. 出库单明细表
-- -------------------------------------------------------------
CREATE TABLE stock_out_item (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '明细ID',
  outbound_id INT UNSIGNED NOT NULL COMMENT '出库单ID',
  product_id  INT UNSIGNED NOT NULL COMMENT '商品ID',
  quantity    INT NOT NULL COMMENT '出库数量',
  price       DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '出库单价',
  amount      DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT '小计金额',
  PRIMARY KEY (id),
  KEY idx_out_item_order (outbound_id),
  KEY idx_out_item_product (product_id),
  CONSTRAINT fk_out_item_order FOREIGN KEY (outbound_id) REFERENCES stock_out_order (id) ON DELETE CASCADE,
  CONSTRAINT fk_out_item_product FOREIGN KEY (product_id) REFERENCES goods_product (id)
) ENGINE=InnoDB COMMENT='出库单明细表';

-- -------------------------------------------------------------
-- 13. 库存流水表：所有入库、出库、调整记录，可追溯
-- -------------------------------------------------------------
CREATE TABLE stock_flow (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '流水ID',
  product_id  INT UNSIGNED NOT NULL COMMENT '商品ID',
  flow_type   VARCHAR(10) NOT NULL COMMENT '类型：入库/出库/调整',
  change_qty  INT NOT NULL COMMENT '变动数量（正数增加，负数减少）',
  before_qty  INT NOT NULL COMMENT '变动前库存',
  after_qty   INT NOT NULL COMMENT '变动后库存',
  biz_no      VARCHAR(32) DEFAULT '' COMMENT '关联业务单号',
  remark      VARCHAR(255) DEFAULT '' COMMENT '备注',
  operator_id INT UNSIGNED DEFAULT NULL COMMENT '操作人ID',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '变动时间',
  PRIMARY KEY (id),
  KEY idx_flow_product (product_id),
  KEY idx_flow_created (created_at),
  CONSTRAINT fk_flow_product FOREIGN KEY (product_id) REFERENCES goods_product (id)
) ENGINE=InnoDB COMMENT='库存流水表';

-- -------------------------------------------------------------
-- 14. 销售订单主表
-- 状态流转：待审核 -> 已确认 -> 已完成；待审核/已确认 -> 已取消
-- -------------------------------------------------------------
CREATE TABLE sales_order (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '订单ID',
  order_no     VARCHAR(32) NOT NULL COMMENT '订单编号',
  customer_id  INT UNSIGNED NOT NULL COMMENT '客户ID',
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT '订单总金额',
  status       VARCHAR(10) NOT NULL DEFAULT '待审核' COMMENT '订单状态：待审核/已确认/已完成/已取消',
  remark       VARCHAR(500) DEFAULT '' COMMENT '订单备注',
  operator_id  INT UNSIGNED NOT NULL COMMENT '制单人用户ID',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_sales_no (order_no),
  KEY idx_sales_customer (customer_id),
  KEY idx_sales_status (status),
  KEY idx_sales_created (created_at),
  CONSTRAINT fk_sales_customer FOREIGN KEY (customer_id) REFERENCES crm_customer (id)
) ENGINE=InnoDB COMMENT='销售订单主表';

-- -------------------------------------------------------------
-- 15. 销售订单明细表
-- -------------------------------------------------------------
CREATE TABLE sales_order_item (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '明细ID',
  order_id   INT UNSIGNED NOT NULL COMMENT '订单ID',
  product_id INT UNSIGNED NOT NULL COMMENT '商品ID',
  quantity   INT NOT NULL COMMENT '购买数量',
  price      DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '成交单价',
  amount     DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT '小计金额',
  PRIMARY KEY (id),
  KEY idx_sales_item_order (order_id),
  KEY idx_sales_item_product (product_id),
  CONSTRAINT fk_sales_item_order FOREIGN KEY (order_id) REFERENCES sales_order (id) ON DELETE CASCADE,
  CONSTRAINT fk_sales_item_product FOREIGN KEY (product_id) REFERENCES goods_product (id)
) ENGINE=InnoDB COMMENT='销售订单明细表';