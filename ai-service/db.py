"""
数据库访问层：使用 pymysql 直接执行只读 SQL
AI 服务不修改业务数据，只负责查询分析，保证数据安全
"""
import pymysql
from pymysql.cursors import DictCursor

from config import DB_CONFIG


def _connect():
    cfg = dict(DB_CONFIG)
    cfg["cursorclass"] = DictCursor
    return pymysql.connect(**cfg)


def fetch_all(sql: str, params=None):
    """查询多条记录"""
    conn = _connect()
    try:
        with conn.cursor() as cursor:
            if params:
                cursor.execute(sql, params)
            else:
                # 不传参数时避免 pymysql 对 SQL 中的 %Y 等日期格式做参数替换
                cursor.execute(sql)
            return cursor.fetchall()
    finally:
        conn.close()


def fetch_one(sql: str, params=None):
    """查询单条记录"""
    conn = _connect()
    try:
        with conn.cursor() as cursor:
            if params:
                cursor.execute(sql, params)
            else:
                cursor.execute(sql)
            return cursor.fetchone()
    finally:
        conn.close()