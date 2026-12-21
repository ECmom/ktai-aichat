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


def get_board(board_id):
    board = get_client().table("board").select("*").eq("id", board_id).execute().data[0]
    return board


def create_board(title, content):
    record = {
        "id": get_date_key(),
        "title": title,
        "content": content
    }
    result = get_client().table("board").insert(record).execute().data
    return result[0]


def list_boards():
    rows = get_client().table("board").select("*").execute().data
    return rows


def update_board(board_id, title, content):
    rows = (
        get_client()
        .table("board")
        .update({"title": title, "content": content})
        .eq("id", board_id)
        .execute()
        .data
    )
    return rows[0]


def delete_board(board_id):
    rows = get_client().table("board").delete().eq("id", board_id).execute().data
    return rows[0]