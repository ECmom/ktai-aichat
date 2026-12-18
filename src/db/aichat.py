from src.api.db_api import *
import uuid

def create_chat(user_id, question, answer, model):
    ""

    record = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "question": question,
        "answer": answer,
        "model": model
    }
    
    result = get_client().table("aichat").insert(record).execute().data[0]
    return result

def list_chat(user_id: str, limit: int = 15):
    response = (
        get_client()
        .table("aichat")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    result = (
        get_client()
        .table("aichat")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    result = (
        get_client()
        .table("aichat")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return result.data