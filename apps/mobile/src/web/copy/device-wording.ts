import { i18n } from '@/i18n';

/**
 * The shared strings were written for the phone app ("this phone", "your phone settings"). In a browser that is inaccurate, so the web
 * build rewrites those phrases once at start-up, for every language. Native resources are never touched (this runs only in the web build),
 * explicit per-screen strings are applied afterwards and win, and "phone number" / "iPhone" / capitalised labels are left alone.
 */
type Rule = readonly [RegExp, string];

const RULES: Record<string, readonly Rule[]> = {
  en: [
    [/your phone(?:’|')s ("?reduce motion"?) setting/g, 'your device’s $1 setting'],
    [/(?:in|on) your phone settings/g, 'in your browser or device settings'],
    [/your phone(?:’|')s settings/g, 'your browser or device settings'],
    [/\b(?:on|from|in) (?:this|your) phone\b/g, 'in this browser'],
    [/\bthis phone\b/g, 'this browser'],
    [/\b(?:your|my) phone\b(?! number)/g, 'your device'],
    [/\bthe phone app\b/g, 'the Mera Brij mobile app'],
    [/\bthe phone\b/g, 'the device'],
  ],
  hi: [
    [/इस फ[़]?ोन/g, 'इस ब्राउज़र'],
    [/(मेरे|आपके) फ[़]?ोन(?! नंबर)/g, '$1 डिवाइस'],
    [/फ[़]?ोन(?! नंबर)/g, 'डिवाइस'],
  ],
  gu: [
    [/આ ફોન/g, 'આ બ્રાઉઝર'],
    [/(મારા|તમારા) ફોન(?! નંબર)/g, '$1 ડિવાઇસ'],
    [/ફોન(?! નંબર)/g, 'ડિવાઇસ'],
  ],
  hinglish: [
    [/\b[Ii]s phone\b/g, 'is browser'],
    [/\b(?:mere|aapke) phone\b/g, 'aapke device'],
    [/\bphone\b(?! number)/g, 'device'],
  ],
};

function rewrite(node: unknown, rules: readonly Rule[]): unknown {
  if (typeof node === 'string') return rules.reduce((s, [re, to]) => s.replace(re, to), node);
  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node as Record<string, unknown>).map(([k, v]) => [k, rewrite(v, rules)]));
  }
  return node;
}

export function applyDeviceWording(): void {
  for (const [lng, rules] of Object.entries(RULES)) {
    const bundle = i18n.getResourceBundle(lng, 'translation') as Record<string, unknown> | undefined;
    if (bundle) i18n.addResourceBundle(lng, 'translation', rewrite(bundle, rules), true, true);
  }
}
