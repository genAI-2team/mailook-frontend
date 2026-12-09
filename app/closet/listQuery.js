import { CLOTHES_CATEGORIES } from "@/constants";

const CATEGORIES = Object.keys(CLOTHES_CATEGORIES);

// 옷장 목록의 카테고리와 페이지는 주소(?category=&page=)에 둔다.
// 상세·등록·보관 위치 화면으로 갈 때도 같은 값을 붙여 두고, 돌아올 때 이 값으로 보던 목록을 다시 연다.
// 메뉴의 '내 옷장'(/closet)으로 다시 들어오면 값이 없으니 전체 1쪽부터 보여 준다.
export function readListQuery(searchParams) {
  const category = searchParams.get("category");
  const page = Number.parseInt(searchParams.get("page") ?? "", 10);
  return {
    category: CATEGORIES.includes(category) ? category : null,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

// 목록 값만 쿼리 문자열로 만든다. 값이 없으면 빈 문자열이다.
// 주소를 통째로 넘기지 않고 카테고리와 페이지만 넘겨, 다른 주소로 돌아가는 일이 없게 한다.
export function listQuery(category, page) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function listHref(category, page) {
  return `/closet${listQuery(category, page)}`;
}
