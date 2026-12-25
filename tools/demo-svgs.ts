import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DemoSpec, allDemoSpecs } from '../src/app/components/manual/demos';

const esc = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

function mapVisual(kind: DemoSpec['kind']): string {
  const ocean = kind === 'navy' || kind === 'straits';
  const bg = ocean ? '#7d9cad' : '#d8cbb0';
  const landOverlay = ocean
    ? `<polygon points="0,0 135,0 112,95 62,126 0,140" fill="#d4c6a9" stroke="#6f624c" stroke-width="1.4"/>
       <polygon points="410,36 292,52 268,118 308,216 410,216" fill="#d4c6a9" stroke="#6f624c" stroke-width="1.4"/>`
    : `<polygon points="214,0 410,0 410,216 194,216 230,108" fill="#c8a99b" fill-opacity="0.45"/>
       <path d="M214,0 L230,108 L194,216 M0,108 L230,108 L410,99" fill="none" stroke="#7e6f57" stroke-opacity="0.45" stroke-width="1.2"/>`;

  const actors = ocean
    ? `<g class="unit-a">
         <rect x="64" y="68" width="60" height="24" rx="4" fill="#10283d" stroke="#8cc8ec" stroke-width="1.5"/>
         <text x="94" y="84" fill="#eff7fd" font-size="11" font-weight="700" text-anchor="middle">CV / DD</text>
       </g>
       <line class="arrow-1" x1="128" y1="80" x2="278" y2="86" stroke="#d94832" stroke-width="3" stroke-dasharray="7 4"/>
       <line class="arrow-2" x1="112" y1="154" x2="282" y2="142" stroke="#1e5f85" stroke-width="3" stroke-dasharray="7 4"/>
       <g>
         <rect x="282" y="74" width="60" height="24" rx="4" fill="#421a1c" stroke="#f28c84" stroke-width="1.5"/>
         <text x="312" y="90" fill="#eff7fd" font-size="11" font-weight="700" text-anchor="middle">FOE</text>
       </g>
       <circle class="burst" cx="312" cy="86" r="14" fill="none" stroke="#ffc65c" stroke-width="2.5"/>`
    : `<line class="arrow-1" x1="104" y1="148" x2="274" y2="108" stroke="#a62e22" stroke-width="3.2" stroke-dasharray="7 4"/>
       <line class="arrow-2" x1="104" y1="64" x2="274" y2="96" stroke="#a62e22" stroke-width="3.2" stroke-dasharray="7 4"/>
       <g class="unit-a">
         <rect x="64" y="134" width="48" height="28" fill="#34414a" stroke="#ffd97d" stroke-width="2"/>
         <text x="88" y="152" fill="#fff8e7" font-size="12" font-weight="700" text-anchor="middle">31</text>
       </g>
       <g class="unit-b">
         <rect x="64" y="50" width="48" height="28" fill="#34414a" stroke="#f5ecd8" stroke-width="1.4"/>
         <text x="88" y="68" fill="#fff8e7" font-size="12" font-weight="700" text-anchor="middle">18</text>
       </g>
       <g class="foe">
         <rect x="280" y="88" width="48" height="28" fill="#ae4940" stroke="#f5ecd8" stroke-width="1.4"/>
         <text x="304" y="106" fill="#fff8e7" font-size="12" font-weight="700" text-anchor="middle">13</text>
       </g>
       <circle class="burst" cx="304" cy="102" r="16" fill="none" stroke="#ffc65c" stroke-width="2.5"/>
       <g transform="translate(284,38)">
         <rect x="-58" y="-14" width="116" height="28" rx="4" fill="#241414" stroke="#ffa070" stroke-width="1.4"/>
         <text x="0" y="-2" fill="#fff3dd" font-size="10" font-weight="700" text-anchor="middle">${esc(kind.toUpperCase())} LIVE</text>
         <rect x="-48" y="5" width="96" height="4" fill="#a83228"/>
         <rect class="tug" x="-48" y="5" width="38" height="4" fill="#7ecb89"/>
       </g>`;

  return `<rect x="0" y="28" width="410" height="216" fill="${bg}"/>
    <g transform="translate(0,28)">${landOverlay}${actors}</g>`;
}

