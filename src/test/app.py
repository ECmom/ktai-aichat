"""Cook 터미널 앱. 프로젝트 루트에서 python -m src.test.app 실행."""

import os
from pathlib import Path
import sys

if __name__ == "__main__" and not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

import httpx
from fastapi import HTTPException
from postgrest.exceptions import APIError

from src.app.aichat_app import generate
from src.app.board_app import Recipe, add


def recommend(ingredients, preference):
    return generate(
        "너는 냉장고 파먹기 AI 셰프야. 입력 재료를 중심으로 요리 한 가지를 "
        "한국어 일반 텍스트로 추천해. 첫 줄에는 요리명만 적고 재료와 분량, "
        "예상 시간, 번호를 매긴 조리 순서를 적어. 추가로 필요한 재료는 구분해.",
        {"사용할 재료": ingredients, "요청 사항": preference},
        os.getenv("CHEF_PROVIDER", "gemini").strip().lower(),
    )


def app():
    print("=== Cook | 냉장고 파먹기 AI 셰프 ===")
    while True:
        ingredients = input("\n재료 입력 (예: 달걀 2개, 밥 1공기 / 종료: 0): ").strip()
        if ingredients.lower() in {"0", "종료", "quit", "exit"}:
            return
        if not ingredients.strip(" ,"):
            print("재료를 한 가지 이상 입력해 주세요.")
            continue
        preference = input("요청 사항 (예: 10분 안에 / 생략: Enter): ").strip()
        print("레시피를 준비하고 있어요…", flush=True)
        try:
            answer = recommend(ingredients, preference)
        except HTTPException as exc:
            print(exc.detail)
            continue
        print("\n" + answer)
        if input("\n웹 레시피 보관함에 저장할까요? (y/N): ").strip().lower() not in {"y", "yes", "네"}:
            continue
        title = answer.strip().splitlines()[0].strip("#* ") or "오늘의 요리"
        try:
            add(Recipe(title=title, ingredients=ingredients, content=answer))
        except HTTPException as exc:
            print("저장 실패:", exc.detail)
        except (APIError, httpx.HTTPError):
            print("저장 실패. Supabase 연결과 recipes 테이블 권한을 확인하세요.")
        else:
            print("레시피 보관함에 저장했습니다.")


if __name__ == "__main__":
    try:
        app()
    except (EOFError, KeyboardInterrupt):
        print()
    print("Cook을 종료합니다.")
