import os

from dotenv import load_dotenv
from fastapi import HTTPException
from supabase import create_client


def get_client():
    load_dotenv()
    url, key = os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_KEY")
    if not url or not key:
        raise HTTPException(503, "Supabase 연결 설정을 확인하세요.")
    return create_client(url, key)


def list_rows(table):
    client = get_client()
    rows = []
    while True:
        start = len(rows)
        result = (client.table(table).select("*", count="exact").order("id")
                  .range(start, start + 499).execute())
        rows.extend(result.data)
        if not result.data or len(rows) >= result.count:
            return rows


def one(query):
    rows = query.execute().data
    if not rows:
        raise HTTPException(404, "해당 항목이 없습니다. 목록을 다시 확인하세요.")
    return rows[0]


def find(table, row_id):
    return one(get_client().table(table).select("*").eq("id", row_id))


def save(table, body, row_id=None):
    target = get_client().table(table)
    data = body.model_dump(mode="json")
    if row_id is None:
        return one(target.insert(data))
    return one(target.update(data).eq("id", row_id))


def remove(table, row_id):
    return one(get_client().table(table).delete().eq("id", row_id))
