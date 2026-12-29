/**
 * 路由汇总：所有业务接口统一在 /api 下挂载
 */
const express = require('express');

const router = express.Router();

router.use('/auth', require('./auth'));
router.use('/users', require('./users'));
router.use('/roles', require('./roles'));
router.use('/employees', require('./employees'));
router.use('/customers', require('./customers'));
router.use('/suppliers', require('./suppliers'));
router.use('/categories', require('./categories'));
router.use('/products', require('./products'));
router.use('/inbound', require('./inbound'));
router.use('/outbound', require('./outbound'));
router.use('/stock', require('./stock'));
router.use('/orders', require('./orders'));
router.use('/dashboard', require('./dashboard'));
router.use('/logs', require('./logs'));

module.exports = router;