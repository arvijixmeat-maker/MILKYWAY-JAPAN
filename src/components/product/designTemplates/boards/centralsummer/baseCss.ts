/*
 * 시안은 기본 스타일을 지우는 규칙(Tailwind) 없이 그려졌다 — 칸 크기 계산 · 줄 높이를 시안 쪽으로 되돌린다.
 */
export const BASE_CSS = `
.csn{line-height:normal;text-align:left;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}
.csn div,.csn section,.csn p,.csn h2,.csn h3,.csn span,.csn b,.csn img,.csn svg{box-sizing:content-box}
.csn svg{display:inline;vertical-align:baseline}
.csn img{display:inline;vertical-align:baseline;max-width:none}
.csn button{line-height:normal}
.csn th{text-align:center}
.csn b{font-weight:bold}
.csn img[hidden]{display:none!important}
.csn .csn-lead{text-wrap:balance}
`;
