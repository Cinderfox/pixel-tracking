const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQI12NgAAIAAAUAAeImBZsAAAAASUVORK5CYII=",
  "base64"
);

function buildPixelTag(pixelUrl) {
  return `<img src="${pixelUrl}" width="1" height="1" border="0" alt="" style="width:1px;height:1px;border:0;margin:0;padding:0;outline:none;text-decoration:none;opacity:0.01;display:inline;" />`;
}

function injectTrackingPixel(html, pixelUrl) {
  const pixelTag = buildPixelTag(pixelUrl);

  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, `${pixelTag}\n</body>`);
  }

  if (/<\/html>/i.test(html)) {
    return html.replace(/<\/html>/i, `${pixelTag}\n</html>`);
  }

  return `${html}\n${pixelTag}`;
}

function parseClientInfo(userAgent) {
  const ua = (userAgent || "").toLowerCase();
  if (!ua) return "Unknown";
  if (ua.includes("googleimageproxy")) return "Gmail Image Proxy";
  if (ua.includes("yahoomailproxy")) return "Yahoo Mail Proxy";
  if (ua.includes("thunderbird")) return "Thunderbird";
  if (
    ua.includes("microsoft outlook") ||
    ua.includes("ms-office") ||
    ua.includes("outlook")
  ) {
    return "Outlook";
  }
  if (
    ua.includes("applewebkit") &&
    (ua.includes("iphone") || ua.includes("ipad")) &&
    !ua.includes("crios") &&
    !ua.includes("fxios")
  ) {
    return "Apple Mail";
  }
  if (
    ua.includes("macintosh") &&
    ua.includes("applewebkit") &&
    !ua.includes("chrome") &&
    !ua.includes("safari")
  ) {
    return "Apple Mail";
  }
  if (ua.includes("edg/")) return "Edge";
  if (ua.includes("chrome/")) return "Chrome";
  if (ua.includes("firefox/")) return "Firefox";
  if (ua.includes("safari/")) return "Safari";
  return "Other";
}

function parseDeviceInfo(userAgent) {
  const ua = (userAgent || "").toLowerCase();
  if (!ua) return "Unknown";
  if (ua.includes("googleimageproxy") || ua.includes("yahoomailproxy")) {
    return "Mail Proxy";
  }
  if (ua.includes("iphone")) return "iPhone (iOS)";
  if (ua.includes("ipad")) return "iPad (iPadOS)";
  if (ua.includes("android")) return "Android";
  if (ua.includes("windows")) return "Windows PC";
  if (ua.includes("macintosh") || ua.includes("mac os x")) return "Mac (macOS)";
  if (ua.includes("linux")) return "Linux";
  return "Other";
}

module.exports = {
  TRANSPARENT_PNG,
  buildPixelTag,
  injectTrackingPixel,
  parseClientInfo,
  parseDeviceInfo,
};
