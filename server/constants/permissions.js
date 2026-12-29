/**
 * 权限编码字典（角色管理页面使用）
 * 后端权限校验与前端按钮显示均以此为准
 */
module.exports = [
  {
    group: '数据看板',
    items: [{ code: 'dashboard:view', name: '查看统计看板' }]
  },
  {
    group: '员工管理',
    items: [
      { code: 'employee:view', name: '查看员工' },
      { code: 'employee:add', name: '新增员工' },
      { code: 'employee:edit', name: '编辑员工' },
      { code: 'employee:delete', name: '删除员工' }
    ]
  },
  {
    group: '客户管理',
    items: [
      { code: 'customer:view', name: '查看客户' },
      { code: 'customer:add', name: '新增客户' },
      { code: 'customer:edit', name: '编辑客户' },
      { code: 'customer:delete', name: '删除客户' }
    ]
  },
  {
    group: '供应商管理',
    items: [
      { code: 'supplier:view', name: '查看供应商' },
      { code: 'supplier:add', name: '新增供应商' },
      { code: 'supplier:edit', name: '编辑供应商' },
      { code: 'supplier:delete', name: '删除供应商' }
    ]
  },
  {
    group: '商品与库存',
    items: [
      { code: 'product:view', name: '查看商品' },
      { code: 'product:add', name: '新增商品' },
      { code: 'product:edit', name: '编辑商品' },
      { code: 'product:delete', name: '删除商品' },
      { code: 'category:manage', name: '商品分类管理' },
      { code: 'stock:view', name: '查看库存流水' },
      { code: 'stock:adjust', name: '库存调整' }
    ]
  },
  {
    group: '出入库',
    items: [
      { code: 'inbound:view', name: '查看入库单' },
      { code: 'inbound:add', name: '新建入库单' },
      { code: 'inbound:void', name: '作废入库单' },
      { code: 'outbound:view', name: '查看出库单' },
      { code: 'outbound:add', name: '新建出库单' },
      { code: 'outbound:void', name: '作废出库单' }
    ]
  },
  {
    group: '销售订单',
    items: [
      { code: 'order:view', name: '查看订单' },
      { code: 'order:add', name: '新建订单' },
      { code: 'order:edit', name: '编辑/状态流转' },
      { code: 'order:void', name: '取消订单' }
    ]
  },
  {
    group: '系统管理',
    items: [
      { code: 'user:view', name: '查看用户' },
      { code: 'user:add', name: '新增用户' },
      { code: 'user:edit', name: '编辑用户' },
      { code: 'user:delete', name: '删除用户' },
      { code: 'log:view', name: '查看操作日志' }
    ]
  },
  {
    group: '智能助手',
    items: [{ code: 'ai:use', name: '使用智能助手' }]
  }
];