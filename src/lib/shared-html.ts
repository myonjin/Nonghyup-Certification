/**
 * 서버가 그린 HTML을 CDN에 보관하는 시간. 화면의 headers에 쓴다.
 *
 * 로그인 정보는 브라우저에만 있어서 서버가 그리는 첫 HTML은 누구에게나 똑같다. 그래서 가까운 CDN에서 바로 준다.
 * 한동안 아무도 안 열어 서버가 잠들어 있어도 기다리지 않는다. 새로 배포하면 보관한 것은 저절로 비워진다.
 * 오늘 날짜가 HTML에 들어가는 화면(일정 달력)과 로그인한 사람만 여는 화면(관리자)에는 쓰지 않는다.
 */
export const sharedHtml = () => ({
  "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
});
