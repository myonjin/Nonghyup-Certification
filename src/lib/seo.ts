/*
 * 화면 제목과 링크 미리보기(카카오톡·문자·SNS) 태그.
 * 미리보기 봇은 서버가 그린 HTML의 <head>만 읽고, 그림은 https로 시작하는 전체 주소여야 가져간다.
 * og:url은 넣지 않는다. /quiz?cert=…처럼 조건이 붙은 주소를 공유했을 때 다른 화면이 열리지 않게 하려는 것이다.
 */
const SITE_NAME = "승진퀘스트";
const SITE_URL = "https://promotion-quest.vercel.app";

/** 대표 그림(public/og-image.png). 그림을 바꾸면 v를 올린다. 카카오톡은 같은 주소의 그림을 오래 기억한다 */
export const SHARE_IMAGE = {
  url: `${SITE_URL}/og-image.png?v=1`,
  width: 1200,
  height: 630,
  alt: "승진퀘스트, 자격증 따고 승진 레벨업. 내 승진 레벨과 목표까지 남은 점수를 보여 주는 앱 화면",
};

/** shareTitle은 링크를 공유했을 때 보이는 제목. 따로 주지 않으면 화면 제목과 같다 */
export function pageHead(title: string, description: string, shareTitle?: string) {
  const full = `${title} | ${SITE_NAME}`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:locale", content: "ko_KR" },
      { property: "og:title", content: shareTitle ?? full },
      { property: "og:description", content: description },
      { property: "og:image", content: SHARE_IMAGE.url },
      { property: "og:image:width", content: String(SHARE_IMAGE.width) },
      { property: "og:image:height", content: String(SHARE_IMAGE.height) },
      { property: "og:image:alt", content: SHARE_IMAGE.alt },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
