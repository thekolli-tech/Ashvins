import { useEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

const PULSE_CSS = `
@keyframes ghealth-ecg-sweep {
  0% { stroke-dashoffset: 1800; opacity: 0.25; }
  8% { opacity: 0.85; }
  88% { opacity: 0.85; }
  100% { stroke-dashoffset: 0; opacity: 0.2; }
}
@keyframes ghealth-ecg-dot {
  0% { offset-distance: 0%; opacity: 0; }
  6% { opacity: 1; }
  90% { opacity: 1; }
  100% { offset-distance: 100%; opacity: 0; }
}
.ghealth-ecg-active {
  stroke-dasharray: 280 1520;
  stroke-dashoffset: 1800;
  animation: ghealth-ecg-sweep 4.6s cubic-bezier(0.37, 0, 0.63, 1) infinite;
}
.ghealth-ecg-glow {
  stroke-dasharray: 280 1520;
  stroke-dashoffset: 1800;
  animation: ghealth-ecg-sweep 4.6s cubic-bezier(0.37, 0, 0.63, 1) infinite;
  filter: blur(4px);
}
`;

// Realistic repeating P-Q-R-S-T ECG waveform across 1440px width
const ECG_PATH =
  'M 0 120 L 140 120 ' +
  'C 150 120 156 106 168 106 C 180 106 186 120 198 120 L 216 120 ' +
  'L 226 134 L 244 40 L 262 178 L 278 120 L 302 120 ' +
  'C 316 120 326 96 344 96 C 362 96 372 120 388 120 L 620 120 ' +
  'C 630 120 636 106 648 106 C 660 106 666 120 678 120 L 696 120 ' +
  'L 706 134 L 724 40 L 742 178 L 758 120 L 782 120 ' +
  'C 796 120 806 96 824 96 C 842 96 852 120 868 120 L 1100 120 ' +
  'C 1110 120 1116 106 1128 106 C 1140 106 1146 120 1158 120 L 1176 120 ' +
  'L 1186 134 L 1204 40 L 1222 178 L 1238 120 L 1262 120 ' +
  'C 1276 120 1286 96 1304 96 C 1322 96 1332 120 1348 120 L 1440 120';

const ECG_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 240" preserveAspectRatio="none" style="width:100%;height:100%;display:block;overflow:visible;">
  <defs>
    <linearGradient id="ghEcgFade" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FF6B00" stop-opacity="0"/>
      <stop offset="12%" stop-color="#FF6B00" stop-opacity="1"/>
      <stop offset="88%" stop-color="#FF6B00" stop-opacity="1"/>
      <stop offset="100%" stop-color="#FF6B00" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <path d="${ECG_PATH}" fill="none" stroke="rgba(255,107,0,0.14)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <path class="ghealth-ecg-glow" d="${ECG_PATH}" fill="none" stroke="rgba(255,107,0,0.45)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <path class="ghealth-ecg-active" d="${ECG_PATH}" fill="none" stroke="url(#ghEcgFade)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;

export function PulseBackdrop() {
  const hostRef = useRef<View | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const styleId = 'ghealth-ecg-keyframes';
    if (!document.getElementById(styleId)) {
      const styleEl = document.createElement('style');
      styleEl.id = styleId;
      styleEl.textContent = PULSE_CSS;
      document.head.appendChild(styleEl);
    }

    const node = hostRef.current as unknown as HTMLElement | null;
    if (node) {
      node.innerHTML = ECG_SVG;
    }
  }, []);

  if (Platform.OS !== 'web') return null;

  return <View ref={hostRef} pointerEvents="none" style={styles.container} />;
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 220,
    marginTop: -110,
    opacity: 0.9,
  },
});