export function renderDemoSvg(spec: DemoSpec): string {
  const title = spec.badge.replace('Tactical Demo · ', 'Video Walkthrough · ');
  const s0 = spec.scenes[0],
    s1 = spec.scenes[1],
    s2 = spec.scenes[2];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 650 318" width="650" height="318" role="img" aria-label="${esc(title)}">
  <style>
    svg { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; background: #0b1620; border-radius: 6px; }
    .dot { animation: pulse 1.4s infinite ease-in-out; }
    .timeline { animation: scrub 12s infinite linear; }
    .btn-0 { animation: hi0 12s infinite; }
    .btn-1 { animation: hi1 12s infinite; }
    .btn-2 { animation: hi2 12s infinite; }
    .cap-0 { animation: show0 12s infinite; }
    .cap-1 { animation: show1 12s infinite; }
    .cap-2 { animation: show2 12s infinite; }
    .cursor { animation: moveCursor 12s infinite ease-in-out; }
    .ripple { animation: clickRipple 4s infinite ease-out; }
    .arrow-1 { stroke-dashoffset: 44; animation: march 2.4s infinite linear; }
    .arrow-2 { stroke-dashoffset: 44; animation: march 2.4s infinite linear, flankVis 12s infinite; }
    .tug { animation: tugGrow 12s infinite ease-in-out; }
    .burst { animation: boom 2s infinite ease-out; transform-box: fill-box; transform-origin: center; }
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }
    @keyframes scrub { 0% { width: 0px; } 100% { width: 626px; } }
    @keyframes march { to { stroke-dashoffset: 0; } }
    @keyframes flankVis { 0%,31% { opacity: 0.15; } 34%,100% { opacity: 1; } }
    @keyframes tugGrow { 0%,30% { width: 36px; } 35%,65% { width: 62px; } 70%,100% { width: 82px; } }
    @keyframes boom { 0% { opacity: 0.95; transform: scale(0.4); } 100% { opacity: 0; transform: scale(1.45); } }
    @keyframes hi0 { 0%,32% { fill: #e3c07b; stroke: #fff0c2; } 33%,100% { fill: #162635; stroke: #334758; } }
    @keyframes hi1 { 0%,32%,67%,100% { fill: #162635; stroke: #334758; } 33%,66% { fill: #e3c07b; stroke: #fff0c2; } }
    @keyframes hi2 { 0%,66% { fill: #162635; stroke: #334758; } 67%,100% { fill: #e3c07b; stroke: #fff0c2; } }
    @keyframes show0 { 0%,32.9% { opacity: 1; } 33%,100% { opacity: 0; } }
    @keyframes show1 { 0%,32.9%,66.9%,100% { opacity: 0; } 33%,66.8% { opacity: 1; } }
    @keyframes show2 { 0%,66.8% { opacity: 0; } 66.9%,100% { opacity: 1; } }
    @keyframes moveCursor {
      0% { transform: translate(180px, 145px); }
      10%,30% { transform: translate(515px, 84px); }
      42%,63% { transform: translate(515px, 126px); }
      75%,96% { transform: translate(515px, 168px); }
      100% { transform: translate(180px, 145px); }
    }
    @keyframes clickRipple { 0%,18% { r: 3px; opacity: 0; } 22% { r: 4px; opacity: 1; } 55%,100% { r: 22px; opacity: 0; } }
  </style>
  <rect width="650" height="318" rx="6" fill="#0b1620" stroke="#8c7853" stroke-opacity="0.6"/>
  <rect width="650" height="28" fill="#132230"/>
  <circle class="dot" cx="16" cy="14" r="4.5" fill="#ff5d4d"/>
  <text x="28" y="18" fill="#e4c181" font-size="11" font-weight="700" letter-spacing="0.8">${esc(title.toUpperCase())}</text>
  <text x="636" y="18" fill="#b7c6d2" font-size="11" font-weight="600" text-anchor="end">AUTO-PLAY LOOP</text>

  ${mapVisual(spec.kind)}

  <rect x="410" y="28" width="240" height="216" fill="#111d29"/>
  <line x1="410" y1="28" x2="410" y2="244" stroke="#8b7752" stroke-opacity="0.6" stroke-width="1.5"/>
  <text x="422" y="48" fill="#e7c37a" font-size="10" font-weight="700" letter-spacing="0.7">COMMAND PANEL</text>

  <g>
    <rect class="btn-0" x="420" y="62" width="218" height="32" rx="4" stroke-width="1.4"/>
    <text x="430" y="82" fill="#0e1720" font-size="11.5" font-weight="700">${esc(s0.uiButton)}</text>
    <text x="430" y="82" fill="#dce6ee" font-size="11.5" font-weight="600" class="cap-1">${esc(s0.uiButton)}</text>
    <text x="430" y="82" fill="#dce6ee" font-size="11.5" font-weight="600" class="cap-2">${esc(s0.uiButton)}</text>
  </g>
  <g>
    <rect class="btn-1" x="420" y="104" width="218" height="32" rx="4" stroke-width="1.4"/>
    <text x="430" y="124" fill="#dce6ee" font-size="11.5" font-weight="600">${esc(s1.uiButton)}</text>
    <text x="430" y="124" fill="#0e1720" font-size="11.5" font-weight="700" class="cap-1">${esc(s1.uiButton)}</text>
  </g>
  <g>
    <rect class="btn-2" x="420" y="146" width="218" height="32" rx="4" stroke-width="1.4"/>
    <text x="430" y="166" fill="#dce6ee" font-size="11.5" font-weight="600">${esc(s2.uiButton)}</text>
    <text x="430" y="166" fill="#0e1720" font-size="11.5" font-weight="700" class="cap-2">${esc(s2.uiButton)}</text>
  </g>

  <text class="cap-0" x="422" y="228" fill="#9db0bf" font-size="11" font-weight="600">${esc(s0.label)}</text>
  <text class="cap-1" x="422" y="228" fill="#9db0bf" font-size="11" font-weight="600">${esc(s1.label)}</text>
  <text class="cap-2" x="422" y="228" fill="#9db0bf" font-size="11" font-weight="600">${esc(s2.label)}</text>

  <g class="cursor">
    <circle class="ripple" cx="0" cy="0" r="10" fill="none" stroke="#ffda80" stroke-width="2.2"/>
    <polygon points="0,0 0,15 4.2,11.5 7.5,17.5 10,16.2 6.8,10.2 11.5,10.2" fill="#fffdf7" stroke="#101a24" stroke-width="1.3"/>
  </g>

  <rect x="0" y="244" width="650" height="14" fill="#0f1b27"/>
  <rect x="12" y="249" width="626" height="4" rx="2" fill="#253545"/>
  <rect class="timeline" x="12" y="249" width="200" height="4" rx="2" fill="#e4c181"/>

  <rect x="0" y="258" width="650" height="60" fill="#0d1823"/>
  <text class="cap-0" x="14" y="280" fill="#e4c181" font-size="11.5" font-weight="700">${esc(s0.label)}</text>
  <text class="cap-0" x="14" y="300" fill="#eef3f7" font-size="11.5">${esc(s0.caption.slice(0, 96))}${s0.caption.length > 96 ? '…' : ''}</text>
  <text class="cap-1" x="14" y="280" fill="#e4c181" font-size="11.5" font-weight="700">${esc(s1.label)}</text>
  <text class="cap-1" x="14" y="300" fill="#eef3f7" font-size="11.5">${esc(s1.caption.slice(0, 96))}${s1.caption.length > 96 ? '…' : ''}</text>
  <text class="cap-2" x="14" y="280" fill="#e4c181" font-size="11.5" font-weight="700">${esc(s2.label)}</text>
  <text class="cap-2" x="14" y="300" fill="#eef3f7" font-size="11.5">${esc(s2.caption.slice(0, 96))}${s2.caption.length > 96 ? '…' : ''}</text>
</svg>
`;
}

export function writeDemoSvgs(outDir = 'src/assets/demos') {
  mkdirSync(outDir, { recursive: true });
  for (const spec of allDemoSpecs()) {
    writeFileSync(join(outDir, `${spec.kind}.svg`), renderDemoSvg(spec), 'utf8');
  }
}
