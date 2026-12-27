/**
 * Web-only motion and polish that cannot be expressed as React Native styles (keyframes). Elements opt in with
 * `dataSet={{ mb: '<name>' }}`. Everything animated stops under `prefers-reduced-motion`.
 */
const CSS = `
@keyframes mb-kenburns{from{transform:scale(1)}to{transform:scale(1.07)}}
[data-mb="kenburns"]{animation:mb-kenburns 30s ease-in-out infinite alternate;transform-origin:70% 40%}
@keyframes mb-eq{0%,100%{transform:scaleY(.22)}50%{transform:scaleY(1)}}
[data-mb="eq"]{animation:mb-eq 1.05s ease-in-out infinite;transform-origin:bottom}
@keyframes mb-rise{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
[data-mb="rise"]{animation:mb-rise .75s cubic-bezier(.2,.7,.2,1) both}
@keyframes mb-pop{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}
[data-mb="dialog"]{animation:mb-pop .24s cubic-bezier(.2,.7,.2,1) both}
@keyframes mb-slide{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
[data-mb="sheet"]{animation:mb-slide .26s cubic-bezier(.2,.7,.2,1) both}
@keyframes mb-fade{from{opacity:0}to{opacity:1}}
[data-mb="scrim"]{animation:mb-fade .2s ease-out both}
@keyframes mb-dash{to{stroke-dashoffset:-84}}
[data-mb="dash"]{animation:mb-dash 7s linear infinite}
@keyframes mb-shimmer{from{background-position:200% 0}to{background-position:-200% 0}}
[data-mb="shimmer"]{animation:mb-shimmer 2.4s linear infinite}
@keyframes mb-glow{0%,100%{opacity:.55}50%{opacity:.9}}
[data-mb="glow"]{animation:mb-glow 7s ease-in-out infinite}
@keyframes mb-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
[data-mb="float"]{animation:mb-float 8s ease-in-out infinite}
@media (prefers-reduced-motion: reduce){[data-mb]{animation:none!important}*{transition-duration:.01ms!important}}
`;

let installed = false;
export function installGlobalCss(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const style = document.createElement('style');
  style.setAttribute('data-mb-style', '');
  style.textContent = CSS;
  document.head.appendChild(style);
}
