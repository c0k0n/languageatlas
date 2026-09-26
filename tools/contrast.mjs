/**
 * WCAG 2.x relative-luminance contrast, used by the regression suite.
 *
 * It lives apart from tools/core.mjs on purpose: core.mjs is copied verbatim into
 * dist/ for the browser, and nothing on the page measures contrast, so shipping
 * this would be dead code in the client bundle.
 */

export function contrastRatio(foreground, background) {
  const toRgb = (hex) => [0, 2, 4].map((index) => parseInt(hex.slice(index + 1, index + 3), 16) / 255);
  const luminance = (hex) => toRgb(hex).map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const [first, second] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (first + 0.05) / (second + 0.05);
}
