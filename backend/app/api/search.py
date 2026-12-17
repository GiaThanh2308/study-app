from fastapi import APIRouter, HTTPException, Query

from app.ai.tavily_search import TavilySearchError, search_web

router = APIRouter()


@router.get("/search/web")
async def search_web_exams(
    q: str = Query(..., min_length=2, max_length=300),
    max_results: int = Query(10, ge=1, le=10),
):
    """Find web candidates only; does not download or alter any exam source."""
    query = q.strip()
    if len(query) < 2:
        raise HTTPException(status_code=422, detail="Từ khóa tìm kiếm cần ít nhất 2 ký tự.")

    try:
        return await search_web(query, max_results=max_results)
    except TavilySearchError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
