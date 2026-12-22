import os
from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv
from supabase import create_client


class DBError(Exception):
    pass


def get_client():
    load_dotenv()
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_KEY")
    if not url or not key:
        raise DBError("Supabase 연결 설정을 확인하세요.") from None
    return create_client(url, key)


def get_ko_time(str_date):
    kst = timezone(timedelta(hours=9))
    iso_date = datetime.fromisoformat(str_date)
    return iso_date.astimezone(kst).strftime("%Y년%m월%d일 %H:%M:%S")


def get_date_key():
    kst = timezone(timedelta(hours=9))
    now = datetime.now(kst)
    return now.strftime("%Y%m%d%H%M%S%f")


def get_item(item_id):
    rows = get_client().table("item").select("*").eq("id", item_id).execute().data
    return rows[0] if rows else None


def create_item(name, price, rate, **details):
    record = {
        "id": get_date_key(),
        "name": name,
        "price": price,
        "rate": rate,
        **details,
    }
    result = get_client().table("item").insert(record).execute().data
    return result[0]


def list_items(q=None, category_id=None):
    query = get_client().table("item").select("*")
    if q:
        query = query.ilike("name", f"%{q}%")
    if category_id:
        query = query.eq("category_id", str(category_id))
    return query.execute().data


def list_categories():
    return get_client().table("category").select("*").order("name").execute().data


def create_category(name):
    return get_client().table("category").insert({"name": name}).execute().data[0]


def list_options(item_id):
    return (get_client().table("item_option").select("*")
            .eq("item_id", item_id).order("color").order("size").execute().data)


def set_stock(item_id, color, size, stock):
    row = dict(item_id=item_id, color=color, size=size, stock=stock)
    return (get_client().table("item_option")
            .upsert(row, on_conflict="item_id,color,size").execute().data[0])


def update_item(item_id, name, price, rate, **details):
    rows = (
        get_client()
        .table("item")
        .update({"name": name, "price": price, "rate": rate, **details})
        .eq("id", item_id)
        .execute()
        .data
    )
    return rows[0] if rows else None


def delete_item(item_id):
    rows = get_client().table("item").delete().eq("id", item_id).execute().data
    return rows[0] if rows else None
